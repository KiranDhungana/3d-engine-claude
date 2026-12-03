import * as THREE from 'three';
import { V, cam, place, shake, kf, range, easeOut, easeIn, easeInOut, clamp, moves, move, frameOn, HOOK_ANGLES } from './anim.js';
import { LOOKS, lit, stage, studioFloor, hill } from './lib.js';
import { makeStick, POSES, walkPose } from './stick.js';
import { makeHand } from './hands.js';
import { accessorize } from './accessories.js';
import { dressRoom, dressDesk, dressOutdoor, extras, dust, embers, smoke, birds } from './dressing.js';
import { WORDS } from './words.js';
import { glowSprite } from './props.js';
import { pompeii, town, cella, plan, stoneBed, mattress, blanket, fresco, vesuvius, ashColumn, ashFall, ashLayer, roman, archaeologist, tourist, camera, brush, spade } from './pompeii.js';

// Ancient Rome had brothels where people had sex on beds made of stone.
export const CAPTIONS = [
  [0.16, 'Ancient Rome had'],
  [0.96, 'brothels where people'],
  [1.92, 'had sex on beds'],
  [3.28, 'made of stone'],
  [4.72, 'And archaeologists'],
  [5.76, 'have actually found'],
  [6.72, 'one'],
  [7.36, 'In the Roman'],
  [8.08, 'city of Pompeii'],
  [9.28, 'a building called'],
  [10.00, 'the Lupanar served'],
  [11.36, 'as a brothel'],
  [12.80, 'Inside were several'],
  [13.92, 'tiny rooms'],
  [14.96, 'Each contained a raised'],
  [16.24, 'bed built from'],
  [17.12, 'stone and mortar'],
  [18.48, 'Mattresses or blankets'],
  [19.84, 'would have covered'],
  [20.48, 'the hard surfaces'],
  [21.76, 'But the strangest'],
  [22.64, 'feature was on the'],
  [23.44, 'walls'],
  [24.16, 'The rooms contained'],
  [25.12, 'explicit paintings'],
  [26.40, 'showing sexual scenes'],
  [28.00, 'And graffiti left'],
  [29.12, 'behind by people'],
  [29.84, 'who visited the building'],
  [31.68, 'Then'],
  [32.00, 'in 79 AD'],
  [33.20, 'Mount Vesuvius erupted'],
  [35.04, 'Volcanic material buried'],
  [36.48, 'Pompeii'],
  [37.44, 'Nearly 2,000 years'],
  [38.64, 'later'],
  [39.12, 'archaeologists uncovered'],
  [40.72, 'the building'],
  [41.60, 'And today'],
  [42.16, 'visitors can still'],
  [43.04, 'see this extraordinary'],
  [44.24, 'piece of Roman'],
  [45.20, 'sexual history', 46.58],
];
export const DURATION = 46.78;
THREE.Sprite.prototype.raycast = function () {};   // smoke and glow sprites never block the frame check
export const FADES = [[37.08, 37.3, 37.42, 37.66]];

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
const DIG = { spine: [0.45, 0, 0], rSh: [-1.0, 0, -0.2], rEl: [-0.6, 0, 0], lSh: [-0.8, 0, 0.2], lEl: [-0.7, 0, 0] };
const digPose = u => ({ ...DIG, spine: [0.35 + Math.max(0, Math.sin(u * 5)) * 0.25, 0, 0], rSh: [-0.9 - Math.sin(u * 5) * 0.4, 0, -0.2], lSh: [-0.7 - Math.sin(u * 5) * 0.4, 0, 0.2] });
const PHOTO = { rSh: [-1.35, 0, -0.35], rEl: [-1.5, 0, 0.3], lSh: [-1.35, 0, 0.35], lEl: [-1.5, 0, -0.3] };

