import * as THREE from 'three';
import { V, cam, place, shake, kf, range, easeOut, easeIn, easeInOut, clamp, moves, move, frameOn, HOOK_ANGLES } from './anim.js';
import { LOOKS, lit, stage, studioFloor, hill } from './lib.js';
import { makeStick, POSES, walkPose } from './stick.js';
import { makeHand } from './hands.js';
import { accessorize } from './accessories.js';
import { dressRoom, dressDesk, dressOutdoor, extras, dust, embers, smoke, birds } from './dressing.js';
import { WORDS } from './words.js';
import { glowSprite } from './props.js';
import { bigText } from './pompeii.js';
import { pompeii, town, cella, plan, stoneBed, mattress, blanket, fresco, vesuvius, ashColumn, ashFall, ashLayer, roman, archaeologist, tourist, camera, brush, spade } from './pompeii.js';

// This man is paying to lie down on a bed made of solid stone.
export const CAPTIONS = [
  [0.24, 'This man is paying'],
  [1.52, 'to lie down'],
  [2.24, 'on a bed'],
  [2.96, 'made of solid'],
  [4.00, 'stone'],
  [4.72, 'No springs'],
  [5.68, 'No wood'],
  [6.56, 'Just stone'],
  [7.84, 'This is the Lupanar'],
  [9.41, 'Pompeii\'s brothel'],
  [10.43, 'two thousand years'],
  [11.52, 'ago'],
  [12.24, 'Ten tiny rooms'],
  [13.52, 'each barely bigger'],
  [14.40, 'than its bed'],
  [15.52, 'A thin blanket'],
  [16.40, 'was all the padding'],
  [17.12, 'you got'],
  [17.92, 'But the weirdest'],
  [18.72, 'part is on the'],
  [19.28, 'walls'],
  [19.92, 'Above the doors'],
  [21.04, 'paintings'],
  [22.08, 'Very explicit paintings'],
  [24.16, 'And everywhere else?'],
  [25.36, 'Graffiti'],
  [26.56, 'Over a hundred'],
  [27.44, 'messages'],
  [28.00, 'scratched in by customers'],
  [29.68, 'Names'],
  [30.16, 'Dates'],
  [31.08, 'Boasts'],
  [32.00, 'Then'],
  [32.40, 'in 79 AD'],
  [33.60, 'Vesuvius blew'],
  [34.80, 'and ash sealed'],
  [35.92, 'it all'],
  [36.72, 'It was dug'],
  [37.28, 'out in 1862'],
  [38.72, 'and it\'s still'],
  [39.44, 'standing'],
  [40.40, 'And yes'],
  [41.04, 'the stone beds'],
  [41.92, 'are still there'],
  [42.56, 'too', 43.30],
];
export const DURATION = 43.50;
THREE.Sprite.prototype.raycast = function () {};   // smoke and glow sprites never block the frame check
export const FADES = [[36.44, 36.58, 36.66, 36.8]];

// ---------- looks: Pompeii daylight (far haze so Vesuvius shows), the cell (warm light through the door), the ash ----------
LOOKS.pompeii = { stage: { ...LOOKS.field.stage, sunDir: [-8, 10, 7], fog: [0xead9bf, 140, 760], sky: { top: 0x3a78c6, mid: 0x86b4e2, horizon: 0xf4dab4, floorC: 0xe8d6bc } }, post: LOOKS.field.post };
LOOKS.cell = { stage: { sunDir: [2.5, 5, 10], sun: 2.8, sunColor: 0xffd6a0, hemi: 0.55, hemiSky: 0xffe8c8, hemiGround: 0x6a4a34, rim: 0.4, rimColor: 0xffd8a8, env: 0.45, fog: [0x2a1e16, 8, 28] },
  post: { grade: { tint: [1.07, 1.0, 0.9], sat: 1.06, contrast: 1.08, vignette: 0.42 }, ao: 1.2 } };
LOOKS.ash = { stage: { sunDir: [-6, 7, 4], sun: 1.3, sunColor: 0xff9a60, hemi: 0.4, hemiSky: 0x8a7a70, hemiGround: 0x3a3430, rim: 0.6, rimColor: 0xff8040,
  sky: { top: 0x1e1a18, mid: 0x3a302a, horizon: 0x7a5a44, floorC: 0x5a5048 }, fog: [0x4a4038, 8, 60] },
  post: { grade: { tint: [1.05, 0.97, 0.92], sat: 0.75, contrast: 1.1, vignette: 0.5 }, ao: 1.0 } };

// ---------- shared helpers ----------
const W3 = () => new THREE.Vector3();
const headPos = s => { s.root.updateMatrixWorld(true); return s.j.head.getWorldPosition(W3()).toArray(); };
const S = (o, k) => ({ ...POSES.stand, ...o, ...(k || {}) });
const SIT = POSES.sit;
// the street with Vesuvius behind the Lupanar
function street(scene, o = {}) { const P = pompeii(scene, { seed: 3, ...o }); const v = vesuvius(); v.position.set(30, 0, -175); scene.add(v); P.ves = v; return P; }
// a cell with a floor and corridor wall round it, so wide shots never see the void
function cell(scene, o = {}) { const C = cella(scene, o); const f = new THREE.Mesh(new THREE.BoxGeometry(30, 0.1, 30), new THREE.MeshStandardMaterial({ color: 0x7a6a58, roughness: 1 })); f.position.y = -0.12; f.receiveShadow = true; scene.add(f);
  const wm = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 1 }); for (const x of [-3.1, 3.1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.8, 0.15), wm); w.position.set(x, 1.4, -1.3); w.receiveShadow = true; scene.add(w); }
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(12, 0.1, 6), new THREE.MeshStandardMaterial({ color: 0xcfc2aa, roughness: 1 })); ceil.position.set(0, 2.8, 1.5); scene.add(ceil);
  return C; }
