import * as THREE from 'three';
import { V, cam, place, shake, kf, range, easeOut, easeInOut, clamp, moves, move, frameOn, HOOK_ANGLES } from './anim.js';
import { LOOKS, lit, stage, studioFloor, hill } from './lib.js';
import { makeStick, POSES, walkPose } from './stick.js';
import { makeHand } from './hands.js';
import { accessorize } from './accessories.js';
import { dressRoom, dressDesk, dressOutdoor, extras, dust, embers, smoke, birds } from './dressing.js';
import { WORDS } from './words.js';

import { depthSun, shaft } from './soft.js';
import { glowSprite } from './props.js';
import { balloons, balloon, stream, cloud, fall, pile, floatOn, waveH, rain, stormClouds, publicSquare, STAGE_Y, organizer, person80, guardsman, PULL, CHEER2, LOOKUP, POINTUP, SHIELD, DRIVE, BINO, BOW, SLUMP, rope, heliumTank, car80, highway, plane, runway, barricade, lake, breakwall, emptyBoat, guardBoat, dock, bigText, tvSet, microphone } from './cleveland.js';
import { loadPeople, makePerson } from './person.js';
import { hat } from './city.js';
import { glasses } from './things.js';
const CAST = await loadPeople('organizer', 'anna', 'maya', 'ken', 'joe', 'walt', 'kid'), ORG = CAST.organizer;
THREE.Sprite.prototype.raycast = function () {};

// A city released 1.5 MILLION balloons into the sky… and accidentally created a disaster.
export const CAPTIONS = [
  [0.16, 'A city released'],
  [1.36, '1.5 MILLION balloons'],
  [3.76, 'into the sky…'],
  [5.04, 'and accidentally created'],
  [6.48, 'a disaster'],
  [7.84, 'In 1986'],
  [8.88, 'Cleveland'],
  [9.44, 'Ohio'],
  [9.92, 'wanted to break'],
  [10.48, 'a world record'],
  [11.68, 'So organizers filled'],
  [13.04, 'nearly 1.5 million'],
  [14.72, 'helium balloons and released'],
  [16.24, 'them all at once'],
  [17.60, 'At first'],
  [18.16, 'it looked incredible'],
  [19.52, 'The entire sky'],
  [20.64, 'turned into a giant'],
  [21.68, 'colorful cloud'],
  [23.28, 'But then'],
  [24.08, 'everything went wrong'],
  [25.60, 'Bad weather pushed'],
  [26.64, 'the balloons back'],
  [27.44, 'toward the ground'],
  [28.64, 'They covered roads'],
  [29.84, 'disrupted traffic'],
  [31.04, 'and forced a nearby'],
  [32.00, 'airport runway to close'],
  [34.08, 'But the worst'],
  [34.80, 'part?'],
  [35.52, 'Two fishermen were'],
  [36.72, 'already missing on Lake'],
  [37.84, 'Erie'],
  [38.64, 'And the balloons'],
  [39.44, 'covering the water'],
  [40.48, 'made the Coast'],
  [41.24, 'Guard\'s search even'],
  [42.24, 'harder'],
  [43.20, 'The two men'],
  [43.84, 'were later found'],
  [44.56, 'dead'],
  [45.36, 'although the balloons'],
  [46.32, 'were not established'],
  [47.36, 'to have caused'],
  [48.00, 'their deaths'],
  [49.28, 'What started as a'],
  [50.08, 'celebration became'],
  [51.04, 'one of the most'],
  [51.60, 'infamous publicity'],
  [52.80, 'disasters in American'],
  [54.00, 'history'],
  [54.96, 'All because someone'],
  [55.84, 'thought releasing a million'],
  [57.04, 'balloons was a great'],
  [58.16, 'idea', 59.14],
];
export const DURATION = 21.7;
export const FADES = [];

// ---------- shared ----------
const sunny = { ...LOOKS.field.stage, sunDir: [-9, 11, 8], sun: 3.6, sunColor: 0xfff0d4, hemi: 0.65, hemiSky: 0xbcdcff, hemiGround: 0x7a705f, rim: 0.6, env: 0.75, sky: { top: 0x2f7fd8, mid: 0x7fbcf2, horizon: 0xdcecf6, floorC: 0xb8b0a4 }, fog: [0xd2e4f2, 50, 190] };
LOOKS.sunny = { stage: sunny, post: { grade: { tint: [1.02, 1.0, 0.98], sat: 1.14, contrast: 1.06 }, ao: 0.9 } };
LOOKS.storm = { stage: { ...sunny, sun: 1.5, sunColor: 0xcfdcec, hemi: 0.75, hemiSky: 0x9fb0c4, hemiGround: 0x55595e, rim: 0.8, env: 0.55, sky: { top: 0x3c4856, mid: 0x67747f, horizon: 0x98a4ac, floorC: 0x70767c }, fog: [0x8d99a3, 24, 120] }, post: { grade: { tint: [0.94, 1.0, 1.06], sat: 1.0, contrast: 1.1, vignette: 0.4 }, ao: 1.0 } };
LOOKS.grey = { stage: { ...LOOKS.storm.stage, sun: 1.3, fog: [0x8a959d, 30, 110] }, post: { grade: { tint: [0.92, 0.99, 1.07], sat: 0.62, contrast: 1.1, vignette: 0.48 }, ao: 0.9 } };
LOOKS.dusk = { stage: { ...sunny, sunDir: [6, 4, -12], sun: 2.0, sunColor: 0xffc79a, hemi: 0.55, hemiSky: 0x8fa0c0, hemiGround: 0x4a4e58, rim: 1.0, rimColor: 0xffd0a8, env: 0.5, sky: { top: 0x394a70, mid: 0x8c8ba4, horizon: 0xe8b898, floorC: 0x6a7080 }, fog: [0xb8a5a4, 40, 140] }, post: { grade: { tint: [1.0, 0.98, 1.02], sat: 0.72, contrast: 1.06, vignette: 0.46 }, ao: 0.8 } };
const W3 = () => new THREE.Vector3();
const wp = (o, y = 0) => { o.updateWorldMatrix(true, false); const v = o.getWorldPosition(W3()); v.y += y; return v; };
const OLD = new URLSearchParams(location.search).has('old');
const hp = s => { if (s.face) { s.root.updateMatrixWorld(true); return s.face.getWorldPosition(W3()).toArray(); } s.root.updateMatrixWorld(true); const v = s.j.head.getWorldPosition(W3()); v.y += 0.2; return v.toArray(); };   // the face centre
const HS = [0, STAGE_Y, 12.8];                 // the hero's spot on the stage
const RING = new THREE.Vector3(0.5, 8.6, 12.9);   // the rope's pulley, above the hero's left
function square(makeStage, o = {}, sun = { at: [0, 5, 8], size: 24 }) {
  const scene = stage(makeStage, 40); depthSun(scene, sun);
  const S = publicSquare(scene, o); return { scene, S };
}
function putHero(scene, face = 'grin', pos = HS) { const H = OLD ? organizer(face) : makePerson(ORG, { face }); H.root.position.set(...pos); scene.add(H.root); return H; }
const hands = H => { if (H.grip) { H.hold('l', V(0, 1, 0.05)); return H.grip('l'); } H.root.updateMatrixWorld(true); return H.j.lWr.localToWorld(V(0, -0.07, 0.02)); };
const untag = p => p.root.traverse(o => { delete o.userData.tag; });
const yank = (t, at = 0) => { const u = t - at; return u < 0 ? 0 : 0.1 + 0.9 * easeOut(range(u, 0, 0.35)) - 0.85 * easeInOut(range(u, 0.55, 0.85)) + 0.85 * easeOut(range(u, 0.9, 1.2)) - 0.8 * easeInOut(range(u, 1.4, 1.7)) + 0.8 * easeOut(range(u, 1.75, 2.1)); };
const HOOK_A = [{ dir: [-0.24, 0.02, 1], dist: 2.25 }, { dir: [-0.5, -0.4, 1], dist: 2.8 }, { dir: [-0.15, 0.6, 1], dist: 1.9 }];