// ============ 1: Ancient Rome had brothels where people (the hook: the empty stone bed, close, three angles) ============
function s1({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: false });
  const c = cam(30);
  return { scene, camera: c, update(t) {
    const m = moves.reframe(t, { target: [-0.71, 0.62, -0.1], every: 0.9, angles: [
      { dir: [0.5, 0.75, 0.5], dist: 1.9 }, { dir: [1, 0.12, 0.25], dist: 1.15, target: [-0.6, 0.55, 0.3] }, { dir: [0.35, 0.3, 1], dist: 2.3, target: [-0.4, 1.0, -0.4] }] });
    move(c, m); return { dof: m.dof };
  } };
}
// ============ 1b: had sex on beds made of stone (a Roman sits down hard on the bare stone: ouch) ============
function s1b({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: false });
  const r = roman(0, 'happy'); r.root.rotation.y = Math.PI / 2; scene.add(r.root);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const k = easeInOut(range(t, 0.1, 0.55)), bump = Math.max(0, 1 - Math.abs(t - 0.7) / 0.12);
    r.root.position.set(-0.2 - k * 0.42, 0.2 * k + bump * 0.04, 0.15);
    const ow = { ...SIT, spine: [-0.2, 0, 0], lSh: [0.6, 0, 0.5], lEl: [-1.4, 0, 0], rSh: [-0.3, 0, -2.4], rEl: [-0.5, 0, -1.6] };
    r.act(t, [[0, 'happy', S({})], [0.35, 'smug', S(SIT)], [0.68, 'shock', S(ow)], [1.25, 'annoyed', S(ow, { head: [0.1, 0, 0.2] })]], { seed: 1, lookAt: c });
    move(c, frameOn([r.root], { dir: [0.75, 0.22, 1], pad: 1.35 - t * 0.08, fov: 34 }));
    return {};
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
  const R = []; for (let i = 0; i < 5; i++) { const r = roman(i + 1, ['happy', 'neutral', 'smug', 'grin', 'neutral'][i]); scene.add(r.root); R.push(r); }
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
  const scene = stage(makeStage, 14); studioFloor(scene, 'teal');
  const P = plan(scene); P.group.rotation.y = Math.PI / 2;
  const c = cam(40);
  return { scene, camera: c, update(t) {
    move(c, moves.topDown(t, { target: [0, 0, 0], h: 21 - t * 1.4, spin: 0.08, fov: 40 }));
    return {};
  } };
}
// ============ 5: Each contained a raised bed built from stone and mortar. (the bed builds itself, stone by stone) ============
function s5({ makeStage }) {
  const scene = stage(makeStage, 6); studioFloor(scene, 'teal');
  const bed = stoneBed({ plaster: false }); scene.add(bed); const B = bed.userData.blocks, home = B.map(b => b.position.clone());
  const c = cam(32);
  return { scene, camera: c, update(t) {
    B.forEach((b, i) => { const at = 0.1 + i * 0.16, k = range(t, at, at + 0.28), e = easeOut(k);
      b.visible = t >= at; b.position.copy(home[i]); b.position.y += (1 - e) * 1.4; b.position.y += Math.sin(clamp(k * 1.4 - 0.4) * Math.PI) * 0.05 * (k < 1 ? 1 : 0);
      if (i === 12) { b.scale.set(Math.max(0.01, e), 1, 1); b.position.y = home[i].y; } });
    move(c, moves.orbit(t, { target: [0, 0.4, 0], r: 4.4, r2: 3.8, h: 2.0, h2: 1.6, a0: 0.55, a1: -0.35, T: 3.5 }));
    return {};
  } };
}
// ============ 6: Mattresses or blankets would have covered the hard surfaces (a mattress, then a blanket, drop on) ============
function s6({ makeStage }) {
  const scene = stage(makeStage, 6); studioFloor(scene, 'orange');
  const bed = stoneBed({ plaster: false }); scene.add(bed); const top = bed.userData.top;
  const ma = mattress(); scene.add(ma); const bl = blanket(); scene.add(bl);
  const c = cam(32);
  return { scene, camera: c, update(t) {
    const k1 = easeIn(range(t, 0.15, 0.5)), k2 = easeIn(range(t, 0.85, 1.15)), sq1 = Math.max(0, 1 - Math.abs(t - 0.55) / 0.15), sq2 = Math.max(0, 1 - Math.abs(t - 1.2) / 0.15);
    ma.position.set(0.1, top + (1 - k1) * 2, 0); ma.scale.set(1 + sq1 * 0.06, 1 - sq1 * 0.4, 1 + sq1 * 0.06);
    bl.position.set(0.45, top + 0.12 + (1 - k2) * 1.8, 0.05); bl.rotation.y = (1 - k2) * 1.2; bl.scale.set(1, 1 - sq2 * 0.4, 1);
    const m = moves.macro(t, { target: [0.1, 0.75, 0], dir: [0.5, 0.55, 1], dist: 3.8, push: 0.3, fov: 32 }); move(c, m);
    return { dof: m.dof, fx: { punch: sq1 * 0.4 } };
  } };
}
// ============ 6b: the hard surfaces (the same Roman sits on the blanket this time: much better) ============
function s6b({ makeStage }) {
  const scene = stage(makeStage, 6); const C = cell(scene, { blank: true });
  const ma = mattress({ L: 1.75, W: 0.8 }); ma.rotation.y = Math.PI / 2; ma.position.set(-0.71, 0.66, -0.1); scene.add(ma); C.blanket.position.y = 0.78;
  const r = roman(0, 'neutral'); r.root.rotation.y = Math.PI / 2; r.root.position.set(-0.58, 0.32, 0.1); scene.add(r.root);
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
  const r = roman(2, 'neutral'); r.root.position.set(0.6, 0, 0.15); r.root.rotation.y = Math.PI + 0.35; scene.add(r.root);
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
  const w = roman(1, 'neutral'); w.root.position.set(0.3, 0, 0.35); scene.add(w.root);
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
  const h = makeHand({ side: 'r', sleeve: 0xb0452e, scale: 0.6 }); h.pose('pinch'); const piv = new THREE.Group(); h.position.y = -0.14; piv.add(h); scene.add(piv);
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
  const a = roman(3, 'smug'), b = roman(4, 'neutral'); a.root.position.set(0.7, 0, 0.0); a.root.rotation.y = Math.PI / 2; b.root.position.set(0.05, 0, 0.75); b.root.rotation.y = 1.9; scene.add(a.root, b.root);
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
  const a = roman(5, 'happy'), b = roman(6, 'grin'); a.root.position.set(2.75, 0, 2.6); a.root.rotation.y = 0.9; b.root.position.set(3.6, 0, 3.6); b.root.rotation.y = -1.0; scene.add(a.root, b.root);
  const c = cam(40);
  return { scene, camera: c, update(t) {
    const rum = range(t, 1.1, 1.6);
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
  const R = []; for (let i = 0; i < 4; i++) { const r = roman(i + 2, 'scared'); scene.add(r.root); R.push(r); }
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
  const A = []; for (let i = 0; i < 3; i++) { const a = archaeologist(i, 'neutral'); a.root.position.set([-1.5, 1.4, 0.0][i], 7.25, [-9.6, -9.8, -8.4][i]); a.root.rotation.y = [0.5, -0.6, 0.1][i] + Math.PI; const s = spade(); s.position.y = -0.25; s.rotation.x = Math.PI / 2; a.j.rWr.add(s); scene.add(a.root); A.push(a); }
  const c = cam(38);
  return { scene, camera: c, update(t) {
    A.forEach((a, i) => a.act(t, [[0, ['neutral', 'worried', 'neutral'][i], u => digPose(u + i)], [1.0, ['confused', 'surprised', 'happy'][i], u => digPose(u + i)]], { seed: i, idle: false }));
    const a = 0.5 - t * 0.2; move(c, frameOn([...A.map(x => x.root), [0, 8.3, -16]], { dir: [Math.sin(a), 0.3, Math.cos(a)], pad: 0.85 - t * 0.05, fov: 38 }));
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
    const lvl = 7.25 - easeInOut(range(t, 0.05, 1.7)) * 7.3; ash.position.y = Math.max(-0.1, lvl);
    A.forEach((a, i) => { a.root.position.y = Math.max(0, lvl); a.act(t, [[0, 'surprised', S(POSES.shockHands)], [1.4, ['proud', 'grin'][i], i ? POSES.wave : S(POSES.hipsHands)]], { seed: i + 3, lookAt: c }); });
    const ly = Math.max(0, lvl); move(c, { pos: [2.6 - t * 0.3, 3.4 + ly * 0.6, 4.5 - t * 0.4], look: [0, 2.6 + ly * 0.75, -12], fov: 38 });
    return {};
  } };
}
// ============ 13: And today, visitors can still see (tourists in front of the Lupanar; a photo flash) ============
function s13({ makeStage }) {
  const scene = stage(makeStage, 40); street(scene);
  const T = []; for (let i = 0; i < 4; i++) { const p = tourist(i, ['happy', 'grin', 'surprised', 'happy'][i]); p.root.position.set([-1.7, 0.2, 1.8, -0.6][i], 0, [-8.4, -7.2, -8.8, -5.6][i]); p.root.rotation.y = Math.PI + [0.3, -0.1, -0.4, 0.15][i]; scene.add(p.root); T.push(p); }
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
  const p = tourist(2, 'surprised'); p.root.position.set(0.55, 0, 0.35); p.root.rotation.y = Math.PI + 0.5; scene.add(p.root);
  const c = cam(36), look = new THREE.Vector3(0.1, 1.9, -1.2);
  return { scene, camera: c, update(t) {
    p.act(t, [[0, 'surprised', S({ head: [-0.25, 0, 0] })], [0.9, 'grin', S(POSES.point, { rSh: [-2.0, 0, -0.1], head: [-0.25, 0, 0] })], [1.9, 'laugh', S(POSES.point, { rSh: [-2.0, 0, -0.1] })]], { seed: 11, lookAt: look });
    move(c, frameOn([p.root, C.bed, f2], { dir: [-0.15, 0.2, 1], pad: 1.0 + t * 0.07, fov: 36 }));
    return { grade: { vignette: 0.42 + range(t, 1.8, 2.6) * 0.2 } };
  } };
}

export const SHOTS = [
  { start: 0.00, end: 2.60, build: lit(s1, 'cell'), hook: true },
  { start: 2.60, end: 4.60, build: lit(s1b, 'cell'), impacts: [[0.7, 0.5]] },
  { start: 4.60, end: 7.24, build: lit(s2, 'pompeii') },
  { start: 7.24, end: 9.90, build: lit(s3, 'pompeii'), in: 'whip' },
  { start: 9.90, end: 12.68, build: lit(s3b, 'pompeii'), qaIgnore: ['person5'] },
  { start: 12.68, end: 14.84, build: lit(s4, 'teal'), in: 'zoom' },
  { start: 14.84, end: 18.36, build: lit(s5, 'teal') },
  { start: 18.36, end: 20.00, build: lit(s6, 'orange') },
  { start: 20.00, end: 21.64, build: lit(s6b, 'cell') },
  { start: 21.64, end: 24.04, build: lit(s7, 'cell'), in: 'glitch', qaIgnore: ['person1'] },
  { start: 24.04, end: 26.30, build: lit(s8, 'cell') },
  { start: 26.30, end: 27.88, build: lit(s8b, 'cell') },
  { start: 27.88, end: 29.84, build: lit(s9, 'cell') },
  { start: 29.84, end: 31.56, build: lit(s9b, 'cell') },
  { start: 31.56, end: 33.20, build: lit(s10, 'pompeii') },
  { start: 33.20, end: 34.92, build: lit(s10b, 'ash'), in: 'flash', impacts: [[0.15, 0.9]], shake: 1.5 },
  { start: 34.92, end: 37.32, build: lit(s11, 'ash') },
  { start: 37.32, end: 39.12, build: lit(s12, 'pompeii') },
  { start: 39.12, end: 41.48, build: lit(s12b, 'pompeii') },
  { start: 41.48, end: 44.20, build: lit(s13, 'gold'), qaIgnore: ['person1', 'person3', 'person4'] },
  { start: 44.20, end: DURATION + 1, build: lit(s13b, 'cell') },
];