// the hero: the same Roman in every Roman-era shot (cream tunic, short dark hair, beard, belt), and his look-alike tourist today
const HERO = (face = 'neutral') => roman(0, face);
const LOOKALIKE = (face = 'happy') => { const s = makeStick({ outfit: 'shirt', outfitColor: 0x3a7ad8, hair: 'short', hairColor: 0x2a1e16, face }); accessorize(s, ['beard', 'backpack', 'watch']); return s; };
// the hook's first angle, seated head about here: the last shot ends on this view so the replay loops
const HOOK_HEAD = [-0.6, 1.2, 0.12], HOOK_DIR = [0.6, 0.2, 1], HOOK_DIST = 3.6;   // the hero and the stone bed under him
const hookView = () => { const n = new THREE.Vector3(...HOOK_DIR).normalize().multiplyScalar(HOOK_DIST); return { pos: [HOOK_HEAD[0] + n.x, HOOK_HEAD[1] + n.y, HOOK_HEAD[2] + n.z], look: HOOK_HEAD, fov: 32 }; };
const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const DIG = { spine: [0.45, 0, 0], rSh: [-1.0, 0, -0.2], rEl: [-0.6, 0, 0], lSh: [-0.8, 0, 0.2], lEl: [-0.7, 0, 0] };
const digPose = u => ({ ...DIG, spine: [0.35 + Math.max(0, Math.sin(u * 5)) * 0.25, 0, 0], rSh: [-0.9 - Math.sin(u * 5) * 0.4, 0, -0.2], lSh: [-0.7 - Math.sin(u * 5) * 0.4, 0, 0.2] });
const PHOTO = { rSh: [-1.35, 0, -0.35], rEl: [-1.5, 0, 0.3], lSh: [-1.35, 0, 0.35], lEl: [-1.5, 0, -0.3] };