const HOOK_N = [{ dir: [-0.24, 0.02, 1], dist: 1.75 }, { dir: [-0.5, -0.4, 1], dist: 1.95 }, { dir: [-0.15, 0.45, 1], dist: 1.55 }];
// ============ 1: A city released 1.5 MILLION balloons (THE HOOK: the organizer yanks the net's rope and is engulfed) ============
function hookScene(makeStage) {
  const { scene, S } = square(makeStage, { n: 3600, crowdN: 60 }, { at: [0, 3, 11], size: 12 });
  const H = putHero(scene), R0 = rope(scene, 0.024), B = balloons(340, { seed: 4, size: [0.3, 0.42], seg: 18, shadow: true }); scene.add(B);
  const flow = u => stream(u, { at: [HS[0], 0.9, HS[2] - 1.9], w: 6.2, d: 4.4, h: 7, v: 3.4, hole: [HS[0], 2.75, 0.95, HS[2] - 0.35] });
  return { scene, S, H, R0, B, flow };
}
function s1({ makeStage }) {
  const { scene, S, H, R0, B, flow } = hookScene(makeStage);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const p = PULL(yank(t)); H.root.rotation.y = Math.sin(t * 5) * 0.06;
    H.act(t, [[0, 'laugh', p, { hands: { l: 'grip', r: 'fist' } }], [0.9, 'grin', p, { hands: { l: 'grip', r: 'fist' } }], [1.8, 'surprised', p, { hands: { l: 'grip', r: 'fist' } }]], { idle: false, poseBlend: 0.01 });
    R0.set(hands(H), RING); S.release(t + 0.5, t); S.crowd.set(t, 1); B.userData.update(flow(t + 2));
    const f = hp(H), m = moves.reframe(t, { target: [f[0] + 0.12, f[1] - 0.1, f[2]], every: 0.9, angles: OLD ? HOOK_A : HOOK_N }); move(c, m);
    return { dof: { ...m.dof, aperture: m.dof.aperture * 0.4 } };
  } };
}
// ============ 1b: MILLION balloons into the sky… (from the crowd: the pen erupts under the tower, 1.5 MILLION) ============
function s1b({ makeStage }) {
  const { scene, S } = square(makeStage, { n: 7000, crowdN: 240 }, { at: [0, 8, 10], size: 34 });
  const txt = bigText('1.5 MILLION', { h: 3.6, color: '#ffe14a' }); txt.position.set(0, 22, 4); scene.add(txt);
  const c = cam(52);
  return { scene, camera: c, update(t) {
    S.release(t + 0.55, t, { v: 8 }); S.crowd.set(t, 1);
    txt.scale.setScalar(0.3 + 0.7 * easeOut(range(t, 0.02, 0.22)));
    move(c, moves.dolly(t, { from: [1.5, 2.6, 33], to: [0.5, 4.6, 36], look: [0, 10.5, 0], lookTo: [0, 16.5, 0], T: 2.4 })); txt.lookAt(c.position);
    return {};
  } };
}
// ============ 1c: and accidentally created (the sky goes dark over the hero's grin) ============
function s1c({ makeStage }) {
  const { scene } = square(makeStage, { crowdN: 40, penBalloons: false }, { at: [0, 3, 12], size: 14 });
  const H = putHero(scene, 'grin'); const B = balloons(240, { seed: 6, size: [0.3, 0.42], seg: 16, shadow: true }); scene.add(B); scene.add(stormClouds()); rain(scene, { n: 260, box: [-4, 0, 4, 4, 8, 12.4] });
  const c = cam(34);
  return { scene, camera: c, update(t) {
    H.act(t, [[0, 'grin', LOOKUP], [0.5, 'surprised', LOOKUP], [0.95, 'worried', LOOKUP]], { lookAt: V(0.5, 8, 18) });
    B.userData.update((i, o, r) => { fall(t + 3, { at: [0.5, 0.9, 11], w: 9, d: 7, h: 8, v: 3.2, wind: -3 })(i, o, r); if (o.z > 12.6 && Math.hypot(o.x - 0.2, o.y - 2.6) < 0.9) o.s = 0; });
    const f = hp(H); move(c, moves.dolly(t, { from: [f[0] + 0.5, f[1] - 0.2, f[2] + 2.5], to: [f[0] + 0.35, f[1] - 0.1, f[2] + 1.7], look: [f[0], f[1] - 0.1, f[2]], T: 1.4 }));
    return {};
  } };
}
// ============ 1d: a disaster (a car skids toward us through a road of balloons) ============
function road(makeStage, { n = 1600, sign = null, sun = { at: [0, 2, 0], size: 18 } } = {}) {
  const scene = stage(makeStage, 40); depthSun(scene, sun); highway(scene, { sign }); scene.add(stormClouds({ at: [0, -60] })); rain(scene, { n: 520, box: [-9, 0, -20, 9, 10, -0.5] });
  const P = balloons(n, { seed: 8, size: [0.36, 0.5], seg: 12, shadow: true }), F = balloons(260, { seed: 9, size: [0.34, 0.46], seg: 14, shadow: true }); scene.add(P, F);
  return { scene, P, F };
}
function driver(car, i = 1, face = 'shock') { const D = person80(i, face); D.root.scale.multiplyScalar(0.82); car.body.add(D.root); D.root.position.set(0.4, 0.02, -0.62); return D; }
function s1d({ makeStage }) {
  const { scene, P, F } = road(makeStage, { n: 1500 });
  const A = car80({ color: 0xc82a2a, lamps: 1.2 }), B = car80({ color: 0x2f6ab8, lamps: 1 }); scene.add(A, B); const D = driver(A, 1);
  B.position.set(4.8, 0, -13); B.rotation.y = 0.35;
  const c = cam(44);
  return { scene, camera: c, update(t) {
    const k = easeOut(range(t, 0, 1.15)), z = -13 + 14.4 * k; A.position.set(-1.8 + k * 1.2, 0, z); A.rotation.y = 0.1 + 0.75 * easeInOut(range(t, 0.15, 1.0)); A.rotation.z = -0.07 * Math.sin(Math.PI * range(t, 0.1, 1.2)); A.roll(z); A.steer(-0.25);
    D.act(t, [[0, 'shock', DRIVE], [0.6, 'scared', DRIVE]], { idle: false });
    P.userData.update(pile(t + 2, { at: [0, 0, -6], w: 16, d: 36, depth: 0.6, keep: [[A.position.x, z + 0.8, 2.0], [A.position.x, z - 1.2, 1.6]], hop: 0.25 }));
    F.userData.update(fall(t + 2, { at: [0, 0, -5], w: 14, d: 16, h: 7, v: 4, wind: -6 }));
    move(c, moves.dolly(t, { from: [1.4, 1.2, 8.4], to: [0.8, 1.5, 7.2], look: [0, 1.0, -4], lookTo: [-0.5, 0.9, 0], T: 1.36 }), { shakeAmp: 0.5, t });
    return {};
  } };
}
// ============ 2a: In 1986, Cleveland, Ohio (over the square: the pen, the tower, 1986) ============
function s2a({ makeStage }) {
  const { scene, S } = square(makeStage, { n: 5000, crowdN: 300 }, { at: [0, 6, 8], size: 42 });
  const txt = bigText('1986', { h: 8, color: '#ffffff' }); txt.position.set(-2, 17, 8); scene.add(txt); birds(scene, { n: 8, area: [-30, 30, -20, 30, 10] });
  const c = cam(46);
  return { scene, camera: c, update(t) {
    S.release(-1, t); S.crowd.set(t, 0.8); txt.scale.setScalar(0.35 + 0.65 * easeOut(range(t, 0.05, 0.35)));
    move(c, moves.orbit(t, { target: [0, 21, -8], r: 66, r2: 56, h: 30, h2: 24, a0: -0.42, a1: -0.1, T: 2.08 })); txt.lookAt(c.position);
    return {};
  } };
}
// ============ 2b: wanted to break a world record (the organizer works the crowd under the banner) ============
function s2b({ makeStage }) {
  const { scene, S } = square(makeStage, { n: 3600, crowdN: 0 }, { at: [0, 4, 11], size: 16 });
  const H = putHero(scene, 'grin');
  const c = cam(46);
  return { scene, camera: c, update(t, T) {
    S.release(-1, t);
    H.act(t, [[0, 'grin', CHEER2, { hands: 'fist' }], [0.75, 'laugh', CHEER2, { hands: 'fist' }], [1.25, 'proud', POSES.hipsHands]], { idle: false }); H.root.position.y = STAGE_Y + Math.abs(Math.sin(t * 6)) * 0.12 * (1 - range(t, 1.1, 1.3));
    move(c, moves.dolly(t, { from: [1.3, 1.9, 19.2], to: [0.5, 1.7, 18.2], look: [0, 3.5, 11], T: 1.76 }));
    return {};
  } };
}
// ============ 3a: So organizers filled (a volunteer fills a balloon on the helium tank) ============
function s3a({ makeStage }) {
  const { scene, S } = square(makeStage, { n: 2400, crowdN: 0, banner: false }, { at: [3, 1.5, 16], size: 8 });
  S.release(-1, 0);
  const tk = heliumTank(); tk.position.set(3, 0, 15.6); scene.add(tk); const tk2 = heliumTank(0x2a4a8a); tk2.position.set(3.7, 0, 15.1); scene.add(tk2); const tk3 = heliumTank(0x2a6a3a); tk3.position.set(2.2, 0, 14.9); scene.add(tk3);
  const V1 = person80(1, 'happy'); V1.root.position.set(3.62, 0, 16.0); V1.root.rotation.y = -1.1; scene.add(V1.root);
  const b = balloon(0xe8283a, 1, 0); scene.add(b);
  const V2 = person80(3, 'grin'); V2.root.position.set(2.1, 0, 15.9); V2.root.rotation.y = 0.7; scene.add(V2.root);
  const bl = balloon(0xf7c51e, 0.42, 0.9); scene.add(bl);
  const FILL = { lSh: [-1.1, 0, 0.15], rSh: [-1.15, 0, 0.1], lEl: [-1.0, 0, 0], rEl: [-0.9, 0, 0], head: [0.1, 0, 0] };
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const k = 0.1 + 0.4 * easeOut(range(t, 0, 1.2)); b.scale.setScalar(k); b.rotation.x = 1.0 - 0.5 * range(t, 0, 1.2); b.position.set(3, 1.42 + k * 0.5, 15.84 + k * 0.5);
    V1.act(t, [[0, 'surprised', FILL, { hands: 'pinch' }], [0.6, 'grin', FILL, { hands: 'pinch' }]], { lookAt: b });
    V2.act(t, [[0, 'happy', FILL, { hands: 'pinch' }], [0.8, 'laugh', FILL, { hands: 'pinch' }]], { lookAt: b }); const w = wp(V2.j.rWr); bl.position.set(w.x - 0.1, w.y + 1.1, w.z - 0.1); bl.rotation.z = Math.sin(t * 3) * 0.1;
    const f = frameOn([hp(V1), hp(V2), [3, 1.0, 15.9], [3, 2.0, 16.0]], { dir: [0.05, 0.08, 1], pad: 1.2, fov: 34 }); move(c, moves.drift(t, { pos: f.pos, look: f.look, push: 0.25, sway: 0.06 }));
    return {};
  } };
}
// ============ 3b: nearly 1.5 million (the net bulges as the count climbs) ============
function s3b({ makeStage }) {
  const { scene, S } = square(makeStage, { n: 5200, crowdN: 0, banner: false }, { at: [0, 5, 9], size: 20 });
  const V = [0, 1, 2, 4].map((i, k) => { const p = person80(i, 'happy'); p.root.position.set(-1.8 + k * 1.2, 0, 11.2 + (k % 2) * 0.4); p.root.rotation.y = 0.2 - k * 0.15; scene.add(p.root); return p; });
  const F = balloons(90, { seed: 14, size: [0.42, 0.55], seg: 14, shadow: true }); scene.add(F);
  const txt = bigText('0', { h: 1.35, color: '#ffe14a' }); txt.position.set(0, 6.1, 11.0); scene.add(txt);
  const c = cam(46);
  return { scene, camera: c, update(t) {
    S.release(-1, t); txt.userData.set(Math.round(1429643 * easeOut(range(t, 0, 1.62))).toLocaleString('en-US'));
    V.forEach((p, i) => p.act(t + i * 0.2, [[0, 'happy', POINTUP], [0.9, ['grin', 'surprised', 'laugh', 'grin'][i], i % 2 ? LOOKUP : CHEER2]], { idle: true }));
    F.userData.update((i, o, r) => { const u = (r[1] + t * 0.75 * (0.6 + r[3])) % 1; o.x = (r[0] - 0.5) * 9; o.z = 9.6 + r[2] * 0.9; o.y = 1.6 + u * 4.6; o.s = Math.min(1, u * 8, (1 - u) * 8); });
    move(c, moves.dolly(t, { from: [0.6, 1.6, 20.6], to: [-0.4, 2.6, 21.6], look: [0, 2.5, 9], lookTo: [0, 3.1, 9], T: 1.68 })); txt.lookAt(c.position);
    return {};
  } };
}
// ============ 3c: helium balloons and released (the hero's hands close on the rope) ============
function s3c({ makeStage }) {
  const { scene, S } = square(makeStage, { n: 3600, crowdN: 0 }, { at: [0, 3, 11], size: 12 });
  const H = putHero(scene, 'smirk'), R0 = rope(scene, 0.024);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    S.release(-1, t); const p = PULL(0.1 + 0.06 * Math.sin(t * 9));
    H.act(t, [[0, 'smirk', p, { hands: { l: 'grip', r: 'fist' } }], [0.6, 'grin', p, { hands: { l: 'grip', r: 'fist' } }], [1.1, 'laugh', p, { hands: { l: 'grip', r: 'fist' } }]], { idle: false, poseBlend: 0.01 }); R0.set(hands(H), RING);
    const f = hp(H); move(c, moves.dolly(t, { from: [f[0] - 0.9, f[1] - 0.5, f[2] + 2.6], to: [f[0] - 0.5, f[1] - 0.2, f[2] + 1.9], look: [f[0], f[1] + 0.02, f[2]], T: 1.5 }));
    return {};
  } };
}
// ============ 3d: them all at once (the net flies open, from above) ============
function s3d({ makeStage }) {
  const { scene, S } = square(makeStage, { n: 7500, crowdN: 260 }, { at: [0, 8, 8], size: 36 }); const H = putHero(scene, 'laugh');
  const c = cam(56);
  return { scene, camera: c, update(t) {
    S.release(t + 0.35, t, { v: 12 }); S.crowd.set(t, 1); H.act(t, [[0, 'laugh', CHEER2]], { idle: false });
    move(c, moves.dolly(t, { from: [15, 8, 33], to: [12, 9.5, 36], look: [0, 8, 2], lookTo: [0, 18, 0], T: 1.36, ease: x => x }), { shakeAmp: 0.4, t });
    return {};
  } };
}
// ============ 4: At first, it looked incredible. (faces in the crowd) ============
function s4({ makeStage }) {
  const { scene } = square(makeStage, { crowdN: 0, penBalloons: false, net: false, banner: false, towers: false }, { at: [0, 1.5, 24], size: 9 });
  const K = person80(2, 'surprised', { kid: true }), M = person80(1, 'happy'), D = person80(4, 'grin'), X = [0, 5, 6, 3].map((i, k) => { const p = person80(i, 'grin'); p.root.position.set([-1.9, -0.9, 0.95, 2.0][k], 0, 25.9 + (k % 2) * 0.5); p.root.rotation.y = Math.PI; scene.add(p.root); untag(p); return p; });
  for (const [p, x, z] of [[K, 0, 23.6], [M, -0.62, 24.2], [D, 0.66, 24.3]]) { p.root.position.set(x, 0, z); p.root.rotation.y = Math.PI; scene.add(p.root); }
  const B = balloons(420, { seed: 21, size: [0.32, 0.46], seg: 16 }); scene.add(B);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    K.act(t, [[0, 'surprised', LOOKUP], [0.5, 'grin', CHEER2], [1.2, 'laugh', CHEER2]], { idle: false }); M.act(t, [[0, 'surprised', LOOKUP], [0.9, 'happy', CHEER2]], {}); D.act(t, [[0, 'grin', LOOKUP], [1.0, 'laugh', CHEER2]], {});
    X.forEach((p, i) => p.act(t + i * 0.3, [[0, 'grin', CHEER2], [1.0, 'laugh', POINTUP]], { seed: i }));
    B.userData.update(stream(t + 3, { at: [0, 1, 34], w: 22, d: 14, h: 14, v: 3 }));
    const f = frameOn([hp(K), hp(M), hp(D)], { dir: [0.25, -0.12, -1], pad: 1.2, fov: 36 }); move(c, moves.drift(t, { pos: f.pos, look: f.look, push: -0.18, sway: 0.08 }));
    return {};
  } };
}
// ============ 5a: The entire sky turned into (behind the hero: the cloud swallows the tower) ============
function s5a({ makeStage }) {
  const { scene, S } = square(makeStage, { n: 10, crowdN: 0, penBalloons: false, net: true, banner: false }, { at: [0, 6, 10], size: 24 });
  const H = putHero(scene, 'grin', [0, STAGE_Y, 13.4]); H.root.rotation.y = Math.PI;
  const B = balloons(9000, { seed: 23, size: [0.75, 1.15], seg: 8 }); scene.add(B);
  const c = cam(58);
  return { scene, camera: c, update(t) {
    S.release(3, t); H.act(t, [[0, 'grin', CHEER2], [1.2, 'grin', CHEER2]], { idle: false });
    B.userData.update(cloud(t + 1, { at: [1, 27, -14], s: [26, 17, 16], rise: 1.1, wind: [0.8, 0] }));
    move(c, moves.dolly(t, { from: [0.9, 1.05, 17.6], to: [0.5, 0.9, 18.4], look: [0.2, 5.4, 8], lookTo: [0.2, 6.0, 8], T: 2.16 }));
    return {};
  } };
}
// ============ 5b: colorful cloud (flying up through it over downtown) ============
function s5b({ makeStage }) {
  const { scene } = square(makeStage, { n: 10, crowdN: 0, penBalloons: false, banner: false }, { at: [0, 20, 0], size: 50 });
  const B = balloons(5200, { seed: 24, size: [0.7, 1.1], seg: 10 }), N = balloons(150, { seed: 25, size: [0.42, 0.55], seg: 22 }); scene.add(B, N);
  const c = cam(52);
  return { scene, camera: c, update(t) {
    const y = 40 + t * 2.4, z = 34 - t * 5;
    B.userData.update(cloud(t + 1, { at: [0, 42, -8], s: [34, 13, 24], rise: 1.4, wind: [1, 0] }));
    N.userData.update((i, o, r) => { const a = r[0] * 6.283, q = 1.3 + r[1] * 5; o.x = Math.cos(a) * q * 0.8; o.y = y - 1 + Math.sin(a) * q + Math.sin(t * 2 + r[4] * 9) * 0.1 + t * (r[3] - 0.5) * 2; o.z = z - 3 - r[2] * 16; o.rz = Math.sin(t * 2 + r[4] * 9) * 0.3; });
    move(c, { pos: [Math.sin(t) * 0.5, y, z], look: [0.6, y - 1.0, z - 20] }, { roll: 0.05 * Math.sin(t * 1.4) });
    return {};
  } };
}
// ============ 6: But then, everything went wrong. (thunder: the grin drops off the hero's face) ============
function s6({ makeStage }) {
  const { scene } = square(makeStage, { crowdN: 40, penBalloons: false }, { at: [0, 3, 12], size: 14 });
  const H = putHero(scene, 'grin'); const B = balloons(150, { seed: 31, size: [0.3, 0.42], seg: 16, shadow: true }); scene.add(B); scene.add(stormClouds()); rain(scene, { n: 360, box: [-4, 0, 4, 4, 9, 12.4] });
  const c = cam(34);
  return { scene, camera: c, update(t) {
    H.act(t, [[0, 'grin', CHEER2], [0.55, 'confused', LOOKUP], [1.05, 'shock', LOOKUP], [1.6, 'scared', POSES.shockHands]], { lookAt: t > 0.5 ? V(1, 9, 18) : null });
    B.userData.update(fall(t + 3, { at: [0, 0.9, 10.2], w: 10, d: 4.6, h: 8, v: 3, wind: -4 }));
    const f = hp(H); move(c, moves.crash(t, { from: [f[0] + 0.8, f[1] - 0.3, f[2] + 3.2], to: [f[0] + 0.35, f[1] - 0.1, f[2] + 1.75], look: [f[0], f[1] - 0.12, f[2]], at: 0.75, dur: 0.35 }), { shakeAmp: t > 0.75 ? 0.6 : 0.2, t });
    const L = Math.max(0, 1 - Math.abs(t - 0.85) / 0.09) + 0.6 * Math.max(0, 1 - Math.abs(t - 1.08) / 0.07);
    return { exposure: 1 + L * 0.9 };
  } };
}
// ============ 7a: Bad weather pushed the balloons (the cloud comes down on the square) ============
function s7a({ makeStage }) {
  const { scene, S } = square(makeStage, { crowdN: 0, penBalloons: false, wet: true }, { at: [0, 5, 12], size: 26 });
  scene.add(stormClouds({ y: 30, n: 22, spread: [100, 60], at: [0, -30] })); rain(scene, { n: 900, box: [-14, 0, -4, 14, 16, 17], slant: -0.4 });
  const H = putHero(scene, 'scared', [0.2, STAGE_Y, 13.2]), X = [0, 2].map(i => { const p = person80(i, 'scared'); scene.add(p.root); untag(p); return p; });
  const B = balloons(2600, { seed: 33, size: [0.5, 0.75], seg: 10, shadow: true }), P = balloons(700, { seed: 34, size: [0.4, 0.55], seg: 10, shadow: true }); scene.add(B, P);
  const c = cam(54);
  return { scene, camera: c, update(t) {
    S.release(3, t); H.act(t, [[0, 'shock', SHIELD], [0.9, 'scared', SHIELD]], { idle: false });
    X.forEach((p, i) => { const s = [-1, 1][i], x = [-1.3, 1.7][i] + s * t * 1.7; p.root.position.set(x, 0, [16.0, 16.6][i]); p.root.rotation.y = s * Math.PI / 2; p.act(t + i, [[0, 'scared', { ...walkPose(t * 1.6 + i, 2.4, 1.6), lSh: [-2.2, 0, 0.35], lEl: [-1.4, 0, -0.5] }]], { idle: false, poseBlend: 0.01 }); });
    B.userData.update(fall(t + 4, { at: [3, 0, -2], w: 46, d: 36, h: 30, v: 9, wind: -16 }));
    P.userData.update(pile(t, { at: [0, 0, 13], w: 26, d: 14, depth: 0.5, hop: 0.2, keep: [[0, 12.6, 3.4]] }));
    move(c, moves.dolly(t, { from: [2.2, 2.2, 22.5], to: [1.4, 1.7, 20.5], look: [0, 4.6, 10], lookTo: [0, 3.2, 10], T: 1.84 }), { shakeAmp: 0.5, t });
    return {};
  } };
}
// ============ 7b: toward the ground (they pelt the hero) ============
function s7b({ makeStage }) {
  const { scene } = square(makeStage, { crowdN: 0, penBalloons: false, wet: true, banner: false }, { at: [0, 2, 13], size: 10 });
  const H = putHero(scene, 'scared'); const B = balloons(260, { seed: 35, size: [0.32, 0.44], seg: 18, shadow: true }), P = balloons(160, { seed: 36, size: [0.34, 0.44], seg: 14, shadow: true }); scene.add(B, P); scene.add(stormClouds()); rain(scene, { n: 400, box: [-4, 0.9, 8, 4, 7, 13], slant: -0.4 });
  const c = cam(38);
  return { scene, camera: c, update(t) {
    H.act(t, [[0, 'scared', SHIELD], [0.5, 'shock', POSES.cower], [0.9, 'worried', SHIELD]], { idle: false });
    B.userData.update((i, o, r) => { fall(t + 4, { at: [0, 0.9, 11.6], w: 8, d: 4.6, h: 6, v: 6, wind: -6 })(i, o, r); if (o.z > 12.7 && Math.hypot(o.x, o.y - 2.5) < 0.7) o.s = 0; });
    P.userData.update(pile(t, { at: [0, 0.95, 12.8], w: 5.6, d: 3, depth: 0.45, keep: [[0, 12.8, 0.55]], hop: 0.25 }));
    const f = hp(H); move(c, moves.dolly(t, { from: [f[0] - 1.6, f[1] + 0.9, f[2] + 2.4], to: [f[0] - 1.1, f[1] + 0.5, f[2] + 2.1], look: [f[0], f[1] - 0.3, f[2]], T: 1.2 }), { shakeAmp: 0.6, t });
    return {};
  } };
}
// ============ 8a: They covered roads (over the highway: cars buried to the doors) ============
function s8a({ makeStage }) {
  const { scene, P, F } = road(makeStage, { n: 2300, sign: 'CLEVELAND', sun: { at: [0, 2, -4], size: 24 } });
  const cars = [[-1.9, -2, 0.05, 0xc8a02a], [-5.2, -8, -0.1, 0x2f6ab8], [1.9, -10, 3.2, 0x8a2a32], [5.1, -3, 3.0, 0xe8e4da], [-1.8, -15, 0.2, 0x3a6a4a]].map(([x, z, r, col]) => { const k = car80({ color: col, lamps: 1 }); k.position.set(x, 0, z); k.rotation.y = r; scene.add(k); return k; });
  const c = cam(46);
  return { scene, camera: c, update(t) {
    P.userData.update(pile(t, { at: [0, 0, -8], w: 17, d: 50, depth: 0.75, hop: 0.12, keep: cars.flatMap(k => [[k.position.x, k.position.z + 1.1, 1.35], [k.position.x, k.position.z - 1.1, 1.35]]) })); F.userData.update(fall(t + 2, { at: [0, 0, -8], w: 18, d: 24, h: 9, v: 4, wind: -5 }));
    move(c, moves.dolly(t, { from: [3.0, 7.5, 11], to: [0.6, 5.6, 9], look: [0, 0.8, -7], T: 1.2 }));
    return {};
  } };
}
// ============ 8b: disrupted traffic (a driver brakes, balloons bouncing over the hood) ============
function s8b({ makeStage }) {
  const { scene, P, F } = road(makeStage, { n: 900, sun: { at: [0, 1, 0], size: 10 } });
  const A = car80({ color: 0xf2b01e, lamps: 1.2 }); A.position.set(0.2, 0, 0); scene.add(A); const D = driver(A, 3); const Bk = car80({ color: 0x2f6ab8, lamps: 1 }); Bk.position.set(-3.6, 0, -8); scene.add(Bk);
  const H2 = balloons(16, { seed: 40, size: [0.34, 0.42], seg: 18, shadow: true }); scene.add(H2);
  const c = cam(27);
  return { scene, camera: c, update(t) {
    A.rotation.x = 0.04 * Math.exp(-t * 2.5) * Math.cos(t * 9); A.wheel.rotation.z = Math.sin(t * 8) * 0.5;
    D.act(t, [[0, 'shock', DRIVE, { hands: 'grip' }], [0.6, 'angry', DRIVE, { hands: 'grip' }]], { idle: false });
    P.userData.update(pile(t, { at: [0, 0, -8], w: 16, d: 15, depth: 0.6, hop: 0.2, keep: [[0.2, 1.2, 1.5], [0.2, -1.2, 1.4], [-3.6, -8, 2.2]] })); F.userData.update((i, o, r) => { fall(t + 2, { at: [0, 0, -4], w: 14, d: 9, h: 6, v: 4, wind: -5 })(i, o, r); if (o.z > -1.2 && Math.abs(o.x) < 2) o.s = 0; });
    H2.userData.update((i, o, r) => { const u = (r[1] + t * 0.8) % 1; o.x = 1.0 + (r[0] - 0.5) * 1.6 - u * 2.2; o.z = 2.1 - r[2] * 1.0; o.y = 1.08 + Math.abs(Math.sin(u * 9 + r[3] * 6)) * 0.1; o.s = 0.62 * Math.min(1, (1 - u) * 6); o.rz = u * 6; });
    const f = hp(D); move(c, moves.dolly(t, { from: [f[0] - 0.75, f[1] + 0.75, f[2] + 5.8], to: [f[0] - 0.4, f[1] + 0.65, f[2] + 4.9], look: [f[0] - 0.1, f[1] - 0.2, f[2]], T: 1.2 }), { shakeAmp: 0.4, t });
    return {};
  } };
}
// ============ 8c: and forced a nearby airport runway to close (the barricade, the plane, balloons rolling) ============
function strip(makeStage, sun) {
  const scene = stage(makeStage, 40); depthSun(scene, sun); runway(scene); scene.add(stormClouds({ at: [0, -60] })); rain(scene, { n: 600, box: [-12, 0, -16, 12, 10, 1], slant: -0.35 });
  const P = balloons(2600, { seed: 44, size: [0.4, 0.55], seg: 10, shadow: true }), F = balloons(260, { seed: 45, size: [0.4, 0.5], seg: 12, shadow: true }); scene.add(P, F);
  const A = plane(); scene.add(A); const D = makeStick({ outfit: 'jacket', outfitColor: 0x5a4632, outfit2: 0xf2efe6, hair: 'short', hairColor: 0x2a1c12, face: 'annoyed' }); accessorize(D, ['headphones', 'mustache']); D.root.scale.setScalar(0.78); D.root.position.set(0.18, 1.06, 0.2); A.add(D.root);
  return { scene, P, F, A, D };
}
function s8c({ makeStage }) {
  const { scene, P, F, A, D } = strip(makeStage, { at: [0, 2, -2], size: 22 });
  A.position.set(1.9, 0, -8); A.rotation.y = -0.3; const K = barricade(); K.position.set(0, 0, 2.2); K.rotation.y = 0.06; scene.add(K); untag(D);
  const c = cam(46);
  return { scene, camera: c, update(t) {
    A.spin(t); K.blink(t); D.act(t, [[0, 'annoyed', DRIVE], [0.8, 'shock', DRIVE]], { idle: false });
    P.userData.update(pile(t, { at: [0, 0, -12], w: 24, d: 48, depth: 0.5, hop: 0.2, roll: 0.5, keep: [[1.9, -8, 1.9], [0, 2.6, 1.3]] })); F.userData.update(fall(t + 2, { at: [0, 0, -8], w: 22, d: 20, h: 9, v: 4, wind: -7 }));
    move(c, moves.dolly(t, { from: [0.9, 2.9, 11.8], to: [0.4, 2.6, 10.6], look: [0.2, 1.9, -4], T: 1.5 }));
    return {};
  } };
}
// ============ 8d: runway to close (the pilot behind the stopped propeller) ============
function s8d({ makeStage }) {
  const { scene, P, F, A, D } = strip(makeStage, { at: [0, 2, 0], size: 14 });
  const c = cam(34);
  return { scene, camera: c, update(t) {
    A.spin(0.02 + Math.min(t, 0.5) * 0.3); D.act(t, [[0, 'annoyed', POSES.sit], [0.7, 'shock', POSES.sit]], { idle: false });
    P.userData.update(pile(t, { at: [0, 0, -2], w: 20, d: 24, depth: 0.5, hop: 0.2, roll: 0.5, keep: [[0, 0.4, 1.6], [0, 1.8, 1.0]] })); F.userData.update((i, o, r) => { fall(t + 2, { at: [0, 0, -4], w: 18, d: 12, h: 8, v: 4, wind: -7 })(i, o, r); if (o.z > -1 && Math.abs(o.x) < 2.4) o.s = 0; });
    move(c, moves.dolly(t, { from: [1.5, 2.15, 5.4], to: [1.15, 2.1, 4.6], look: [0.1, 1.75, 0.3], T: 1.5 }));
    return {};
  } };
}
// ============ 9: But the worst part? (the hero stops; the rain goes quiet) ============
function s9({ makeStage }) {
  const { scene } = square(makeStage, { crowdN: 0, penBalloons: false, wet: true, banner: false }, { at: [0, 2, 13], size: 10 });
  const H = putHero(scene, 'worried'); scene.add(stormClouds()); rain(scene, { n: 300, box: [-4, 0.9, 7, 4, 7, 12.5] });
  const P = balloons(120, { seed: 50, size: [0.34, 0.44], seg: 14, shadow: true }); scene.add(P);
  const c = cam(32);
  return { scene, camera: c, update(t) {
    H.act(t, [[0, 'worried', POSES.stand], [0.8, 'sad', POSES.stand]], { lookAt: V(2, 1.8, 18) });
    P.userData.update(pile(t, { at: [0, 0.95, 12.4], w: 5.6, d: 2.4, depth: 0.2, keep: [[0, 12.8, 0.6]], hop: 0.02 }));
    const f = hp(H); move(c, moves.dolly(t, { from: [f[0] + 0.4, f[1], f[2] + 2.3], to: [f[0] + 0.25, f[1], f[2] + 1.6], look: [f[0], f[1] - 0.14, f[2]], T: 1.5, ease: x => x }));
    return {};
  } };
}
// ============ 10: Two fishermen were already missing on Lake Erie. (an empty boat at anchor on grey water; no balloons yet) ============
function s10({ makeStage }) {
  const scene = stage(makeStage, 40); depthSun(scene, { at: [0, 1, 0], size: 14 }); lake(scene, { amp: 0.4 }); breakwall(scene, { z: -42, lx: -22 }); scene.add(stormClouds({ at: [0, -60], y: 30 }));
  const E = emptyBoat(); scene.add(E); const R0 = rope(scene, 0.012, 0xb8b2a0);
  const c = cam(38);
  return { scene, camera: c, update(t) {
    E.position.set(0, waveH(0, 0, t, 0.4) + 0.02, 0); E.rotation.set(Math.sin(t * 1.4) * 0.06, 0.7, Math.sin(t * 1.1 + 1) * 0.08); E.updateMatrixWorld(true);
    R0.set(E.localToWorld(V(0, 0.75, 2.3)), E.localToWorld(V(0.3, -1.2, 4.6)));
    move(c, moves.dolly(t, { from: [4.6, 2.6, 8.2], to: [3.4, 1.9, 6.4], look: [-0.5, 1.0, -0.5], lookTo: [-0.3, 0.8, 0], T: 3.1, ease: x => x }));
    return {};
  } };
}
// ============ 11a: And the balloons covering the water (the surface, balloon after balloon) ============
function s11a({ makeStage }) {
  const scene = stage(makeStage, 40); depthSun(scene, { at: [0, 0, 2], size: 18 }); lake(scene, { amp: 0.35 }); breakwall(scene, { z: -48, light: false }); scene.add(stormClouds({ at: [0, -60], y: 30 }));
  const B = balloons(4200, { seed: 60, size: [0.42, 0.56], seg: 12, shadow: true }); scene.add(B);
  const c = cam(44);
  return { scene, camera: c, update(t) {
    B.userData.update(floatOn(t, { at: [0, 0, -14], w: 44, d: 60 }));
    move(c, moves.dolly(t, { from: [0.6, 1.0, 13], to: [-0.6, 3.4, 10], look: [0, 0.5, 0], lookTo: [0, 0.2, -4], T: 1.84, ease: x => x }));
    return {};
  } };
}
// ============ 11b: made the Coast Guard's search even harder (a crew member scans a covered lake) ============
function s11b({ makeStage }) {
  const scene = stage(makeStage, 40); depthSun(scene, { at: [0, 2, 1], size: 16 }); lake(scene, { amp: 0.3 }); scene.add(stormClouds({ at: [0, -60], y: 30 })); breakwall(scene, { z: -60, light: false }); rain(scene, { n: 260, box: [-7, 0, -8, 7, 8, 2], opacity: 0.25 });
  const G = guardBoat(), B = balloons(4200, { seed: 62, size: [0.42, 0.56], seg: 12, shadow: true }); scene.add(G, B);
  const M = guardsman('worried', { binos: true }); M.root.position.set(0, 1.58, 4.5); G.add(M.root);
  const c = cam(42);
  return { scene, camera: c, update(t) {
    G.position.set(0, waveH(0, 0, t, 0.3) * 0.6 - 0.1, 0); G.rotation.set(Math.sin(t * 1.2) * 0.03, 0.15, Math.sin(t + 1) * 0.035); G.anim(t); G.lamp.rotation.y = Math.sin(t * 1.1) * 0.5;
    M.act(t, [[0, 'worried', BINO, { hands: 'grip' }], [1.5, 'worried', { ...POSES.stand, head: [0.12, 0.4, 0] }]], { idle: true }); M.root.rotation.y = Math.sin(t - 0.4) * 0.5; M.binos.visible = t < 1.5;
    B.userData.update(floatOn(t, { at: [0, 0, -6], w: 50, d: 62, amp: 0.3, keep: [[0.3, 0.3, 2.6, 7.0]] }));
    move(c, moves.dolly(t, { from: [5.2, 4.3, 10.0], to: [4.0, 3.9, 8.6], look: [0, 2.3, 3.0], lookTo: [0.1, 2.5, 3.8], T: 2.7, ease: x => x }));
    return {};
  } };
}
// ============ 12a: The two men were later found dead, (dusk: the empty boat, alone on clear water) ============
function s12a({ makeStage }) {
  const scene = stage(makeStage, 40); depthSun(scene, { at: [0, 1, 0], size: 14 }); lake(scene, { amp: 0.16, color: 0x52627a }); breakwall(scene, { z: -44, lx: 5 });
  const E = emptyBoat(); scene.add(E);
  const c = cam(40);
  return { scene, camera: c, update(t) {
    E.position.set(0, waveH(0, 0, t, 0.16) + 0.02, 0); E.rotation.set(Math.sin(t) * 0.025, -0.55, Math.sin(t * 0.8 + 1) * 0.03);
    move(c, moves.dolly(t, { from: [-0.6, 2.4, 8.6], to: [-0.4, 2.9, 10.2], look: [0, 1.7, -4], T: 2.4, ease: x => x }));
    return {};
  } };
}
// ============ 12b: although the balloons were not established (crew with caps off on the dock; clear water) ============
function quay(makeStage) {
  const scene = stage(makeStage, 40); depthSun(scene, { at: [0, 1.5, 2], size: 12 }); lake(scene, { amp: 0.12, color: 0x52627a }); breakwall(scene, { z: -44, lx: 5 }); dock(scene, { z: 1 });
  const M = guardsman('sad'); M.root.position.set(0, 1.0, 1.6); scene.add(M.root); M.cap.removeFromParent(); M.j.rWr.add(M.cap); M.cap.position.set(-0.08, -0.14, 0.05); M.cap.rotation.set(1.2, 0, 0.3);
  return { scene, M };
}
function s12b({ makeStage }) {
  const { scene, M } = quay(makeStage); M.root.rotation.y = -0.35; const M2 = guardsman('sad'); M2.root.position.set(-0.85, 1.0, 1.5); M2.root.rotation.y = 0.2; scene.add(M2.root); M2.cap.visible = false;
  const c = cam(34);
  return { scene, camera: c, update(t) {
    M.act(t, [[0, 'sad', BOW], [1.2, 'sad', { ...BOW, head: [0.5, 0, 0] }]], {}); M2.act(t, [[0, 'sad', BOW]], { seed: 2 });
    const f = frameOn([hp(M), hp(M2), [0, 1.9, 1.6]], { dir: [0.3, 0.05, 1], pad: 1.3, fov: 34 }); move(c, moves.drift(t, { pos: f.pos, look: f.look, push: 0.14, sway: 0.04 }));
    return {};
  } };
}
// ============ 12c: to have caused their deaths (from behind: the dock, the still lake, the lighthouse) ============
function s12c({ makeStage }) {
  const { scene, M } = quay(makeStage); M.root.rotation.y = Math.PI; M.root.position.x = -0.3; const M2 = guardsman('sad'); M2.root.position.set(0.5, 1.0, 1.4); M2.root.rotation.y = Math.PI; scene.add(M2.root); M2.cap.visible = false;
  const c = cam(40);
  return { scene, camera: c, update(t) {
    M.act(t, [[0, 'sad', BOW]], {}); M2.act(t, [[0, 'sad', BOW]], { seed: 2 });
    move(c, moves.dolly(t, { from: [0.6, 2.9, 9.4], to: [0.4, 3.4, 11.0], look: [0, 2.6, -6], T: 1.9, ease: x => x }));
    return {};
  } };
}
// ============ 13a: What started as a celebration (sun again: the crowd, the hero, the balloons) ============
function s13a({ makeStage }) {
  const { scene, S } = square(makeStage, { n: 5000, crowdN: 60 }, { at: [0, 4, 13], size: 18 });
  const H = putHero(scene, 'laugh', [0.1, STAGE_Y, 13.2]);
  const c = cam(44);
  return { scene, camera: c, update(t) {
    S.release(t + 1.2, t); S.crowd.set(t, 1);
    H.act(t, [[0, 'laugh', CHEER2, { hands: 'fist' }], [0.9, 'grin', CHEER2, { hands: 'open' }]], { idle: false }); H.root.position.y = STAGE_Y + Math.abs(Math.sin(t * 6)) * 0.12;
    move(c, moves.orbit(t, { target: [0, 2.9, 12], r: 7, r2: 5.6, h: 1.8, h2: 1.6, a0: 0.35, a1: 0.05, T: 1.76 }));
    return {};
  } };
}
// ============ 13b: became one of the most infamous publicity (rain: the hero sits on the stage edge, microphones) ============
function s13b({ makeStage }) {
  const { scene, S } = square(makeStage, { crowdN: 0, penBalloons: false, wet: true }, { at: [0, 2, 14], size: 10 });
  S.release(3, 0); S.pen.userData.banner.rotation.z = -0.28; S.pen.userData.banner.position.y -= 0.5; scene.add(stormClouds()); rain(scene, { n: 420, box: [-5, 0, 8, 5, 8, 16] });
  const H = putHero(scene, 'sad', [0, 0.52, 14.35]); const P = balloons(260, { seed: 70, size: [0.34, 0.44], seg: 14, shadow: true }); scene.add(P);
  const N = [4, 1].map((i, k) => { const p = person80(i, 'annoyed'); p.root.position.set(k ? 0.8 : -0.8, 0, 15.4); p.root.rotation.y = Math.PI + (k ? 0.75 : -0.75); scene.add(p.root); untag(p); const m = microphone(); p.j.rWr.add(m); m.position.set(0, -0.12, 0.04); m.rotation.x = Math.PI * 0.9; return p; });
  const MIC = { rSh: [-1.35, 0, 0.1], rEl: [-0.15, 0, 0], lSh: [0.05, 0, 0.2] };
  const c = cam(38);
  return { scene, camera: c, update(t) {
    H.act(t, [[0, 'sad', SLUMP], [0.9, 'worried', SLUMP]], {}); N.forEach((p, i) => p.act(t, [[0, 'annoyed', MIC]], { seed: i, lookAt: H.j.head }));
    P.userData.update(pile(t, { at: [0, 0, 14], w: 12, d: 7, depth: 0.2, keep: [[0, 12.6, 3.2], [-1.15, 15.6, 0.6], [1.15, 15.6, 0.6]], hop: 0.03 }));
    const f = hp(H), fl = Math.max(0, 1 - Math.abs(t - 0.4) / 0.06) + Math.max(0, 1 - Math.abs(t - 1.15) / 0.06);
    move(c, moves.dolly(t, { from: [0.15, f[1] + 0.5, 20.4], to: [0.05, f[1] + 0.4, 19.3], look: [0, f[1] + 0.1, 14.3], T: 1.76, ease: x => x }));
    return { exposure: 1 + fl * 0.5 };
  } };
}
// ============ 13c: disasters in American history (on the TV at home) ============
function s13c({ makeStage }) {
  const scene = stage(makeStage, 8); studioFloor(scene, 0x5a4a3c); const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), new THREE.MeshStandardMaterial({ color: 0x7a5c44, roughness: 0.95 })); wall.position.set(0, 5, -2.2); wall.receiveShadow = true; scene.add(wall);
  const tb = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 1.2), new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.7 })); tb.position.set(0, 0.35, -1); tb.castShadow = tb.receiveShadow = true; scene.add(tb);
  const tv = tvSet(); tv.position.set(0, 0.7, -0.95); scene.add(tv); const gl = new THREE.PointLight(0xa8c8ff, 7, 9); gl.position.set(0, 2.2, 2.6); scene.add(gl);
  const A = person80(0, 'surprised'), B = person80(3, 'shock'); A.root.position.set(-0.72, 0.0, 0.5); B.root.position.set(0.76, 0.0, 0.4); A.root.rotation.y = 1.15; B.root.rotation.y = -1.15; scene.add(A.root, B.root);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    tv.screen(t + 2); gl.intensity = 7 + Math.sin(t * 11) * 0.8;
    A.act(t, [[0, 'surprised', POSES.stand], [1.0, 'worried', POSES.think]], { lookAt: V(0, 1.2, -0.6) }); B.act(t, [[0, 'shock', POSES.shockHands], [1.2, 'sad', POSES.stand]], { lookAt: V(0, 1.2, -0.6), seed: 3 });
    move(c, moves.dolly(t, { from: [0, 1.8, 6.6], to: [0, 1.7, 5.7], look: [0, 1.0, -0.8], T: 2.1 }));
    return {};
  } };
}
// ============ 14a: All because someone thought (the hero has the idea) ============
function s14a({ makeStage }) {
  const { scene, S } = square(makeStage, { n: 3600, crowdN: 0 }, { at: [0, 3, 11], size: 12 });
  const H = putHero(scene, 'smug'), R0 = rope(scene, 0.024); const b = balloon(0xe8283a, 0.4, 1.0); scene.add(b);
  const HOLD = { lSh: [-1.0, 0, 0.35], lEl: [-1.3, 0, 0], rSh: [-2.4, 0, -0.35], rEl: [-0.5, 0, 0] };
  const c = cam(34);
  return { scene, camera: c, update(t) {
    S.release(-1, t); R0.set(V(0.6, 1.4, 12.7), RING);
    H.act(t, [[0, 'smug', POSES.think], [0.75, 'grin', HOLD, { hands: { l: 'grip', r: 'point' } }], [1.5, 'proud', POSES.hipsHands]], { lookAt: t < 0.75 ? V(1, 4, 16) : null });
    const w = wp(H.j.lWr); b.position.set(w.x + 0.12, w.y + 1.08, w.z + 0.05); b.rotation.z = Math.sin(t * 2.4) * 0.09; b.visible = t > 0.75 && t < 1.5;
    const f = hp(H); move(c, moves.dolly(t, { from: [f[0] + 0.7, f[1] - 0.1, f[2] + 2.5], to: [f[0] + 0.45, f[1] - 0.05, f[2] + 1.95], look: [f[0], f[1] - 0.05, f[2]], T: 2.1 }));
    return {};
  } };
}
// ============ 14b: releasing a million balloons was a great idea. (he grabs the rope and yanks: the hook's frame) ============
function s14b({ makeStage }) {
  const { scene, S, H, R0, B, flow } = hookScene(makeStage);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const at = 1.15, p = PULL(t < at ? 0.1 * easeOut(range(t, 0, 0.3)) + 0.03 * Math.sin(t * 8) : yank(t, at)), u = t - at;
    H.act(t, [[0, 'smirk', p, { hands: { l: 'grip', r: 'fist' } }], [0.6, 'grin', p, { hands: { l: 'grip', r: 'fist' } }], [at, 'laugh', p, { hands: { l: 'grip', r: 'fist' } }]], { idle: false, poseBlend: 0.01 });
    R0.set(hands(H), RING); S.release(u, t); S.crowd.set(t, u > 0 ? 1 : 0.3);
    const st = flow(Math.max(0, u)); B.userData.update((i, o, r) => { st(i, o, r); o.s = Math.max(0, Math.min(1, (u - r[1] * 0.35) * 6)); });
    const f = hp(H), k = easeInOut(range(t, 0.4, 1.9)), A = HOOK_A[0], n = new THREE.Vector3(...A.dir).normalize(), d = 2.9 + (A.dist - 2.9) * k;
    move(c, { pos: [f[0] + 0.12 + n.x * d, f[1] - 0.1 + n.y * d, f[2] + n.z * d], look: [f[0] + 0.12, f[1] - 0.1, f[2]] });
    return {};
  } };
}