// ============ 1: Ancient Rome had brothels where people (the hook: the empty stone bed, close, three angles) ============
function s1({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: false });
  const h = HERO('happy'); h.root.rotation.y = Math.PI / 2; scene.add(h.root);
  const c = cam(32);
  return { scene, camera: c, update(t) {
    const k = easeIn(range(t, 0, 0.32)), bump = Math.max(0, 1 - Math.abs(t - 0.34) / 0.1);
    h.root.position.set(-0.6, 0.45 - k * 0.25 - bump * 0.05, 0.12);
    const fall = S(SIT, { lSh: [-0.4, 0, 1.2], rSh: [-0.4, 0, -1.2], lEl: [-0.3, 0, 0], rEl: [-0.3, 0, 0] });
    const ow = S(SIT, { spine: [-0.25, 0, 0], lSh: [0.6, 0, 0.5], lEl: [-1.4, 0, 0], rSh: [-0.3, 0, -2.4], rEl: [-0.5, 0, -1.6] });
    h.act(t, [[0, 'happy', fall], [0.34, 'shock', ow], [0.95, 'angry', S(ow, { head: [0.1, 0, 0.2] })], [1.8, 'sad', S(ow, { spine: [0.15, 0, 0], head: [0.25, 0, 0] })]], { seed: 1, idle: false, lookAt: c });
    const m = moves.reframe(t, { target: h.j.head, every: 0.9, angles: [
      { dir: HOOK_DIR, dist: HOOK_DIST, target: HOOK_HEAD }, { dir: [0.6, 0.05, 0.8], dist: 2.9, target: [-0.62, 1.1, 0.1] }, { dir: [0.35, 0.35, 1], dist: 2.3 }] });
    move(c, m); return { dof: m.dof };
  } };
}
// ============ 1b: had sex on beds made of stone (a Roman sits down hard on the bare stone: ouch) ============
function s1b({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: false });
  const h = HERO('annoyed'); h.root.rotation.y = Math.PI / 2; h.root.position.set(-0.6, 0.2, -0.5); scene.add(h.root);
  const hand = makeHand({ side: 'r', sleeve: 0xe8dcc0, scale: 0.9 }); hand.pose('fist'); const outer = new THREE.Group(), inner = new THREE.Group();
  inner.add(hand); inner.rotation.x = Math.PI / 2; outer.add(inner); outer.rotation.y = -Math.PI / 2; scene.add(outer);
  const c = cam(32);
  return { scene, camera: c, update(t) {
    h.act(t, [[0, 'annoyed', S(SIT, { rSh: [-0.6, 0, -0.3], rEl: [-0.8, 0, 0] })], [1.3, 'angry', S(SIT, { rSh: [-0.6, 0, -0.3], rEl: [-0.8, 0, 0] })]], { seed: 2, idle: false });
    const kn = u => Math.max(0, 1 - Math.abs(u) / 0.09), hit = kn(t - 0.62) + kn(t - 0.88) + kn(t - 1.14);
    outer.position.set(-0.45, 0.74 + 0.14 - hit * 0.12, 0.62);
    const m = moves.macro(t, { target: [-0.5, 0.8, 0.62], dir: [0.5, 0.45, 1], dist: 0.62, push: 0.06, fov: 32 }); move(c, m);
    return { dof: m.dof, fx: { punch: hit * 0.15 } };
  } };
}
// ============ 2: And archaeologists have actually found one. (brushing the dirt off a stone bed in a dig) ============
function s2({ makeStage }) {
  const scene = stage(makeStage, 8); studioFloor(scene, 0x9a7650);
  const bed = stoneBed({ plaster: false }); scene.add(bed);
  const dirt = new THREE.MeshStandardMaterial({ color: 0x7a5a3a, roughness: 1 });
  for (const [w, h, d, x, z] of [[8, 1.0, 1.4, 0, -1.6], [1.4, 1.0, 5, -2.4, 0.4], [1.2, 0.5, 1.2, 2.6, -1.2]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), dirt); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; scene.add(b); }
  const sp = spade(); sp.position.set(-1.6, 0.9, -0.6); sp.rotation.z = 0.35; scene.add(sp);
  const a = archaeologist(0, 'neutral'); a.root.position.set(1.15, 0, 0.25); a.root.rotation.y = -Math.PI / 2 - 0.3; scene.add(a.root);
  const b = brush(); b.rotation.x = Math.PI; b.position.y = -0.05; a.j.rWr.add(b);
  dust(scene, { box: [-1.2, 0.3, -0.8, 1.2, 1.8, 0.8], n: 160, color: 0xe8d0a8, size: 0.02 });
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const brushP = u => ({ spine: [0.6, 0, 0], rSh: [-1.3 + Math.sin(u * 14) * 0.25, 0, -0.3], rEl: [-0.3, 0, 0], lSh: [-0.3, 0, 0.4], lEl: [-0.6, 0, 0], lKn: [0.4, 0, 0], rKn: [0.4, 0, 0], drop: -0.08 });
    a.act(t, [[0, 'neutral', brushP], [0.8, 'surprised', brushP], [1.25, 'proud', S(POSES.point, { rSh: [-1.0, 0, -0.1] })], [2.0, 'grin', S(POSES.point, { rSh: [-1.0, 0, -0.1] })]], { seed: 2, lookAt: t < 1.25 ? bed : c });
    move(c, frameOn([a.root, bed], { dir: [0.35 + t * 0.06, 0.35, 1], pad: 1.1 - t * 0.04, fov: 34 }));
    return {};
  } };
}
// ============ 3: In the Roman city of Pompeii (high over the town, Vesuvius behind) ============
function s3({ makeStage }) {
  const scene = stage(makeStage, 120); town(scene, { n: 7 }); birds(scene, { n: 8, area: [-40, 30, -60, 40, 20] });
  const v = vesuvius({ r: 85, h: 70 }); v.position.set(40, 0, -200); scene.add(v);
  smoke(scene, { at: [40, 64, -200], n: 10, size: 3, height: 14, color: 0xd8d0c8, opacity: 0.5 });
  const c = cam(42);
  return { scene, camera: c, update(t) {
    move(c, moves.dolly(t, { from: [-20, 62, 135], to: [-6, 34, 92], look: [20, 22, -110], lookTo: [8, 6, -30], T: 2.7, ease: easeInOut }));
    return { ao: 0.3 };
  } };
}
// ============ 3b: a building called the Lupanar served as a brothel (down the street to it) ============
function s3b({ makeStage }) {
  const scene = stage(makeStage, 40); street(scene);
  const R = []; for (let i = 0; i < 5; i++) { const r = i === 2 ? HERO('smug') : roman(i + 1, ['happy', 'neutral', 'smug', 'grin', 'neutral'][i]); scene.add(r.root); R.push(r); }
  const c = cam(38);
  return { scene, camera: c, update(t) {
    R.forEach((r, i) => { const dir = i % 2 ? 1 : -1, x = [-1.8, 1.6, -0.8, 2.2, 0.6][i], z0 = [-4, -9, 6, 0, -6][i];
      r.root.position.set(x, x * x > 4 ? 0.35 : 0, z0 + dir * t * 1.2); r.root.rotation.y = dir > 0 ? 0 : Math.PI;
      const wp = u => walkPose(u + i, 1.8, 1); r.act(t, [[0, r.face || 'neutral', wp], [1.2 + i * 0.2, ['grin', 'smirk', 'happy', 'surprised', 'laugh'][i], wp]], { seed: i, idle: false }); });
    move(c, moves.dolly(t, { from: [0.4, 1.7, 16], to: [0, 3.2, 3], look: [0, 3, -16], lookTo: [0, 4.2, -16], T: 2.78, ease: easeOut }));
    return {};
  } };
}
// ============ 4: Inside were several tiny rooms. (the plan from above: a corridor and its cells) ============
function s4({ makeStage }) {
  const scene = stage(makeStage, 14); studioFloor(scene, 0x7a6a58);
  const P = plan(scene); P.group.rotation.y = Math.PI / 2;
  const ten = bigText('10 ROOMS', { h: 1.6 }); ten.rotation.x = -Math.PI / 2; ten.position.set(0, 3.2, 0); scene.add(ten);
  const c = cam(40);
  return { scene, camera: c, update(t) {
    ten.scale.setScalar(Math.max(0.01, easeOut(range(t, 0.2, 0.5)))); ten.rotation.z = -t * 0.08;
    move(c, moves.topDown(t, { target: [0, 0, 0], h: 21 - t * 1.4, spin: 0.08, fov: 40 }));
    return {};
  } };
}
// ============ 5: Each contained a raised bed built from stone and mortar. (the bed builds itself, stone by stone) ============
function s5({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: false, frescoes: false }); C.bed.visible = false;
  const bed = stoneBed(); bed.rotation.y = Math.PI / 2; bed.position.copy(C.bed.position); C.group.add(bed);
  const B = bed.userData.blocks, home = B.map(b => b.position.clone());
  const c = cam(34);
  return { scene, camera: c, update(t) {
    B.forEach((b, i) => { const at = 0.1 + i * 0.16, k = range(t, at, at + 0.28), e = easeOut(k);
      b.visible = t >= at; b.position.copy(home[i]); b.position.y += (1 - e) * 1.4;
      if (i === 12) { b.scale.set(Math.max(0.01, e), 1, 1); b.position.y = home[i].y; } });
    move(c, moves.dolly(t, { from: [0.2, 2.0, 3.0], to: [-0.1, 1.7, 2.4], look: [-0.71, 0.4, -0.1], T: 3.5 }), {}); c.fov = 44; c.updateProjectionMatrix();
    return {};
  } };
}
// ============ 6: Mattresses or blankets would have covered the hard surfaces (a mattress, then a blanket, drop on) ============
function s6({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: false }); const top = 0.66;
  const bl = blanket(); scene.add(bl);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const k2 = easeIn(range(t, 0.25, 0.6)), sq1 = 0, sq2 = Math.max(0, 1 - Math.abs(t - 0.65) / 0.15);
    bl.position.set(-0.71, top + (1 - k2) * 1.4, 0.2); bl.rotation.y = Math.PI / 2 + (1 - k2) * 1.2; bl.scale.set(1, 1 - sq2 * 0.4, 1);
    move(c, moves.dolly(t, { from: [0.1, 1.9, 2.8], to: [-0.1, 1.65, 2.3], look: [-0.7, 0.6, -0.1], T: 1.64 })); c.fov = 44; c.updateProjectionMatrix();
    return { fx: { punch: sq1 * 0.3 } };
  } };
}
// ============ 6b: the hard surfaces (the same Roman sits on the blanket this time: much better) ============
function s6b({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: true });
  C.blanket.position.y = 0.66;
  const r = roman(0, 'neutral'); r.root.rotation.y = Math.PI / 2; r.root.position.set(-0.58, 0.22, 0.1); scene.add(r.root);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const pat = u => S(SIT, { lSh: [-0.5, 0, 0.4], lEl: [-0.4 - Math.max(0, Math.sin(u * 9)) * 0.4, 0, 0], drop: -0.45 + Math.max(0, Math.sin(u * 4)) * 0.02 });
    r.act(t, [[0, 'surprised', pat], [0.5, 'happy', pat], [1.1, 'laugh', S(SIT, { rSh: [-0.3, 0, -0.8], rEl: [-1.4, 0, 0.6] })]], { seed: 3, lookAt: c });
    move(c, frameOn([r.root], { dir: [0.5, 0.2, 1], pad: 1.3 - t * 0.08, fov: 34 }));
    return {};
  } };
}
// ============ 7: But the strangest feature was on the walls. (from the bed up to the painted wall) ============
function s7({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: true });
  const f2 = fresco({ w: 0.8, h: 0.55, seed: 9 }); f2.position.set(0.7, 1.95, -1.23); scene.add(f2);
  const r = HERO('neutral'); r.root.position.set(0.6, 0, 0.15); r.root.rotation.y = Math.PI + 0.35; scene.add(r.root);
  const c = cam(36), look = new THREE.Vector3(0.1, 1.95, -1.25);
  return { scene, camera: c, update(t) {
    r.act(t, [[0, 'neutral', S({})], [0.6, 'confused', S({ head: [-0.35, 0, 0.1] })], [1.5, 'surprised', S(POSES.point, { head: [-0.35, 0, 0], rSh: [-2.2, 0, -0.2] })]], { seed: 4, lookAt: look });
    move(c, moves.dolly(t, { from: [-0.3, 0.85, 2.4], to: [-0.15, 1.3, 2.75], look: [-0.6, 0.7, -0.2], lookTo: [0.05, 1.75, -1.2], T: 1.8, ease: easeInOut }));
    return {};
  } };
}
// ============ 8: The rooms contained explicit paintings (the faded, flaking panels, close and soft) ============
function s8({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: true });
  const f2 = fresco({ w: 0.8, h: 0.55, seed: 9 }); f2.position.set(0.7, 1.95, -1.23); scene.add(f2);
  const c = cam(30);
  return { scene, camera: c, update(t) {
    const m = moves.macro(t, { target: [-0.15 + easeInOut(range(t, 0.2, 2.1)) * 0.85, 1.95, -1.23], dir: [0.15, -0.05, 1], dist: 1.6, push: 0.08, fov: 30 }); move(c, m);
    return { dof: { ...m.dof, maxblur: 0.02 } };
  } };
}
// ============ 8b: showing sexual scenes (a Roman woman turns, sees them, covers her eyes) ============
function s8b({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: true });
  const f2 = fresco({ w: 0.8, h: 0.55, seed: 9 }); f2.position.set(0.7, 1.95, -1.23); scene.add(f2);
  const w = HERO('neutral'); w.root.position.set(0.3, 0, 0.35); scene.add(w.root);
  const c = cam(34), look = new THREE.Vector3(0.2, 1.95, -1.25);
  return { scene, camera: c, update(t) {
    w.root.rotation.y = 0.0 + easeInOut(range(t, 0.05, 0.4)) * 0.0;
    w.act(t, [[0, 'surprised', S({ head: [-0.3, 0, 0] })], [0.5, 'shock', S(POSES.shockHands)], [0.95, 'laugh', S(POSES.facepalm, { lSh: [-1.0, 0, 0.2], lEl: [-2.4, 0, -0.5] })]], { seed: 5, lookAt: t < 0.5 ? look : c });
    move(c, moves.drift(t, { pos: [0.35, 1.5, 3.0], look: [0.25, 1.6, -0.6], push: 0.25 }));
    return {};
  } };
}
// ============ 9: And graffiti left behind by people (a hand scratches letters into the plaster) ============
function s9({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: true });
  const g = C.graf; const sp = g.userData.spots, total = sp.reduce((a, p) => a + p.s.length, 0);
  const h = makeHand({ side: 'r', sleeve: 0xe8dcc0, scale: 0.6 }); h.pose('pinch'); const piv = new THREE.Group(); h.position.y = -0.14; piv.add(h); scene.add(piv);
  const sty = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0x8a7a5a, metalness: 0.5, roughness: 0.4 })); sty.position.y = 0.06; h.hand.fingers[0].segs[2].add(sty);
  const c = cam(30);
  return { scene, camera: c, update(t) {
    const k = 0.12 + range(t, 0.0, 1.9) * 0.88; g.userData.reveal(k);
    let n = Math.floor(k * total), p = sp[0]; for (const q of sp) { if (n <= q.s.length) { p = q; break; } n -= q.s.length; }
    const cx = p.x + Math.min(n, p.s.length) * p.sz * 0.62, cy = p.y - p.sz * 0.3;
    const z = -0.2 + (cx / 600 - 0.5) * 1.3, y = 1.45 + (0.5 - cy / 450) * 0.95;
    piv.position.set(1.1 + Math.sin(t * 30) * 0.004, y, z); piv.rotation.set(0.25, -0.5, -0.85);
    const m = moves.macro(t, { target: [1.04, y - 0.06, z + 0.05], dir: [-1, 0.05, 0.45], dist: 0.95, push: 0.05, fov: 34 }); move(c, m);
    return { dof: m.dof };
  } };
}
// ============ 9b: who visited the building (two visitors: one signs his name, the other laughs) ============
function s9b({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: true });
  const a = HERO('smug'), b = roman(4, 'neutral'); a.root.position.set(0.7, 0, 0.0); a.root.rotation.y = Math.PI / 2; b.root.position.set(0.05, 0, 0.75); b.root.rotation.y = 1.9; scene.add(a.root, b.root);
  const c = cam(34), wall = new THREE.Vector3(1.13, 1.5, -0.2);
  return { scene, camera: c, update(t) {
    const scr = u => S({ rSh: [-1.5, 0, -0.3 + Math.sin(u * 16) * 0.08], rEl: [-0.5, 0, 0] });
    a.act(t, [[0, 'smug', scr], [0.9, 'proud', S(POSES.hipsHands)]], { seed: 6, lookAt: t < 0.9 ? wall : b.j.head });
    b.act(t, [[0, 'surprised', S({})], [0.6, 'laugh', POSES.laughing], [1.2, 'grin', S(POSES.point, { rSh: [-1.4, 0, -0.1] })]], { seed: 7, lookAt: t < 0.6 ? wall : a.j.head });
    move(c, frameOn([a.root, b.root, wall.toArray()], { dir: [-0.55, 0.2, 1], pad: 1.05, fov: 36 }));
    return {};
  } };
}
// ============ 10: Then, in 79 AD (a calm street; Vesuvius smokes gently at the end of it) ============
function s10({ makeStage }) {
  const scene = stage(makeStage, 40); const P = pompeii(scene, { rows: false }); P.ves = vesuvius(); P.ves.position.set(26, 0, -170); scene.add(P.ves);
  smoke(scene, { at: [26, 37, -170], n: 12, size: 3, height: 16, color: 0xcfc6bc, opacity: 0.55 });
  const sign = bigText('79 AD', { h: 1.6 }); sign.position.set(3.3, 6.2, -10); scene.add(sign);
  const a = HERO('happy'), b = roman(6, 'grin'); a.root.position.set(2.75, 0, 2.6); a.root.rotation.y = 0.9; b.root.position.set(3.6, 0, 3.6); b.root.rotation.y = -1.0; scene.add(a.root, b.root);
  const c = cam(40);
  return { scene, camera: c, update(t) {
    const rum = range(t, 1.1, 1.6), pop = easeOut(range(t, 0.25, 0.5)); sign.scale.setScalar(Math.max(0.01, pop * (1 + Math.sin(range(t, 0.25, 0.7) * Math.PI) * 0.15))); sign.lookAt(c.position);
    a.act(t, [[0, 'happy', POSES.explain], [1.2, 'worried', S({ head: [-0.4, 0.4, 0] })]], { seed: 8, lookAt: t < 1.2 ? b.j.head : P.ves });
    b.act(t, [[0, 'laugh', POSES.laughing], [1.25, 'scared', S(POSES.shockHands)]], { seed: 9, lookAt: t < 1.25 ? a.j.head : P.ves });
    move(c, moves.dolly(t, { from: [3.4, 1.3, 8.8], to: [3.1, 1.35, 8.0], look: [3.2, 4.5, -60], T: 1.64 }), { shakeAmp: rum * 0.6, t });
    return { ao: 0.3 };
  } };
}
// ============ 10b: Mount Vesuvius erupted. (the column of ash bursts up over the town) ============
function s10b({ makeStage }) {
  const scene = stage(makeStage, 60); pompeii(scene, { rows: false, lup: false });
  const v = vesuvius(); v.position.set(0, 0, -150); scene.add(v);
  const col = ashColumn({ height: 70 }); col.position.set(0, 36, -150); scene.add(col);
  embers(scene, { at: [0, 36, -150], n: 90, spread: 10, height: 40 });
  const c = cam(40);
  return { scene, camera: c, update(t) {
    col.userData.set(t, easeOut(range(t, 0.05, 1.7)));
    move(c, moves.dolly(t, { from: [0, 3, 30], to: [0, 3.5, 22], look: [0, 48, -150], T: 1.72 }), { shakeAmp: 1 - range(t, 0.2, 1.6) * 0.6, t });
    return { bloom: 0.6, ao: 0 };
  } };
}
// ============ 11: Volcanic material buried Pompeii. (ash pours down; people run; the street fills) ============
function s11({ makeStage }) {
  const scene = stage(makeStage, 30); street(scene);
  const ash = ashLayer({ w: 14, d: 60 }); ash.position.set(0, 0, 0); scene.add(ash);
  const fall = ashFall({ box: [-8, 0, -20, 8, 12, 14] }); scene.add(fall);
  const R = []; for (let i = 0; i < 4; i++) { const r = i === 3 ? HERO('scared') : roman(i + 2, 'scared'); scene.add(r.root); R.push(r); }
  const c = cam(40);
  return { scene, camera: c, update(t) {
    fall.userData.fall(t * 2.5); const lvl = easeIn(range(t, 0.1, 2.4)) * 2.2; ash.position.y = lvl - 0.05;
    R.forEach((r, i) => { r.root.position.set([-1.2, 1.0, 0.0, -0.4][i], Math.max(0, lvl - 0.3) * 0.3, -9 + i * 2.2 + t * 3.2); r.act(t, [[0, ['scared', 'shock', 'scared', 'worried'][i], u => ({ ...walkPose(u + i, 3, 1.6), lSh: [-0.3, 0, 2.6], rSh: [-0.3, 0, -2.6], lEl: [-0.4, 0, 1.6], rEl: [-0.4, 0, -1.6] })]], { seed: i, idle: false }); });
    move(c, moves.crane(t, { target: [0, 1.2, -4], from: [0.5, 1.4, 14], to: [2, 9, 18], T: 2.4, ease: easeInOut }));
    return { grade: { sat: 0.8 - range(t, 0.5, 2.4) * 0.3 } };
  } };
}
// ============ 12: Nearly 2,000 years later (a grassy ash plain; only a roof peak shows; diggers at work) ============
function s12({ makeStage }) {
  const scene = stage(makeStage, 40); street(scene);
  const ash = ashLayer({ w: 300, d: 300 }); ash.material.color.set(0x8a8a62); ash.position.y = 7.25; scene.add(ash);
  const yr = bigText('79 AD', { h: 1.5 }); yr.position.set(0, 11.2, -12.5); scene.add(yr);
  const A = []; for (let i = 0; i < 3; i++) { const a = archaeologist(i, 'neutral'); a.root.position.set([-1.5, 1.4, 0.0][i], 7.25, [-9.6, -9.8, -8.4][i]); a.root.rotation.y = [0.5, -0.6, 0.1][i] + Math.PI; const s = spade(); s.position.y = -0.25; s.rotation.x = Math.PI / 2; a.j.rWr.add(s); scene.add(a.root); A.push(a); }
  const c = cam(38);
  return { scene, camera: c, update(t) {
    yr.userData.set(Math.round(79 + easeInOut(range(t, 0.1, 0.95)) * (1862 - 79)) + ' AD'); yr.lookAt(c.position);
    A.forEach((a, i) => a.act(t, [[0, ['neutral', 'worried', 'neutral'][i], u => digPose(u + i)], [1.0, ['confused', 'surprised', 'happy'][i], u => digPose(u + i)]], { seed: i, idle: false }));
    const a = 0.5 - t * 0.2; move(c, frameOn([...A.map(x => x.root), [0, 8.3, -16], [0, 11.8, -12.5]], { dir: [Math.sin(a), 0.3, Math.cos(a)], pad: 0.85 - t * 0.05, fov: 38 }));
    return {};
  } };
}
// ============ 12b: archaeologists uncovered the building (the ash sinks away; the Lupanar stands again) ============
function s12b({ makeStage }) {
  const scene = stage(makeStage, 40); const P = street(scene);
  const ash = ashLayer({ w: 300, d: 300 }); ash.material.color.set(0x8a8a62); scene.add(ash);
  const A = []; for (let i = 0; i < 2; i++) { const a = archaeologist(i, 'happy'); a.root.position.set([-1.6, 1.6][i], 0, -8.6); a.root.rotation.y = [0.25, -0.25][i]; scene.add(a.root); A.push(a); }
  const c = cam(38);
  return { scene, camera: c, update(t) {
    const lvl = 7.25 - easeInOut(range(t, 0.05, 1.1)) * 7.3; ash.position.y = Math.max(-0.1, lvl);
    A.forEach((a, i) => { a.root.position.y = Math.max(0, lvl); a.act(t, [[0, 'surprised', S(POSES.shockHands)], [1.4, ['proud', 'grin'][i], i ? POSES.wave : S(POSES.hipsHands)]], { seed: i + 3, lookAt: c }); });
    const ly = Math.max(0, lvl); move(c, { pos: [2.6 - t * 0.3, 3.4 + ly * 0.6, 4.5 - t * 0.4], look: [0, 2.6 + ly * 0.75, -12], fov: 38 });
    return {};
  } };
}
// ============ 13: And today, visitors can still see (tourists in front of the Lupanar; a photo flash) ============
function s13({ makeStage }) {
  const scene = stage(makeStage, 40); street(scene);
  const T = []; for (let i = 0; i < 4; i++) { const p = i === 0 ? LOOKALIKE('happy') : tourist(i, ['happy', 'grin', 'surprised', 'happy'][i]); p.root.position.set([-1.7, 0.2, 1.8, -0.6][i], 0, [-8.4, -7.2, -8.8, -5.6][i]); p.root.rotation.y = Math.PI + [0.3, -0.1, -0.4, 0.15][i]; scene.add(p.root); T.push(p); }
  const cm = camera(); cm.position.set(0, 0.02, 0.26); T[1].j.head.add(cm);
  const fl = glowSprite(0xffffff, 1.2); fl.position.set(0, 0.02, 0.4); T[1].j.head.add(fl);
  const c = cam(38), door = new THREE.Vector3(-2, 1.5, -11.5);
  return { scene, camera: c, update(t) {
    fl.material.opacity = Math.max(0, 1 - Math.abs(t - 1.2) / 0.08);
    T.forEach((p, i) => p.act(t, i === 1 ? [[0, 'grin', S(PHOTO)], [1.3, 'laugh', S(PHOTO)]] : [[0, p.face || 'happy', i === 0 ? POSES.point : S({})], [0.8 + i * 0.3, ['surprised', '', 'grin', 'laugh'][i], i === 0 ? POSES.point : S({})]], { seed: i, lookAt: door }));
    const k = easeInOut(t / 2.72); move(c, { pos: [-0.6 + k * 1.8, 1.9 + k * 0.4, 0.5 - k * 1.0], look: [0.1, 2.4, -9.5], fov: 40 });
    return { fx: { flash: fl.material.opacity * 0.35 } };
  } };
}
// ============ 13b: this extraordinary piece of Roman sexual history (a tourist leans into the cell) ============
function s13b({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: true });
  const f2 = fresco({ w: 0.8, h: 0.55, seed: 9 }); f2.position.set(0.7, 1.95, -1.23); scene.add(f2);
  const p = LOOKALIKE('surprised'); p.root.rotation.y = Math.PI + 0.5; scene.add(p.root);
  const c = cam(36), look = new THREE.Vector3(0.1, 1.9, -1.2), END = hookView();
  return { scene, camera: c, update(t) {
    const w = easeInOut(range(t, 1.2, 2.0)); p.root.position.set(0.55 + w * 1.5, 0, 0.35 + w * 1.6); p.root.rotation.y = Math.PI + 0.5 - w * 2.4;
    const walk = u => (w > 0 && w < 1 ? walkPose(u, 1.8, 1) : null);
    p.act(t, [[0, 'surprised', S({ head: [-0.25, 0, 0] })], [0.7, 'grin', S(POSES.point, { rSh: [-2.0, 0, -0.1], head: [-0.25, 0, 0] })], [1.2, 'laugh', u => walk(u) || S({})]], { seed: 11, lookAt: look, idle: false });
    const a = frameOn([p.root, C.bed, f2], { dir: [-0.15, 0.2, 1], pad: 1.0, fov: 36 }), k = easeInOut(range(t, 1.3, 2.45));
    move(c, { pos: lerp3(a.pos, END.pos, k), look: lerp3(a.look, END.look, k), fov: 36 + (END.fov - 36) * k });
    return { grade: { vignette: 0.42 + k * 0.1 } };
  } };
}
// ============ 9c: Names. Dates. Boasts. (three punches: a new word scratched on the plaster on each beat) ============
function s9c({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: true });
  const g = C.graf, sp = g.userData.spots, at = i => { const p = sp[i]; return [1.12, 1.45 + (0.5 - (p.y - p.sz * 0.3) / 450) * 0.95, -0.2 + ((p.x + p.s.length * p.sz * 0.3) / 600 - 0.5) * 1.3]; };
  const B = [[0, 5], [0.48, 6], [1.4, 0]];   // MARCVS (a name), IIII (a date), HIC FVI (I was here: a boast)
  const c = cam(30);
  return { scene, camera: c, update(t) {
    let i = 0; while (i + 1 < B.length && t >= B[i + 1][0]) i++;
    const u = t - B[i][0], m = moves.macro(u, { target: at(B[i][1]), dir: [[-1, 0.1, 0.4], [-1, -0.15, -0.3], [-1, 0.25, 0.1]][i], dist: 0.55, push: 0.08, fov: 30 }); move(c, m);
    return { dof: m.dof, fx: { punch: Math.max(0, 1 - u / 0.12) * 0.3 } };
  } };
}
// ============ 14: And yes, the stone beds are still there too. (today: the same bed, bare and ruined; ends on the hook's view so it loops) ============
function s14({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: false, graf: true });
  scene.traverse(o => { if (o.isMesh && o.material && o.material.color && !o.material.map) o.material = o.material.clone(), o.material.color.multiplyScalar(0.82); });
  for (const f of C.frescoes) f.material.opacity = 0.45, f.material.transparent = true;
  const rub = new THREE.MeshStandardMaterial({ color: 0x9a8e7c, roughness: 1 });
  for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.05 + (i % 3) * 0.03, 0), rub); r.position.set(-0.2 + Math.sin(i * 2.3) * 0.4, 0.04, 0.4 + Math.cos(i * 1.7) * 0.5); r.castShadow = r.receiveShadow = true; scene.add(r); }
  const chip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.25), new THREE.MeshStandardMaterial({ color: 0xcfc2a6, roughness: 1 })); chip.position.set(-0.35, 0.06, 0.95); chip.rotation.set(0.2, 0.6, 0.15); chip.castShadow = true; scene.add(chip);
  const c = cam(32), END = hookView(), FROM = { pos: [END.pos[0] + 0.5, END.pos[1] + 0.9, END.pos[2] + 1.4], look: [-0.7, 0.6, -0.1] };
  return { scene, camera: c, update(t) {
    const k = easeInOut(range(t, 0, 2.2));
    move(c, { pos: lerp3(FROM.pos, END.pos, k), look: lerp3(FROM.look, END.look, k), fov: 32 });
    return { grade: { sat: 0.85, vignette: 0.45 } };
  } };
}