// ---- test shots ----
function turn({ makeStage }) {   // faces, close
  const scene = stage(makeStage, 8); studioFloor(scene, 'teal'); depthSun(scene, { at: [0, 1.2, 0], size: 3 }); const H = putHero(scene, 'neutral', [0, 0, 0]); const c = cam(28);
  const N = ['neutral', 'happy', 'grin', 'laugh', 'shock', 'scared', 'sad', 'angry', 'smug', 'worried'];
  return { scene, camera: c, update(t) { const k = Math.min(N.length - 1, Math.floor(t / 0.5)); H.act(t, N.map((n, i) => [i * 0.5, n, POSES.stand]), {}); const f = hp(H); move(c, { pos: [f[0] + 0.35, f[1], f[2] + 1.25], look: [f[0], f[1] - 0.03, f[2]] }); return {}; } };
}
function poses({ makeStage }) {   // whole body
  const scene = stage(makeStage, 8); studioFloor(scene, 'orange'); depthSun(scene, { at: [0, 1, 0], size: 4 }); const H = putHero(scene, 'neutral', [0, 0, 0]); const c = cam(30);
  const N = [['neutral', POSES.stand], ['grin', CHEER2, { hands: { l: 'fist', r: 'fist' } }], ['grin', POSES.point, { hands: 'point' }], ['smug', POSES.hipsHands], ['shock', POSES.shockHands, { hands: { l: 'open', r: 'open' } }], ['sad', SLUMP], ['confused', POSES.shrug, { hands: { l: 'open', r: 'open' } }], ['laugh', PULL(0.1), { hands: { l: 'grip', r: 'fist' } }], ['laugh', PULL(1), { hands: { l: 'grip', r: 'fist' } }], ['happy', t => walkPose(t, 1.8, 1)]];
  return { scene, camera: c, update(t) { H.act(t, N.map((n, i) => [i * 0.5, ...n]), {}); move(c, { pos: [1.2, 1.2, 4.6], look: [0, 0.95, 0] }); return {}; } };
}
function cast({ makeStage }) {   // everyone, whole body, talking
  const scene = stage(makeStage, 8); studioFloor(scene, 'mint'); depthSun(scene, { at: [0, 1, 0], size: 4 });
  const P = ['anna', 'joe', 'kid', 'walt', 'maya', 'ken'].map((n, i) => { const p = makePerson(CAST[n]); p.root.position.set(-0.85 + (i % 3) * 0.85, i < 3 ? 0 : 0.75, i < 3 ? 0.6 : -0.6); if (i >= 3) p.root.position.x += 0.0; scene.add(p.root); return p; });
  const c = cam(34); const Q = [POSES.explain, POSES.hipsHands, CHEER2, POSES.think, POSES.wave, POSES.armsCrossed], FC = ['happy', 'grin', 'laugh', 'smug', 'surprised', 'smirk'];
  return { scene, camera: c, update(t, T) { P.forEach((p, i) => p.act(t, [[0, FC[i], Q[i], { speak: i === 0 }], [1, ['angry', 'shock', 'scared', 'sad', 'annoyed', 'confused'][i], [POSES.point, POSES.shockHands, POSES.cower, POSES.facepalm, POSES.shrug, POSES.stand][i]]], { T, words: WORDS, seed: i })); move(c, { pos: [0.3, 1.9, 7.4], look: [0, 1.05, 0] }); return {}; } };
}
function closeups({ makeStage }) {   // each face close, four expressions, with accessories on the second half
  const scene = stage(makeStage, 8); studioFloor(scene, 'teal'); depthSun(scene, { at: [0, 1.2, 0], size: 4 });
  const N = ['anna', 'maya', 'ken', 'joe', 'walt', 'kid', 'organizer'], P = N.map((n, i) => { const p = makePerson(CAST[n]); p.root.position.set(i * 3, 0, 0); scene.add(p.root); return p; });
   P[2].j.head.add(hat('cap', 0xc01828)); P[3].j.head.add(hat('cap', 0x34343a)); P[4].j.head.add(glasses()); accessorize(P[1], ['earrings']); accessorize(P[0], [{ name: 'nametag', text: 'ANNA' }]); accessorize(P[5], ['backpack']);
  const c = cam(26); return { scene, camera: c, update(t, T) { const i = Math.min(6, Math.floor(t)), u = t - i; P.forEach((p, k) => p.act(u, [[0, 'happy', POSES.stand, { speak: true }], [0.5, ['angry', 'smug', 'shock', 'laugh', 'sad', 'grin', 'angry'][k], POSES.stand]], { T, words: WORDS, seed: k })); const f = hp(P[i]); move(c, { pos: [f[0] + 0.3, f[1] + 0.02, f[2] + 1.35], look: [f[0], f[1] - 0.06, f[2]] }); return {}; } };
}
export const SHOTS = [
  { start: 0, end: 2.7, build: lit(s1, 'sunny'), hook: true },
  { start: 2.7, end: 7.7, build: lit(turn, 'teal') },
  { start: 7.7, end: 12.7, build: lit(poses, 'orange') },
  { start: 12.7, end: 14.7, build: lit(cast, 'mint') },
  { start: 14.7, end: 21.7, build: lit(closeups, 'teal') },
];