export const SHOTS = [
  { start: 0.00, end: 2.40, build: lit(s1, 'cell'), hook: true, impacts: [[0.34, 0.6]] },
  { start: 2.40, end: 4.60, build: lit(s1b, 'cell'), qaIgnore: ['person1'], impacts: [[0.62, 0.3], [0.88, 0.3]] },
  { start: 4.60, end: 7.72, build: lit(s5, 'cell') },
  { start: 7.72, end: 10.30, build: lit(s3b, 'pompeii'), in: 'whip', qaIgnore: ['person1', 'person5'] },
  { start: 10.30, end: 12.24, build: lit(s3, 'pompeii') },
  { start: 12.24, end: 15.40, build: lit(s4, 'pompeii'), in: 'zoom' },
  { start: 15.40, end: 16.60, build: lit(s6, 'cell') },
  { start: 16.60, end: 17.80, build: lit(s6b, 'cell') },
  { start: 17.80, end: 19.80, build: lit(s7, 'cell'), in: 'glitch', qaIgnore: ['person1', 'no'] },
  { start: 19.80, end: 21.90, build: lit(s8, 'cell') },
  { start: 21.90, end: 24.04, build: lit(s8b, 'cell') },
  { start: 24.04, end: 26.44, build: lit(s9, 'cell') },
  { start: 26.44, end: 29.50, build: lit(s9b, 'cell') },
  { start: 29.50, end: 31.88, build: lit(s9c, 'cell') },
  { start: 31.88, end: 33.50, build: lit(s10, 'pompeii') },
  { start: 33.50, end: 34.90, build: lit(s10b, 'ash'), in: 'flash', impacts: [[0.15, 0.9]], shake: 1.5, ramp: [[0.25, 0.7, 0.5]] },
  { start: 34.90, end: 36.60, build: lit(s11, 'ash') },
  { start: 36.60, end: 38.70, build: lit(s12, 'pompeii') },
  { start: 38.70, end: 40.28, build: lit(s12b, 'pompeii') },
  { start: 40.28, end: DURATION + 1, build: lit(s14, 'cell'), loop: true, qaIgnore: ['no'] },
];
