import * as THREE from 'three';
import { cam, place, shake, kf, range, easeOut, easeInOut, clamp, moves, move, frameOn } from './anim.js';
import { LOOKS, lit, stage, studioFloor } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor, ACTS } from './perform.js';
import { depthSun } from './soft.js';
import { makeHand } from './hands.js';
import { glowSprite } from './props.js';
import { WORDS } from './words.js';
import { V, std, bx, LEAN, HIP, SITE, hut, hutOutside, outside, blizzard, opTable, drape, trolley, tray, bowl, scalpel, forceps, syringe, handLamp, mirror, stethoscope, sweat, tableWood, mug, bunk, radioSet, handset, wallClock, calendar, roster, xrayBelly, clapper, skiPlane, antarctica, bigText, slabText } from './station.js';
THREE.Sprite.prototype.raycast = function () {};
const PI = Math.PI;
const CAST = await loadPeople('doc', 'docop', 'meteo', 'mech');

export const CAPTIONS = [
  [0.16, 'A doctor once'],
  [1.20, 'cut open his'],
  [2.16, 'OWN stomach'],
  [2.96, 'and performed'],
  [3.60, 'surgery on himself…'],
  [5.44, 'while fully awake'],
  [7.20, 'And somehow'],
  [8.24, 'he survived'],
  [9.52, 'In 1961'],
  [10.64, 'a 27-year-old Soviet'],
  [12.08, 'doctor named Leonid'],
  [13.12, 'Rogozov was stationed'],
  [14.32, 'in Antarctica'],
  [15.44, 'Suddenly'],
  [16.00, 'he developed severe'],
  [17.20, 'abdominal pain'],
  [18.48, 'He diagnosed himself'],
  [19.60, 'with appendicitis'],
  [20.96, 'But there was'],
  [21.44, 'one terrifying problem'],
  [23.20, 'He was the ONLY'],
  [24.16, 'doctor at the research'],
  [25.52, 'station'],
  [26.24, 'And evacuation was'],
  [27.76, 'impossible'],
  [29.12, 'So he made'],
  [29.92, 'an unbelievable decision'],
  [31.76, 'He would operate'],
  [32.80, 'on himself'],
  [33.84, 'Using local anesthesia'],
  [35.36, 'a mirror'],
  [36.00, 'and surgical instruments'],
  [37.36, 'he began cutting'],
  [38.24, 'into his own'],
  [39.04, 'abdomen'],
  [40.08, 'Two colleagues helped'],
  [41.12, 'by holding equipment'],
  [42.24, 'During the operation'],
  [43.20, 'he became dizzy'],
  [43.92, 'and had to stop'],
  [44.72, 'repeatedly'],
  [45.68, 'But after nearly'],
  [46.48, 'two hours…'],
  [47.52, 'He'],
  [47.68, 'successfully removed'],
  [48.72, 'his own appendix'],
  [49.92, 'And just two'],
  [50.40, 'weeks later'],
  [51.28, 'he returned to work'],
  [52.56, 'The craziest part?'],
  [53.76, 'This wasn\'t a movie'],
  [55.20, 'It actually happened', 56.58],
];
export const DURATION = 56.78;
export const FADES = [];

const hutStage = { sunDir: [1.6, 5, 3.4], sun: 1.25, sunColor: 0xffe4c0, hemi: 0.3, hemiSky: 0xc6d4e6, hemiGround: 0x5a4230, rim: 0.7, rimColor: 0xa8c8ff, env: 0.3, sky: { top: 0x2a1d14, mid: 0x2a1d14, horizon: 0x2a1d14, floorC: 0x2a1d14 } };
LOOKS.hut = { stage: hutStage, post: { grade: { tint: [1.03, 1.0, 0.95], sat: 1.06, contrast: 1.08, vignette: 0.36 }, ao: 0.9 } };
LOOKS.op = { stage: { ...hutStage, sun: 1.35, sunColor: 0xfff0d8, hemi: 0.26, sunDir: [1.1, 5, 2.6] }, post: { grade: { tint: [1.0, 1.0, 0.98], sat: 1.02, contrast: 1.12, vignette: 0.42 }, ao: 1.0 } };
LOOKS.dizzy = { stage: { ...LOOKS.op.stage }, post: { grade: { tint: [0.96, 1.02, 1.0], sat: 0.8, contrast: 1.12, vignette: 0.6 }, ao: 0.8 } };
LOOKS.snow = { stage: { sunDir: [-6, 7, 6], sun: 2.0, sunColor: 0xfff4e4, hemi: 0.8, hemiSky: 0xcfe2f6, hemiGround: 0xdfe8f0, rim: 0.8, env: 0.6, sky: { top: 0x5f86b0, mid: 0x9dbbd6, horizon: 0xdfeaf3, floorC: 0xeaf1f7 }, fog: [0xd3e2ee, 8, 46] }, post: { grade: { tint: [0.97, 1.0, 1.04], sat: 1.05, contrast: 1.1 }, ao: 0.7 } };
LOOKS.storm = { stage: { sunDir: [-5, 6, 5], sun: 1.1, sunColor: 0xc8d8ea, hemi: 0.8, hemiSky: 0xa8bccf, hemiGround: 0x9fb0c0, rim: 0.6, env: 0.45, sky: { top: 0x4a5a6c, mid: 0x7d90a2, horizon: 0xa9b8c6, floorC: 0xb8c6d2 }, fog: [0xa4b4c2, 5, 32] }, post: { grade: { tint: [0.93, 1.0, 1.07], sat: 0.95, contrast: 1.12, vignette: 0.42 }, ao: 0.7 } };
LOOKS.xray = { stage: { ...LOOKS.teal.stage, sun: 1.2, hemi: 0.5, rim: 1.6, sky: { top: 0x061a30, mid: 0x0a2c4c, horizon: 0x10406a, floorC: 0x0a2c4c }, fog: [0x0a2c4c, 12, 40] }, post: { grade: { sat: 1.1, contrast: 1.08, vignette: 0.4 }, ao: 0.4 } };

const W3 = () => new THREE.Vector3();
const hp = s => { s.root.updateMatrixWorld(true); const f = s.face.getWorldPosition(W3()); if (s.f0) f.lerp(s.root.localToWorld(s.f0.clone()), 0.5); return f.toArray(); };
const fp = s => { s.root.updateMatrixWorld(true); return s.face.getWorldPosition(W3()); };
const fill = (o, pos, i = 6, color = 0xffe6c8, far = 7) => { const l = new THREE.PointLight(color, i, far, 1.6); l.position.set(...pos); o.add(l); return l; };
const give = (p, seed, o = {}) => { p.A = actor(p, { seed, ...o }); p.root.updateMatrixWorld(true); p.f0 = p.root.worldToLocal(p.face.getWorldPosition(W3())); p.play = (t, beats, opt) => p.A.play(t, beats, opt); return p; };
const who = (scene, name, pos = [0, 0, 0], ry = 0, seed = 3, o = {}) => { const s = give(makePerson(CAST[name], { face: o.face || 'neutral' }), seed, { mirror: !!o.mirror }); s.root.position.set(...pos); s.root.rotation.y = ry; scene.add(s.root); return s; };
const orient = (h, F, N) => { F.normalize(); N.addScaledVector(F, -N.dot(F)).normalize(); h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(F.clone().cross(N), F, N)); };   // a big hand: fingers along F, palm towards N
const aim = (tool, from, to) => { tool.position.copy(from); tool.lookAt(to); };
// ---- the operation: he half-lies on the table, facing +z, working over the drape ----
const RQ = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), LEAN), rl = (x, y, z) => V(x, y, z).applyQuaternion(RQ).toArray();   // a world direction in his frame
const LEGS = { lHip: [-0.86, 0, 0.08], rHip: [-0.86, 0, -0.08], lKn: [0.16, 0, 0], rKn: [0.2, 0, 0] };
const base = (o = {}) => ({ fk: true, sitFK: true, drop: 0, spine: [0.16, 0, 0.02], chest: [0.1, 0, 0], neck: [0.24, 0, 0], head: [0.2, 0, 0.03], ...o });
const REACH = { l: [0.1, 0.1, -0.06], r: [-0.06, 0.12, -0.08] };
// hands at work over the place: o.v speed, o.a size of the strokes, o.up lifts the hands
const cut = (o = {}) => (u, k) => { const v = o.v ?? 1, a = o.a ?? 1, q = u * v, s = Math.sin(q * 4.2 + k.s), c = Math.cos(q * 2.9), z = (q * 0.55) % 1; return base({ spine: [0.2 + 0.02 * s, 0.03 * c, 0.03], chest: [0.14, 0.04 * s, 0], neck: [0.28, 0, 0], head: [0.24 + 0.04 * c, -0.08 + 0.03 * s, 0.06 + 0.03 * c, ],
  armL: { to: V(SITE.x + 0.11 + 0.008 * c * a, SITE.y + 0.085 + (o.up || 0) + 0.006 * s, SITE.z - 0.07), pole: rl(1, -0.4, -0.2), palm: rl(-0.5, -0.8, 0.1) },
  armR: { to: V(SITE.x - 0.05 + 0.03 * s * a, SITE.y + 0.11 + (o.up || 0) + 0.014 * Math.abs(c) * a, SITE.z - 0.09 + 0.06 * a * (z - 0.4)), pole: rl(-1, -0.3, -0.2), palm: rl(0.6, -0.75, 0.1) }, hands: { l: 'pinch', r: 'pinch' } }); };
const rest = (o = {}) => (u, k) => { const b = 0.06 * Math.sin(u * 5.2); return base({ spine: [-0.06, 0.02, 0], chest: [-0.05 - b, 0, 0], neck: [-0.12, 0, 0.04], head: [-0.3 + b * 0.6 + (o.h || 0), 0.22 * Math.sin(u * 1.3 + 0.5), 0.14], armL: { to: V(0.34, 1.0, 0.12), pole: rl(1, 0, -0.4) }, armR: { to: V(-0.34, 1.0, 0.1), pole: rl(-1, 0, -0.4) }, hands: 'relaxed', ...o.p }); };
function heroOp(scene, face = 'effort', seed = 1) {
  const H = give(makePerson(CAST.docop, { face }), seed), by = 0.95; H.root.rotation.x = -LEAN; H.root.position.set(HIP.x, HIP.y - by * Math.cos(LEAN), HIP.z + by * Math.sin(LEAN)); scene.add(H.root); H.root.updateMatrixWorld(true);
  H.f0 = null; delete H.root.userData.tag; H.j.chest.userData.tag = 'person'; H.sweat = sweat(H); H.tR = scalpel(); H.tL = forceps(); H.tR.scale.setScalar(1.15); H.tL.scale.setScalar(1.25); scene.add(H.tR, H.tL); H.tR.userData.tag = 'scalpel';
  H.op = (t, beats, o = {}) => { H.play(t, beats.map(b => ({ legs: LEGS, keepSide: true, ...b })), o); const g = H.grip('r'), h = H.grip('l'); aim(H.tR, g, V(SITE.x - 0.005, SITE.y - 0.03, SITE.z + 0.02)); aim(H.tL, h, V(SITE.x + 0.04, SITE.y - 0.03, SITE.z + 0.01)); H.tR.visible = !o.free; H.tL.visible = !o.free && !o.one; H.sweat(t, o.sweat ?? 1); return H; };
  return H;
}
function opRoom(makeStage, { crew = true, live = false, mir = [-0.34, 1.42, 1.0], wide = 0 } = {}) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 1.2, 0.1], size: 3.2 }); const room = hut(scene, { lampAt: [0.42, 2.06, 0.1] }); opTable(scene); const D = drape(); scene.add(D); const T = trolley(scene, [0.78, 0, 0.55]);
  fill(scene, [-0.5, 1.75, 1.5], 1.3, 0xfff0dc, 4); const H = heroOp(scene), M = mirror({ live, w: live ? 0.4 : 0.32, h: live ? 0.5 : 0.42 }); M.position.set(...mir); scene.add(M); M.lookAt(V(0, 1.5, -0.3));
  (scene.userData.ticks ||= []).push(t => room.lamp.userData.swing(t));
  const X = { scene, room, H, M, T, D };
  if (crew) { X.A = who(scene, 'meteo', [-0.47 - wide, 0, -0.4], 0.4, 5); X.B = who(scene, 'mech', [0.48 + wide, 0, -0.45], -0.35, 9); X.L = handLamp(); scene.add(X.L); X.light = new THREE.PointLight(0xfff0d0, 0.45, 2, 1.5); scene.add(X.light);
    X.lampAt = V(0.36, 1.62, 0.12); X.mirAt = V(...mir);
    X.hold = (p, side, obj, to) => { const g = p.grip(side); obj.position.copy(g); if (to) obj.lookAt(to); };
    X.crewHold = (o = {}) => { const l = X.B.grip('r'); X.L.position.copy(l).add(V(0, 0.12, 0)); X.L.lookAt(SITE); X.light.position.copy(X.L.position).add(V(-0.06, 0.02, 0.1)); if (!o.freeMirror) { const g = X.A.grip('l'); X.M.position.copy(g).add(V(-0.05, -0.1, 0.07)); X.M.lookAt(V(0, 1.5, -0.3)); } }; }
  return X;
}
const HOLDM = (o = {}) => (u, k) => ({ spine: [0.16, 0.16, 0.04], head: [0.16, 0.14 + 0.05 * Math.sin(u * 1.4), 0.07], armL: { to: V(-0.42, 1.28 + 0.01 * Math.sin(u * 2.3), 0.12), pole: [0.7, -0.8, -0.2] }, rSh: [0.1, 0, -0.18], rEl: [-0.7, 0, 0.4], hands: { l: 'grip', r: 'fist' }, pel: [0, -0.03, 0.04], ...o });
const HOLDL = (o = {}) => (u, k) => ({ spine: [0.12, -0.14, -0.04], head: [0.2, -0.12 + 0.04 * Math.sin(u * 1.7), -0.05], armR: { to: V(0.31, 1.4 + 0.012 * Math.sin(u * 2), 0.1), pole: [-0.7, -0.9, -0.2] }, lSh: [0.05, 0, 0.16], lEl: [-0.5, 0, 0], hands: { r: 'grip', l: 'relaxed' }, pel: [0.02, -0.02, 0.03], ...o });
const FACE = V(0, 1.52, -0.26);   // about where his face is on the table

// ============ 1a: A doctor once cut open his (THE HOOK: he works on himself, face and hands close) ============
const HOOK_BEATS = [{ at: 0, do: cut({ v: 1.6, a: 1.3 }), face: 'effort', look: SITE, e: 1.2 }, { at: 0.42, do: (u, k) => ({ ...cut({ v: 0.6, a: 0.5, up: 0.03 })(u, k), spine: [0.0, 0.06, 0.05], chest: [-0.04, 0, 0], neck: [0.0, 0, 0], head: [-0.16, 0.2, 0.2] }), face: 'wince*.7+shout*.4', look: V(0.6, 1.7, 1), e: 1.4 }, { at: 0.95, do: cut({ v: 1.2, a: 0.9, up: 0.015 }), face: 'determined*.7+effort*.5', look: SITE, e: 1 }, { at: 1.55, do: cut({ v: 2, a: 1.5 }), face: 'effort*.6+panic*.4', look: V(-0.3, 1.45, 1), e: 1.2 }];
function s1a({ makeStage }) {
  const X = opRoom(makeStage, { wide: 0.24 }), { scene, H, A, B } = X; const c = cam(36);
  return { scene, camera: c, update(t) {
    H.op(t, HOOK_BEATS, { mood: 'fear' }); A.play(t, [{ at: 0, do: HOLDM(), face: 'dread', look: SITE, e: 0.8 }], { mood: 'fear' }); B.play(t, [{ at: 0, do: HOLDL(), face: 'tense', look: SITE, e: 0.7 }], { mood: 'tense' }); X.crewHold();
    const f = H.grip('r'), m = moves.reframe(t, { target: [0, 1.35, -0.06], every: 0.9, fov: 36, push: 0.12, angles: [{ dir: [0.2, 0.3, 1], dist: 1.26, target: [0, 1.26, -0.06] }, { dir: [0.62, 0.36, 0.9], dist: 1.1, target: [0.02, 1.34, -0.08] }, { dir: [-0.3, 0.55, 0.85], dist: 1.08, target: [0, 1.34, -0.1] }] }); move(c, m, { shakeAmp: 0.004, t });
    return { dof: { ...m.dof, aperture: m.dof.aperture * 0.25 } };
  } };
}
// ============ 1b: OWN stomach and performed (over his shoulder: his own hands, and his own face in the mirror) ============
function s1b({ makeStage }) {
  const X = opRoom(makeStage, { live: true, crew: false, mir: [0.02, 1.4, 0.86] }), { scene, H, M } = X; const c = cam(44); const A = who(scene, 'meteo', [-0.78, 0, 0.95], 1.75, 5); fill(scene, [0.5, 1.8, 0.5], 2.4, 0xfff0dc, 3);
  return { scene, camera: c, update(t) {
    H.op(t, [{ at: 0, do: cut({ v: 1.4, a: 1.3 }), face: 'tense', look: V(0.02, 1.4, 0.86), e: 1 }, { at: 0.7, do: cut({ v: 1.8, a: 1.5 }), face: 'shock*.5+effort*.5', look: V(0.02, 1.42, 0.86), e: 1.2 }], { mood: 'fear' });
    A.play(t, [{ at: 0, do: (u, k) => ({ spine: [0.1, 0, 0], head: [0.05, -0.2, 0.1], armL: { to: V(-0.24, 1.36, 0.95), pole: [0.6, -0.9, 0] }, armR: { to: V(-0.3, 1.18, 0.92), pole: [-0.6, -0.9, 0] }, hands: 'grip' }), face: 'grief*.4+scared*.6', look: H.face, e: 0.7 }], { mood: 'fear' });
    M.lookAt(V(0.1, 1.5, -0.3)); move(c, moves.dolly(t, { from: [0.42, 1.78, -0.72], to: [0.34, 1.72, -0.5], look: [0.0, 1.28, 0.6], T: 1.5 }), { shakeAmp: 0.004, t });
    return {};
  } };
}
// ============ 1c: surgery on himself… (the whole impossible picture) ============
function s1c({ makeStage }) {
  const X = opRoom(makeStage), { scene, H, A, B } = X; const c = cam(38);
  return { scene, camera: c, update(t) {
    H.op(t, [{ at: 0, do: cut({ v: 1.3 }), face: 'determined', look: SITE, e: 1 }, { at: 0.75, do: cut({ v: 0.3, a: 0.3, up: 0.03 }), face: 'wince', look: 'down', e: 1.2 }, { at: 1.25, do: cut({ v: 1.7, a: 1.4 }), face: 'effort', look: SITE, e: 1.3 }], { mood: 'tense' });
    A.play(t, [{ at: 0, do: HOLDM(), face: 'disbelief', look: H.face, e: 0.9 }, { at: 0.8, do: HOLDM({ head: [-0.1, -0.5, 0.2] }), face: 'wince', look: V(-1.5, 1.4, 1), e: 1 }], { mood: 'fear' }); B.play(t, [{ at: 0, do: HOLDL(), face: 'worried', look: SITE, e: 0.8 }, { at: 1.0, do: HOLDL({ head: [0.1, -0.35, -0.1] }), face: 'shock*.6+worried*.4', look: H.face, e: 1 }], { mood: 'tense' }); X.crewHold();
    move(c, moves.dolly(t, { from: [0.18, 1.9, 3.6], to: [0.1, 1.8, 3.0], look: [0, 1.4, -0.2], T: 1.9 }));
    return {};
  } };
}
// ============ 1d: while fully awake. (the eyes snap open, a drop of sweat runs) ============
function s1d({ makeStage }) {
  const X = opRoom(makeStage, { crew: false }), { scene, H } = X; const c = cam(30); fill(scene, [0.3, 1.7, 0.6], 1.4, 0xfff0dc, 2);
  return { scene, camera: c, update(t) {
    H.op(t, [{ at: 0, do: rest({ h: 0.34 }), face: 'wince', look: 'down', e: 1 }, { at: 0.42, do: cut({ v: 0.4, a: 0.4 }), face: 'gasp*.35+dread*.7', look: V(0.05, 1.55, 1), e: 1.4 }, { at: 1.15, do: cut({ v: 1, a: 0.8 }), face: 'determined*.8+tense*.5', look: V(-0.02, 1.35, 0.5), e: 0.9 }], { mood: 'fear' });
    const f = fp(H).lerp(V(0, 1.5, -0.2), 0.45); move(c, moves.dolly(t, { from: [f.x + 0.14, f.y + 0.06, f.z + 1.0], to: [f.x + 0.08, f.y + 0.03, f.z + 0.76], look: [f.x, f.y - 0.05, f.z], T: 1.6 }), { shakeAmp: 0.003, t });
    return { dof: { focus: 0.7, aperture: 0.006, maxblur: 0.008 } };
  } };
}
// ============ 2: And somehow, he survived. ============
function s2({ makeStage }) {
  const X = opRoom(makeStage), { scene, H, A, B } = X; const c = cam(36);
  return { scene, camera: c, update(t) {
    H.op(t, [{ at: 0, do: rest(), face: 'sleepy', look: 'down', e: 0.6 }, { at: 1.15, do: rest({ h: 0.3, p: { spine: [0.1, 0, 0] } }), face: 'surprised', look: V(0.1, 1.6, 2), e: 1.3 }, { at: 1.5, do: (u, k) => base({ spine: [0.14, 0, 0], head: [0.1, 0.1, 0.12], armL: { to: V(0.34, 1.0, 0.12), pole: rl(1, 0, -0.4) }, armR: { to: V(-0.18, 1.4, 0.24), pole: rl(-1, -0.6, -0.2), palm: rl(1, 0, 0.3) }, hands: { r: 'thumbsUp', l: 'relaxed' } }), face: 'grin*.7+relief*.5', look: V(0.1, 1.6, 2), e: 1.1 }], { mood: 'tired', free: true });
    A.play(t, [{ at: 0, do: 'wring', face: 'grief*.6+worried*.5', look: H.face, e: 0.5 }, { at: 1.25, do: 'startle', face: 'surprised', look: H.face, e: 1 }, { at: 1.75, do: 'handsOnHead', face: 'glee', look: H.face, e: 1.1 }], { mood: 'sad' });
    B.play(t, [{ at: 0, do: (u, k) => ({ spine: [0.3, -0.2, 0], head: [0.2, -0.2, 0], armR: { to: V(0.16, 1.36, -0.3), pole: [-0.8, -0.5, 0] }, hands: { r: 'flat' } }), face: 'dread', look: H.face, e: 0.7 }, { at: 1.3, do: 'gasp', face: 'shock', look: H.face, e: 1 }], { mood: 'fear' });
    X.M.visible = false; X.M.position.y = -9; X.L.visible = false; X.light.position.set(0.5, 2, 0.5); const m = moves.dolly(t, { from: [-0.16, 1.78, 3.1], to: [-0.1, 1.7, 2.6], look: [0, 1.46, -0.2], T: 2.3 }); move(c, m);
    return {};
  } };
}
// ============ 3a: In 1961 ============
function s3a({ makeStage }) {
  const scene = stage(makeStage, 14); depthSun(scene, { at: [0, 1, 0], size: 9 }); outside(scene, { hutAt: [0.2, 0, -5.5], wind: [8, -1.4, 1], n: 520 }); const N = slabText('1961', { h: 1.15, color: 0xd8402c }); N.position.set(0.2, 2.9, -4.4); scene.add(N); const H = who(scene, 'doc', [0.1, 0, 0.6], -0.1, 1); H.root.scale.setScalar(0.96); fill(scene, [0.8, 2, 2], 3); const c = cam(44);
  return { scene, camera: c, update(t) {
    H.play(t, [{ at: 0, do: 'shield', face: 'wince', look: V(3, 2, 3), e: 0.8 }, { at: 0.7, do: 'wave', face: 'grin', look: V(0, 1.4, 6), e: 1.1, ...WAVE }], { mood: 'tense' });
    N.position.y = 2.2 + 0.85 * easeOut(range(t, 0, 0.35)); move(c, moves.dolly(t, { from: [-0.9, 1.0, 5.6], to: [-0.4, 1.2, 4.7], look: [0, 1.75, -0.5], T: 1.3 }));
    return {};
  } };
}
const WAVE = { do: (u, k) => ({ spine: [-0.02, 0, 0.06], head: [-0.06, 0.1, 0.1], rSh: [-0.3, 0, -2.2], rEl: [-0.7, 0, -0.5 * Math.sin(u * 11)], lSh: [0.05, 0, 0.2], lEl: [-0.4, 0, 0], hands: { r: 'open', l: 'relaxed' } }) };
// ============ 3b: a 27-year-old Soviet doctor named Leonid Rogozov was stationed ============
function plain(makeStage, o = {}, sun = { at: [0, 1.3, 0.3], size: 3.4 }) { const scene = stage(makeStage, 6); depthSun(scene, sun); const room = hut(scene, { lampAt: o.lampAt || [0.5, 2.14, -0.4], ...o }); fill(scene, o.fill || [-0.6, 1.9, 2.0], o.fi ?? 2.4, 0xfff0dc, 5); (scene.userData.ticks ||= []).push(t => room.lamp.userData.swing(t)); return { scene, room }; }
function docAt(scene, pos = [0, 0, 0], ry = 0, o = {}) { const H = who(scene, 'doc', pos, ry, 1, o); stethoscope(H); return H; }
function s3b({ makeStage }) {
  const { scene } = plain(makeStage); const H = docAt(scene, [0.12, 0, 0.1]); const txt = bigText('27', { h: 0.3, color: '#ffe14a' }); txt.position.set(-0.07, 1.9, 0.1); scene.add(txt); const c = cam(36);
  return { scene, camera: c, update(t) {
    H.play(t, [{ at: 0, do: (u, k) => ({ spine: [0.02, 0.3, 0], head: [0.1, 0.4, 0.05], armL: { to: V(0.16, 1.32, 0.4), pole: [0.8, -0.8, 0] }, armR: { to: V(0.02, 1.3, 0.42), pole: [-0.8, -0.8, 0] }, hands: 'pinch' }), face: 'determined*.5', look: V(1.2, 1.2, 1.4), e: 0.8 }, { at: 0.75, do: 'explain', face: 'smirk', look: V(0, 1.6, 3), e: 0.9 }, { at: 1.75, do: 'hipsProud', face: 'proud', look: V(-0.2, 1.65, 3), e: 0.9 }, { at: 2.55, do: (u, k) => ({ ...ACTS.relaxed(u, k), spine: [-0.04, 0.25, 0], head: [-0.1, 0.5, 0.08] }), face: 'dreamy', look: V(-0.95, 1.7, -2.4), e: 0.6 }], { mood: 'calm' });
    txt.scale.setScalar(0.01 + easeOut(range(t, 0.1, 0.35))); const f = hp(H); move(c, moves.dolly(t, { from: [f[0] - 0.5, f[1] - 0.02, f[2] + 2.05], to: [f[0] - 0.22, f[1] - 0.02, f[2] + 1.6], look: [f[0] - 0.1, f[1] - 0.06, f[2]], T: 3.1 }));
    return {};
  } };
}
// ============ 3c: in Antarctica. ============
function s3c({ makeStage }) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 0.5, 0], size: 3.4 }); const A = antarctica(); A.rotation.x = -PI / 2; scene.add(A); blizzard(scene, { n: 160, box: [-1.6, 0.1, -1.6, 1.6, 1.4, 1.6], wind: [1.4, -0.2, 0.7], size: 0.008 }); const mini = hutOutside(); mini.scale.setScalar(0.035); mini.position.set(0.14, 0.07, -0.56); scene.add(mini); const c = cam(40);
  return { scene, camera: c, update(t) {
    const k = easeOut(range(t, 0.15, 0.5)); A.pin.position.z = 0.06 + (1 - k) * 1.6; A.pin.scale.setScalar(1 + 0.25 * Math.exp(-Math.max(0, t - 0.5) * 6) * Math.cos((t - 0.5) * 24) * (t > 0.5)); move(c, moves.dolly(t, { from: [0.05, 3.9, 1.5], to: [0.12, 1.35, 0.75], look: [0, 0, 0.05], lookTo: [0.13, 0.08, -0.5], T: 1.6 }));
    return {};
  } };
}
// ============ 4a: Suddenly, he developed (a joke by the stove, then it hits: the mug drops) ============
function s4a({ makeStage }) {
  const { scene } = plain(makeStage); const H = docAt(scene, [-0.2, 0, 0.2], 0.35), B = who(scene, 'mech', [0.62, 0, 0.05], -0.75, 9); const m1 = mug(), m2 = mug(); scene.add(m1, m2); const c = cam(38); const T0 = 0.5, drops = []; for (let i = 0; i < 12; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.012 + (i % 3) * 0.004, 8, 6), std(0x6a3414, 0.1)); d.userData.noShadow = true; scene.add(d); drops.push(d); }
  return { scene, camera: c, update(t) {
    H.play(t, [{ at: 0, do: (u, k) => ({ spine: [-0.02, 0.1, 0], head: [-0.1, 0.1, 0.1], armR: { to: V(-0.26, 1.28, 0.58), pole: [-0.8, -0.7, -0.1] }, lSh: [-0.3, 0, 0.4], lEl: [-1.0, 0, 0.3], hands: { r: 'grip', l: 'open' } }), face: 'laugh', look: B.face, e: 1 }, { at: T0 - 0.06, do: (u, k) => ({ ...ACTS.startle(u, k), armR: { to: { on: 'belly', off: [-0.1, 0.13, 0.05] }, pole: [-0.9, -0.3, 0], palm: [0, 0, -1] }, spine: [0.22, 0, -0.1], lSh: [-0.6, 0, 0.8], hands: { l: 'claw', r: 'open' } }), face: 'wince', look: 'down', e: 1.4 }, { at: 1.1, do: (u, k) => ({ pel: [-0.04, -0.12, 0], spine: [0.45, 0.05, -0.12], head: [0.0, 0.1, 0.1], armL: { to: { on: 'belly', off: [-0.02, 0, 0.06] }, pole: [0.8, -0.2, 0], palm: [0, 0, -1] }, armR: { to: { on: 'belly', off: [-0.12, 0.10, 0.05] }, pole: [-0.9, -0.2, 0], palm: [0, 0, -1] }, hands: 'claw' }), face: 'panic*.5+wince*.5', look: V(-0.1, 0.9, 1.6), e: 1.1 }], { mood: 'tense' });
    B.play(t, [{ at: 0, do: (u, k) => ({ ...ACTS.laughBend(u, k), armR: { to: V(0.36, 1.22, 0.36), pole: [-0.8, -0.7, 0] }, armL: undefined, lSh: [0, 0, 0.3], hands: { r: 'grip' } }), face: 'laugh', look: H.face, e: 0.8 }, { at: 0.72, do: (u, k) => ({ spine: [0.14, 0, 0], head: [0.05, 0, -0.1], armR: { to: V(0.36, 1.2, 0.36), pole: [-0.8, -0.7, 0] }, lSh: [-0.9, 0, 0.4], lEl: [-0.5, 0, 0], footL: [0, 0, 0.14], hands: { r: 'grip', l: 'open' } }), face: 'confused', look: H.face, e: 1 }, { at: 1.2, do: (u, k) => ({ spine: [0.24, 0, 0], head: [0.1, 0, -0.1], armR: { to: V(0.36, 1.16, 0.36), pole: [-0.8, -0.7, 0] }, armL: { to: H.j.lSh, pole: [0.6, -0.8, 0] }, hands: { r: 'grip', l: 'open' } }), face: 'shock', look: H.face, e: 1 }], { mood: 'joy' });
    const g = H.grip('r'); m2.position.copy(B.grip('r')); if (t < T0) { m1.position.copy(g); m1.rotation.set(0, 0, 0); } else { const u = t - T0, y = Math.max(0.05, 1.27 - 4.6 * u * u); m1.position.set(-0.3 - u * 0.25, y, 0.62 + u * 0.35); m1.rotation.set(u * 7, 0, u * 9); } drops.forEach((d, i) => { const u = t - T0 - 0.03; d.visible = u > 0; const a = i * 2.4; d.position.set(-0.3 + Math.cos(a) * 0.3 * u * (1 + (i % 4) * 0.3), Math.max(0.01, 1.3 + (0.6 + (i % 3) * 0.4) * u - 4.9 * u * u), 0.64 + Math.sin(a) * 0.4 * u + 0.2 * u); });
    move(c, moves.dolly(t, { from: [-0.2, 1.62, 2.75], to: [-0.1, 1.5, 2.3], look: [0.14, 1.4, 0.2], T: 1.6 }), { shakeAmp: t > T0 && t < T0 + 0.35 ? 0.02 : 0.002, t });
    return {};
  } };
}
// ============ 4b: severe abdominal pain. ============
function s4b({ makeStage }) {
  const { scene } = plain(makeStage); const H = docAt(scene, [0, 0, 0.35], 0.1); const c = cam(36); const red = glowSprite(0xff2a12, 0.4); scene.add(red);
  return { scene, camera: c, update(t) {
    H.play(t, [{ at: 0, do: (u, k) => ({ pel: [-0.02, -0.14, 0], spine: [0.42, 0.06, -0.1], head: [-0.22, 0.1, 0.12], armL: { to: { on: 'belly', off: [-0.02, 0.13, 0.06] }, pole: [0.8, -0.2, 0], palm: [0, 0, -1] }, armR: { to: { on: 'belly', off: [-0.12, 0.10, 0.05] }, pole: [-0.9, -0.2, 0], palm: [0, 0, -1] }, hands: 'claw' }), face: 'wince', look: 'down', e: 1.3 }, { at: 0.45, do: (u, k) => ({ pel: [0.03, -0.18, 0.02], footR: [-0.1, 0, 0.1], spine: [0.55, -0.1, 0.08], head: [-0.4, 0, -0.12], armR: { to: { on: 'belly', off: [-0.12, 0.10, 0.05] }, pole: [-0.9, -0.2, 0], palm: [0, 0, -1] }, lSh: [-1.1, 0, 0.7], lEl: [-0.6, 0, 0], hands: { l: 'claw', r: 'fist' } }), face: 'shout*.6+wince*.5', look: V(0.1, 1.5, 3), e: 1.4 }, { at: 0.98, do: (u, k) => ({ pel: [0, -0.2, 0], spine: [0.6, 0.1 * Math.sin(u * 6), 0], head: [-0.15, 0.15 * Math.sin(u * 5), 0.1], armL: { to: { on: 'belly', off: [0.06, 0.13, 0.06] }, pole: [0.8, -0.2, 0], palm: [0, 0, -1] }, armR: { to: { on: 'belly', off: [-0.12, 0.10, 0.05] }, pole: [-0.9, -0.2, 0], palm: [0, 0, -1] }, hands: 'fist' }), face: 'effort', look: V(0, 0.8, 2), e: 1 }], { mood: 'fear' });
    const b = H.j.spine.localToWorld(V(-0.11, 0.1, 0.26)); red.position.copy(b); red.material.opacity = 0.35 + 0.3 * Math.sin(t * 13); red.scale.setScalar(0.34 + 0.06 * Math.sin(t * 13));
    const f = fp(H).lerp(V(0, 1.38, 0.75), 0.6); move(c, moves.dolly(t, { from: [f.x + 0.35, f.y + 0.02, f.z + 1.65], to: [f.x + 0.18, f.y + 0.0, f.z + 1.25], look: [f.x, f.y - 0.06, f.z - 0.1], T: 1.4 }), { shakeAmp: 0.012, t });
    return {};
  } };
}
// ============ 5a: He diagnosed himself (on his bunk: he presses, lets go, and knows) ============
function s5a({ makeStage }) {
  const { scene } = plain(makeStage, {}, { at: [0, 1, 0.2], size: 3 }); const bk = bunk(); bk.rotation.y = PI / 2; bk.position.set(0, 0, -0.1); scene.add(bk); const H = docAt(scene, [0, 0.14, 0.22], 0.15); const c = cam(38);
  const sit = (o) => (u, k) => ({ fk: true, sitFK: true, drop: -0.45, ...o(u, k) });
  return { scene, camera: c, update(t) {
    H.play(t, [{ at: 0, do: sit((u) => ({ spine: [0.16, 0, 0], head: [0.3, 0.05, 0.05], armR: { to: { on: 'belly', off: [-0.1, 0.05, 0.05 - 0.04 * Math.max(0, Math.sin(u * 9))] }, pole: [-0.9, -0.2, 0], palm: [0, 0, -1] }, armL: { to: 'kneeL', pole: [0.9, 0, -0.4] }, hands: { r: 'flat', l: 'relaxed' } })), face: 'confused', look: 'down', e: 0.9 }, { at: 0.42, do: sit((u) => ({ spine: [0.3, 0, 0.06], head: [-0.06, 0, -0.05], armR: { to: { on: 'belly', off: [-0.1, 0.05, 0.06] }, pole: [-0.9, -0.2, 0], palm: [0, 0, -1] }, armL: { to: { on: 'belly', off: [0.1, 0.06, 0.1] }, pole: [0.8, -0.3, 0] }, hands: 'claw' })), face: 'wince', look: 'down', e: 1.3 }, { at: 0.78, do: sit((u) => ({ spine: [0.1, 0, 0], head: [-0.08, 0.1, 0], armR: { to: { on: 'belly', off: [-0.1, 0.05, 0.05] }, pole: [-0.9, -0.2, 0], palm: [0, 0, -1] }, armL: { to: 'kneeL', pole: [0.9, 0, -0.4] }, hands: { r: 'flat', l: 'fist' } })), face: 'dread', look: V(0.1, 1.2, 3), e: 1 }], { mood: 'tense' });
    const f = hp(H); move(c, moves.dolly(t, { from: [0.55, 1.35, 2.35], to: [0.4, 1.28, 1.95], look: [0, 1.1, 0.2], T: 1.2 }));
    return {};
  } };
}
// ============ 5b: with appendicitis. (the x-ray: the appendix throbs) ============
function s5b({ makeStage }) {
  const scene = stage(makeStage, 8); const B = xrayBelly(); B.position.y = 1.25; scene.add(B); const c = cam(36);
  return { scene, camera: c, update(t) {
    B.rotation.y = -0.45 + t * 0.35; const p = 0.5 + 0.5 * Math.sin(t * 11); B.appendix.scale.setScalar(1 + 0.22 * p); B.am.emissiveIntensity = 1 + 2 * p; B.glow.material.opacity = 0.35 + 0.4 * p; B.ring.scale.setScalar(1.5 - 0.5 * easeOut(range(t, 0, 0.35)) + 0.04 * p);
    move(c, moves.dolly(t, { from: [0, 1.4, 3.6], to: [-0.12, 1.0, 1.75], look: [0, 1.3, 0], lookTo: [-0.1, 0.9, 0.05], T: 1.15 }));
    return {};
  } };
}
// ============ 6: But there was one terrifying problem. (he lifts his head; the two stare at him) ============
function s6({ makeStage }) {
  const { scene } = plain(makeStage, { fill: [0.6, 1.8, 2.2] }); const H = docAt(scene, [0, 0, 0.75], 0), A = who(scene, 'meteo', [-0.5, 0, -0.35], 0.35, 5), B = who(scene, 'mech', [0.52, 0, -0.45], -0.35, 9); const c = cam(36);
  return { scene, camera: c, update(t) {
    H.play(t, [{ at: 0, do: (u, k) => ({ spine: [0.22, 0, 0], head: [0.3, 0, 0.04], armR: { to: { on: 'belly', off: [-0.1, 0.09, 0.05] }, pole: [-0.9, -0.2, 0], palm: [0, 0, -1] }, lSh: [0.05, 0, 0.1], lEl: [-0.3, 0, 0], hands: { r: 'flat' } }), face: 'regret', look: 'down', e: 0.5 }, { at: 0.75, do: (u, k) => ({ spine: [0.08, 0, 0], head: [-0.04, 0, 0], armR: { to: { on: 'belly', off: [-0.1, 0.09, 0.05] }, pole: [-0.9, -0.2, 0], palm: [0, 0, -1] }, lEl: [-0.3, 0, 0] }), face: 'dread', look: V(0, 1.55, 4), e: 0.9 }, { at: 1.45, do: (u, k) => ({ spine: [-0.04, 0.2, 0], head: [-0.02, 0.5, 0.05], armR: { to: { on: 'belly', off: [-0.1, 0.09, 0.05] }, pole: [-0.9, -0.2, 0], palm: [0, 0, -1] }, lSh: [0.05, 0, 0.2], lEl: [-0.5, 0, 0] }), face: 'scared*.7', look: V(1.6, 1.6, 0.6), e: 1 }], { mood: 'fear' });
    A.play(t, [{ at: 0, do: 'rubNeck', face: 'worried', look: H.j.head, e: 0.7 }, { at: 1.0, do: 'think', face: 'confused', look: V(0.6, 1.6, 0.5), e: 0.7 }], { mood: 'tense' }); B.play(t, [{ at: 0, do: 'relaxed', face: 'tense', look: V(0, 1.6, 3), e: 0.6 }, { at: 1.1, do: 'deflate', face: 'regret', look: 'down', e: 0.7 }], { mood: 'sad' });
    const f = hp(H); move(c, moves.dollyZoom(t, { target: [f[0], f[1] - 0.08, f[2]], d0: 2.3, d1: 1.05, width: 0.95, T: 2.1 }));
    return {};
  } };
}
// ============ 7a: He was the ONLY doctor (they point at him; he looks behind him; it is him) ============
function s7a({ makeStage }) {
  const { scene } = plain(makeStage); const H = docAt(scene, [0, 0, 0.1], 0), A = who(scene, 'meteo', [-0.5, 0, 0.2], 0.8, 5, { mirror: true }), B = who(scene, 'mech', [0.5, 0, 0.15], -0.8, 9); const c = cam(40);
  return { scene, camera: c, update(t) {
    H.play(t, [{ at: 0, do: 'relaxed', face: 'surprised', look: A.face, e: 0.9 }, { at: 0.42, do: (u, k) => ({ spine: [0, -0.5, 0], chest: [0, -0.35, 0], head: [0, -0.7, 0], lSh: [-0.2, 0, 0.35], lEl: [-0.8, 0, 0], rSh: [0.2, 0, -0.3] }), face: 'confused', look: V(-2, 1.6, -0.6), e: 1.2 }, { at: 1.0, do: (u, k) => ({ spine: [-0.02, 0, 0], head: [0.08, 0, 0.1], armR: { to: { on: 'heart', off: [-0.02, 0.0, 0.05] }, pole: [-0.9, -0.5, 0], palm: [0, 0, -1] }, lSh: [-0.2, 0, 0.3], lEl: [-1.0, 0, 0.4], hands: { r: 'point', l: 'open' } }), face: 'panic*.6+disbelief*.5', look: V(0, 1.6, 4), e: 1.2 }], { mood: 'fear' });
    A.play(t, [{ at: 0, do: 'pointAt', opt: { to: V(-0.22, 1.36, 0.3) }, face: 'determined', look: H.face, e: 1.1 }, { at: 1.05, do: 'pointAt', opt: { to: V(-0.22, 1.3, 0.3) }, face: 'worried', look: H.face, e: 0.8 }], { mood: 'tense' }); B.play(t, [{ at: 0, do: 'stand', face: 'neutral', look: H.face, e: 0.8 }, { at: 0.22, do: (u, k) => ({ ...ACTS.pointAt(u, { ...k, opt: { to: V(0.24, 1.42, 0.3) } }), head: [0.04, 0.1, 0] }), face: 'disbelief', look: H.face, e: 1.2 }], { mood: 'calm' });
    move(c, moves.dolly(t, { from: [0.1, 1.66, 3.5], to: [0.02, 1.6, 3.15], look: [0, 1.4, 0.2], T: 1.7 }));
    return {};
  } };
}
// ============ 7b: at the research station. (the crew board: one red peg) ============
function s7b({ makeStage }) {
  const { scene } = plain(makeStage, { furniture: false, fill: [-0.6, 1.9, 0.6] }, { at: [0, 1.5, -2], size: 2 }); const Q = roster(); Q.position.set(0, 1.45, -2.3); scene.add(Q); Q.doc.userData.tag = 'peg'; const Hd = makeHand({ side: 'r', color: 0xe8b692, sleeve: 0xe2e6e6, scale: 1.5 }); scene.add(Hd.root || Hd); const h = Hd.root || Hd; const c = cam(40);
  return { scene, camera: c, update(t) {
    Hd.pose('point'); const k = easeOut(range(t, 0.1, 0.4)), tap = 0.03 * Math.abs(Math.sin(Math.max(0, t - 0.45) * 12)) * (t < 1.1); h.position.set(0.72 - 0.24 * k, 0.6 + 0.47 * k, -1.9 - tap * 2); orient(h, V(-0.15, 0.9, -0.42), V(-0.2, -0.3, -1)); Q.doc.scale.setScalar(1 + 0.16 * Math.max(0, Math.sin((t - 0.4) * 9)) * (t > 0.4)); Q.tags.forEach((p, i) => { if (p !== Q.doc) p.rotation.x = 0; });
    move(c, moves.dolly(t, { from: [0.1, 1.5, 1.6], to: [0.1, 1.45, 0.75], look: [0.0, 1.35, -2.3], lookTo: [0.05, 1.3, -2.3], T: 1.4 }));
    return {};
  } };
}
// ============ 8a: And evacuation was (the plane is buried, the blizzard roars) ============
function s8a({ makeStage }) {
  const scene = stage(makeStage, 16); depthSun(scene, { at: [0, 1, -2], size: 10 }); outside(scene, { hutAt: null, wind: [24, -2.6, 3], n: 700 }); const P = skiPlane(); P.rotation.y = 0.95; P.position.set(0.6, -0.1, -2.8); P.rotation.z = 0.05; scene.add(P); const B = who(scene, 'mech', [-0.25, 0, 0.3], 2.4, 9); fill(scene, [0, 2, 2.5], 3, 0xdfeaff, 6); const c = cam(44);
  return { scene, camera: c, update(t) {
    B.play(t, [{ at: 0, do: 'shield', face: 'wince', look: V(3, 2, -2), e: 1.2, opt: { hit: 0.3 } }, { at: 0.75, do: (u, k) => ({ spine: [0.2, -0.2, 0.1], head: [0.1, -0.2, 0], pel: [0.04, -0.08, 0], footR: [-0.1, 0, -0.18], lSh: [-1.5, 0, 0.9], lEl: [-0.5, 0, 0], rSh: [-1.2, 0, -0.9], rEl: [-0.7, 0, 0], hands: 'open' }), face: 'shout', look: V(0.5, 1.5, -3), e: 1.2 }], { mood: 'fear' }); B.root.rotation.y = 2.4 - 1.9 * easeInOut(range(t, 0.6, 1.1));
    P.prop.rotation.x = t * 0.7; move(c, moves.dolly(t, { from: [-1.5, 1.3, 5.2], to: [-0.9, 1.5, 4.2], look: [0.1, 1.35, -1.6], T: 1.5 }), { shakeAmp: 0.02, t });
    return {};
  } };
}
// ============ 8b: impossible. (the radio: no one can come) ============
function s8b({ makeStage }) {
  const { scene } = plain(makeStage, {}, { at: [0, 1.2, 0.2], size: 3 }); const tb = tableWood({ w: 1.2, d: 0.6 }); tb.position.set(-0.26, 0.4, -0.75); scene.add(tb); const rd = radioSet(); rd.position.set(-0.26, 1.16, -0.75); rd.scale.setScalar(0.8); scene.add(rd); const A = who(scene, 'meteo', [0.2, 0, -0.05], 0.0, 5), H = docAt(scene, [-0.5, 0, 0.1], 0.5); const hs = handset(); scene.add(hs); const c = cam(40);
  return { scene, camera: c, update(t) {
    const ear = { on: 'templeL', off: [0.05, -0.04, 0.04] };
    A.play(t, [{ at: 0, do: (u, k) => ({ spine: [0.1, 0, 0], head: [0.1, 0.1, 0.12], armL: { to: ear, pole: [0.9, -0.6, 0] }, rSh: [-0.5, 0, -0.1], rEl: [-0.9, 0, 0], hands: { l: 'grip', r: 'open' } }), face: 'tense', look: V(0.6, 1.0, 0.7), e: 0.8 }, { at: 0.5, do: (u, k) => ({ spine: [0.14, -0.2, 0], head: [0.05, -0.25 + 0.3 * Math.sin(u * 8) * Math.exp(-u * 1.1), -0.06], armL: { to: { on: 'heart', off: [0.14, -0.06, 0.16] }, pole: [0.9, -0.6, 0] }, rSh: [0.02, 0, -0.1], rEl: [-0.3, 0, 0], hands: { l: 'grip' } }), face: 'sad', look: H.face, e: 0.9 }], { mood: 'sad' });
    H.play(t, [{ at: 0, do: (u, k) => ({ spine: [0.18, 0.1, 0], head: [-0.02, 0.2, 0.06], armR: { to: { on: 'belly', off: [-0.1, 0.09, 0.05] }, pole: [-0.9, -0.2, 0], palm: [0, 0, -1] }, lSh: [-0.6, 0, 0.1], lEl: [-0.9, 0, 0], hands: { r: 'claw', l: 'open' } }), face: 'worried', look: A.face, e: 0.8 }, { at: 0.8, do: (u, k) => ({ ...ACTS.deflate(u, k), armR: { to: { on: 'belly', off: [-0.1, 0.09, 0.05] }, pole: [-0.9, -0.2, 0], palm: [0, 0, -1] } }), face: 'grief*.6+regret*.4', look: 'down', e: 0.9 }], { mood: 'sad' });
    hs.position.copy(A.grip('l')); hs.rotation.set(0, 0.6, 0.15); rd.needles.forEach((n, i) => { n.rotation.z = 0.8 * Math.sin(t * (5 + i * 2) + i) * Math.exp(-Math.max(0, t - 0.4) * 2); }); move(c, moves.dolly(t, { from: [-0.08, 1.64, 3.0], to: [-0.12, 1.58, 2.6], look: [-0.12, 1.4, 0.1], T: 1.4 }));
    return {};
  } };
}
// ============ 9: So he made an unbelievable decision. (alone with the mirror: fear, then resolve) ============
function s9({ makeStage }) {
  const { scene } = plain(makeStage, { fill: [0.75, 1.9, 0.75], lampAt: [-0.5, 2.1, 0.7] }, { at: [0, 1.4, 0.4], size: 2.6 }); const H = docAt(scene, [0, 0, 0.1], 0); const M = mirror({ w: 0.46, h: 0.58, live: true }); M.position.set(-0.17, 1.58, 0.98); M.rotation.y = PI; scene.add(M); const bk = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.6, 0.08), std(0x7a5232, 0.85)); bk.position.set(0.1, 1.3, 1.06); scene.add(bk); const sh = tableWood({ w: 1.0, d: 0.3, h: 1.08 }); sh.position.set(0.1, 0, 0.86); scene.add(sh); const sc = scalpel(); scene.add(sc); const c = cam(40);
  return { scene, camera: c, update(t) {
    H.play(t, [{ at: 0, do: (u, k) => ({ spine: [0.2, 0, 0], head: [0.3, 0, 0.05], armL: { to: V(0.26, 1.12, 0.78), pole: [0.8, -0.5, -0.4] }, armR: { to: V(-0.22, 1.12, 0.78), pole: [-0.8, -0.5, -0.4] }, hands: 'flat' }), face: 'regret*.6+scared*.4', look: V(0.0, 1.0, 1), e: 0.6 }, { at: 0.7, do: (u, k) => ({ spine: [0.1, 0, 0], head: [-0.02, 0, 0.02], armL: { to: V(0.26, 1.12, 0.78), pole: [0.8, -0.5, -0.4] }, armR: { to: V(-0.22, 1.12, 0.78), pole: [-0.8, -0.5, -0.4] }, hands: 'flat' }), face: 'dread', look: V(0.06, 1.62, 1.9), e: 0.9 }, { at: 1.5, do: (u, k) => ({ spine: [0.02, 0, 0], head: [-0.02, 0, -0.04], armL: { to: V(0.26, 1.12, 0.78), pole: [0.8, -0.5, -0.4] }, armR: { to: V(-0.1, 1.42, 0.58), pole: [-0.9, -0.5, -0.2], palm: [0.3, 0, -1] }, hands: { l: 'fist', r: 'pinch' } }), face: 'determined', look: V(0.06, 1.62, 1.9), e: 1 }], { mood: 'tense' });
    const g = H.grip('r'); sc.position.copy(t > 1.45 ? g : V(-0.16, 1.1, 0.84)); if (t > 1.45) sc.rotation.set(-1.2, 0.4, 0); else sc.rotation.set(0, 1.2, 0); sc.scale.setScalar(1.3);
    move(c, moves.dolly(t, { from: [-0.5, 1.76, -0.8], to: [-0.46, 1.72, -0.5], look: [-0.06, 1.5, 0.98], T: 2.6 }));
    return {};
  } };
}
// ============ 10: He would operate on himself. (he tells them; they cannot believe it) ============
function s10({ makeStage }) {
  const { scene } = plain(makeStage); const H = docAt(scene, [0, 0, 0.75], 0), A = who(scene, 'meteo', [-0.4, 0, 0.0], 0.3, 5), B = who(scene, 'mech', [0.42, 0, -0.05], -0.3, 9); const c = cam(40);
  return { scene, camera: c, update(t) {
    H.play(t, [{ at: 0, do: (u, k) => ({ spine: [-0.02, 0, 0], head: [0.02, 0.2, 0.05], armR: { to: { on: 'belly', off: [0.14, 0.14, 0.14] }, pole: [-0.8, -0.5, 0] }, armL: { to: { on: 'belly', off: [0.2, 0.12, 0.16] }, pole: [0.8, -0.6, 0] }, hands: 'grip' }), face: 'tense*.8+determined*.5', look: 'down', e: 0.9 }, { at: 0.55, do: (u, k) => ({ spine: [-0.06, 0, 0], head: [-0.02, -0.05, 0], armR: { to: { on: 'heart', off: [0, -0.02, 0.04] }, pole: [-0.9, -0.5, 0], palm: [0, 0, -1] }, lSh: [0.06, 0, 0.16], lEl: [-0.5, 0, 0], hands: { r: 'fist', l: 'fist' } }), face: 'determined', look: V(0.05, 1.6, 4), e: 1.1 }, { at: 1.4, do: 'hipsProud', face: 'smirk*.6+determined*.6', look: V(-0.1, 1.6, 4), e: 1 }], { mood: 'tense' });
    A.play(t, [{ at: 0, do: 'relaxed', face: 'worried', look: H.j.head, e: 0.7 }, { at: 0.8, do: 'coverMouth', face: 'shock', look: H.j.head, e: 1.2 }], { mood: 'fear' }); B.play(t, [{ at: 0, do: 'rubNeck', face: 'confused', look: H.j.head, e: 0.7 }, { at: 0.95, do: 'handsOnHead', face: 'panic*.7', look: V(0, 1.6, 3), e: 1.3 }], { mood: 'fear' });
    move(c, moves.dolly(t, { from: [0.2, 1.7, 3.5], to: [0.08, 1.64, 3.1], look: [0, 1.42, 0.4], T: 2.1 }));
    return {};
  } };
}
// ============ 11a: Using local anesthesia (the syringe, a flick, a bead at the tip) ============
function s11a({ makeStage }) {
  const X = opRoom(makeStage, { crew: false }), { scene, H } = X; X.M.visible = false; X.M.position.y = -9; const S = syringe(); S.scale.setScalar(1.0); scene.add(S); const c = cam(34), dr = []; for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 6), std(0xe8f6fa, 0.05)); scene.add(d); dr.push(d); }
  return { scene, camera: c, update(t) {
    H.op(t, [{ at: 0, do: (u, k) => base({ spine: [0.1, 0, 0], head: [0.06, -0.05, 0.05], armR: { to: V(-0.17, 1.36, 0.2), pole: rl(-1, -0.6, -0.1), palm: rl(0.7, 0, 0.6) }, armL: { to: V(0.0, 1.42, 0.2), pole: rl(1, -0.5, 0), palm: rl(-1, 0, 0) }, hands: { r: 'grip', l: 'point' } }), face: 'tense', look: V(-0.08, 1.5, 0.2), e: 0.9 }, { at: 0.55, do: (u, k) => base({ spine: [0.1, 0, 0], head: [0.06, -0.12, 0.1], armR: { to: V(-0.17, 1.37, 0.2), pole: rl(-1, -0.6, -0.1), palm: rl(0.7, 0, 0.6) }, armL: { to: V(0.3, 1.1, 0.1), pole: rl(1, -0.5, 0) }, hands: { r: 'grip', l: 'relaxed' } }), face: 'determined', look: V(-0.08, 1.5, 0.2), e: 1 }, { at: 1.0, do: (u, k) => base({ spine: [0.18, 0, 0], head: [0.2, -0.1, 0.05], armR: { to: V(-0.08, 1.24, 0.14), pole: rl(-1, -0.5, -0.1), palm: rl(0.6, -0.6, 0.3) }, armL: { to: V(0.14, 1.16, 0.12), pole: rl(1, -0.5, 0) }, hands: { r: 'grip', l: 'flat' } }), face: 'wince', look: SITE, e: 1.1 }], { mood: 'tense', free: true, sweat: 0.4 });
    const g = H.grip('r'), dn = easeInOut(range(t, 0.98, 1.2)); S.position.copy(g).add(V(0.01, 0.05 * (1 - dn) - 0.01 * dn, 0.02)); S.lookAt(S.position.clone().add(V(0.12, 1 - 1.9 * dn, 0.12 + 0.5 * dn))); S.plunger.position.z = 0.03 * easeOut(range(t, 0.6, 0.9)) + 0.02 * dn;
    const tip = S.localToWorld(V(0, 0, 0.1)); dr.forEach((d, i) => { const u = t - 0.62 - i * 0.03; d.visible = u > 0 && u < 0.6 && dn < 0.2; d.position.copy(tip).add(V(0.12 * u + 0.03 * i * u, 0.75 * u - 3 * u * u, 0.12 * u)); });
    move(c, moves.dolly(t, { from: [-0.2, 1.52, 1.2], to: [-0.14, 1.48, 0.95], look: [-0.02, 1.42, -0.05], T: 1.5 }));
    return { dof: { focus: 1.0, aperture: 0.003, maxblur: 0.006 } };
  } };
}
// ============ 11b: a mirror (it swings in: his own face) ============
function s11b({ makeStage }) {
  const X = opRoom(makeStage, { crew: false, live: true, mir: [0.0, 1.46, 0.7] }), { scene, H, M } = X; const c = cam(38); const A = who(scene, 'meteo', [-0.72, 0, 0.8], 1.7, 5);
  return { scene, camera: c, update(t) {
    H.op(t, [{ at: 0, do: rest({ h: 0.3 }), face: 'neutral', look: M, e: 0.8 }, { at: 0.3, do: rest({ h: 0.34 }), face: 'surprised*.6+tense*.4', look: M, e: 1.1 }], { mood: 'tense', free: true, sweat: 0.5 });
    const k = easeOut(range(t, 0, 0.28)); M.position.set(-0.5 * (1 - k), 1.46, 0.7); M.lookAt(V(0.1, 1.6, -0.34)); A.play(t, [{ at: 0, do: (u, k) => ({ spine: [0.12, 0, 0], head: [0.05, -0.1, 0], armL: { to: V(-0.22, 1.42, 0.74), pole: [0.6, -0.9, 0] }, armR: { to: V(-0.24, 1.26, 0.74), pole: [-0.6, -0.9, 0] }, hands: 'grip' }), face: 'determined*.4+worried*.5', look: H.face, e: 0.9 }], { mood: 'tense' });
    move(c, moves.dolly(t, { from: [0.34, 1.78, -0.66], to: [0.28, 1.74, -0.46], look: [0.0, 1.46, 0.7], T: 0.8 }));
    return {};
  } };
}
// ============ 11c: and surgical instruments, (his hand takes the scalpel) ============
function s11c({ makeStage }) {
  const { scene } = plain(makeStage, { fill: [-0.4, 1.8, 0.9] }, { at: [0, 0.95, 0], size: 1 }); const T = trolley(scene, [0, 0, 0]); const it = T.tray.items[0]; T.tray.userData.tag = 'tray'; const Hd = makeHand({ side: 'r', color: 0xe8b692, sleeve: 0xe2e6e4, scale: 1.0 }), h = Hd.root || Hd; scene.add(h); const c = cam(34); const p0 = it.position.clone();
  return { scene, camera: c, update(t) {
    const k = easeInOut(range(t, 0.05, 0.45)), up = easeInOut(range(t, 0.62, 1.2)); Hd.pose('open', 'pinch', range(t, 0.4, 0.58)); orient(h, V(0.05, -0.62 + 0.25 * up, -0.78), V(0.25, -0.8, 0.5)); h.position.set(-0.19, 1.055 + 0.2 * (1 - k) + 0.16 * up, 0.17 + 0.2 * (1 - k)); h.updateMatrixWorld(true); const f = Hd.tip('index').lerp(Hd.tip('thumb'), 0.35); if (t > 0.6) { T.tray.worldToLocal(f); it.position.copy(f); it.rotation.set(-0.5 * up, PI - 1.3 * up, 0); } else { it.position.copy(p0); it.rotation.set(0, PI, 0); }
    move(c, moves.dolly(t, { from: [0.3, 1.5, 0.75], to: [0.12, 1.4, 0.7], look: [-0.16, 0.96, 0.03], lookTo: [-0.2, 1.04, 0.06], T: 1.2 }));
    return { dof: { focus: 0.75, aperture: 0.006, maxblur: 0.008 } };
  } };
}
// ============ 11d: he began cutting into his own abdomen. ============
function s11d({ makeStage }) {
  const X = opRoom(makeStage, { wide: 0.24 }), { scene, H, A, B } = X; const c = cam(36);
  return { scene, camera: c, update(t) {
    H.op(t, [{ at: 0, do: cut({ v: 0.25, a: 0.2, up: 0.1 }), face: 'scared*.6+tense*.5', look: V(-0.05, 1.25, 0.2), e: 0.8 }, { at: 0.55, do: cut({ v: 0.3, a: 0.2, up: 0.05 }), face: 'determined', look: SITE, e: 0.9 }, { at: 1.1, do: cut({ v: 0.8, a: 1.0 }), face: 'wince', look: SITE, e: 1.3 }, { at: 1.75, do: cut({ v: 1.1, a: 1.2 }), face: 'grief*.4+effort*.7', look: SITE, e: 1 }, { at: 2.25, do: cut({ v: 0.5, a: 0.4, up: 0.02 }), face: 'shout*.35+wince*.6', look: V(0, 1.9, 0.6), e: 1.2 }], { mood: 'fear' });
    A.play(t, [{ at: 0, do: HOLDM(), face: 'scared', look: SITE, e: 0.8 }], { mood: 'fear' }); B.play(t, [{ at: 0, do: HOLDL(), face: 'disbelief', look: H.face, e: 0.7 }], { mood: 'tense' }); X.crewHold();
    move(c, moves.dolly(t, { from: [-0.42, 1.72, 1.05], to: [-0.16, 1.58, 0.8], look: [-0.01, 1.36, -0.1], T: 2.7 }), { shakeAmp: 0.003, t });
    return {};
  } };
}
// ============ 12: Two colleagues helped by holding equipment. ============
function s12({ makeStage }) {
  const X = opRoom(makeStage), { scene, H, A, B } = X; const c = cam(40);
  return { scene, camera: c, update(t) {
    H.op(t, [{ at: 0, do: cut({ v: 1.2 }), face: 'determined*.8', look: SITE, e: 0.9 }], { mood: 'tense' });
    A.play(t, [{ at: 0, do: HOLDM(), face: 'determined*.6+tense*.5', look: SITE, e: 0.8 }, { at: 0.75, do: HOLDM({ head: [-0.12, -0.75, 0.18], spine: [0.0, -0.1, 0.1] }), face: 'wince', look: V(-2, 1.6, 1), e: 1.2 }, { at: 1.5, do: HOLDM({ head: [0.06, 0.0, 0.1], rSh: [-1.2, 0, -0.1], rEl: [-1.9, 0, 0], hands: { l: 'grip', r: 'fist' } }), face: 'grief*.5+scared*.5', look: V(-0.2, 1.4, 0.5), e: 0.8 }], { mood: 'fear' });
    B.play(t, [{ at: 0, do: HOLDL(), face: 'tense', look: H.face, e: 0.7 }, { at: 0.95, do: (u, k) => ({ ...HOLDL()(u, k), pel: [0.05 * Math.sin(u * 4), -0.04, -0.03], spine: [0.02, -0.1, 0.1 * Math.sin(u * 4)], head: [-0.1, 0.1 * Math.sin(u * 3), 0.16 * Math.sin(u * 4 + 1)] }), face: 'sleepy*.7+dread*.6', look: V(0, 2.2, 1.6), e: 0.9 }, { at: 1.65, do: HOLDL({ head: [0.12, -0.1, 0.02] }), face: 'effort*.4+determined*.6', look: SITE, e: 1.2 }], { mood: 'tired' }); X.crewHold(); X.M.position.x += 0.04; X.M.lookAt(V(0.1, 1.9, 1.2));
    move(c, moves.orbit ? moves.dolly(t, { from: [-0.35, 1.84, 2.95], to: [0.3, 1.78, 2.75], look: [0, 1.5, -0.2], T: 2.2 }) : null);
    return {};
  } };
}
// ============ 13a: During the operation, he became dizzy (his own eyes: the two faces and the lamp swim) ============
function s13a({ makeStage }) {
  const { scene, room } = plain(makeStage, { lampAt: [0.1, 2.1, 0.75], fill: [0, 1.5, -0.2], fi: 3.4 }, { at: [0, 1.5, 0.6], size: 2.6 }); const A = who(scene, 'meteo', [-0.25, 0, 0.88], PI - 0.2, 5), B = who(scene, 'mech', [0.25, 0, 1.0], PI + 0.35, 9); opTable(scene); scene.add(drape()); const c = cam(52), eye = V(0, 1.5, -0.35);
  return { scene, camera: c, update(t) {
    A.play(t, [{ at: 0, do: (u, k) => ({ spine: [0.34, 0, 0.05], head: [0.1, 0, 0.1], lSh: [-0.5, 0, 0.2], rSh: [-0.5, 0, -0.2], lEl: [-0.8, 0, 0], rEl: [-0.8, 0, 0], hands: 'open' }), face: 'worried', look: eye, e: 0.8 }, { at: 0.8, do: (u, k) => ({ spine: [0.42, 0, 0.05], head: [0.1, 0.1 * Math.sin(u * 6), -0.1], lSh: [-1.0, 0, 0.3], lEl: [-0.7, 0, 0.4 * Math.sin(u * 10)], rSh: [-0.4, 0, -0.2], rEl: [-0.8, 0, 0], hands: 'open' }), face: 'shout', look: eye, e: 1.1 }], { mood: 'fear' });
    B.play(t, [{ at: 0, do: (u, k) => ({ spine: [0.3, 0, -0.05], head: [0.15, 0, -0.1], lSh: [-0.2, 0, 0.2], rSh: [-0.8, 0, -0.2], rEl: [-0.5, 0, 0], hands: 'relaxed' }), face: 'confused', look: eye, e: 0.8 }, { at: 1.0, do: (u, k) => ({ spine: [0.38, 0, -0.05], head: [0.05, 0, 0.12], lSh: [-1.1, 0, 0.1], rSh: [-1.1, 0, -0.1], lEl: [-0.3, 0, 0], rEl: [-0.3, 0, 0], hands: 'open' }), face: 'panic*.8', look: eye, e: 1.1 }], { mood: 'fear' });
    room.lamp.rotation.z = 0.25 * Math.sin(t * 3); const w = range(t, 0.1, 1.3); move(c, { pos: [0.1 * Math.sin(t * 2.2) * w, 1.46 + 0.04 * Math.sin(t * 3), -0.5], look: [0.16 * Math.sin(t * 2.8) * w, 1.52 + 0.08 * Math.sin(t * 2.1), 0.8], fov: 52 + 4 * Math.sin(t * 3) * w }, { roll: 0.3 * Math.sin(t * 2.4) * w });
    return { dof: { focus: 1.2 - 0.75 * Math.abs(Math.sin(t * 2.6)) * w, aperture: 0.012, maxblur: 0.016 }, fx: { aber: 0.005 + 0.016 * w * Math.abs(Math.sin(t * 3)) } };
  } };
}
// ============ 13b: and had to stop repeatedly. (he falls back, is mopped, comes back, falls back again) ============
function s13b({ makeStage }) {
  const X = opRoom(makeStage), { scene, H, A, B } = X; const cl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 2), std(0xf2f2ea, 1)); cl.scale.set(1.2, 0.5, 0.9); scene.add(cl); const c = cam(36);
  return { scene, camera: c, update(t) {
    H.op(t, [{ at: 0, do: cut({ v: 0.5, a: 0.4 }), face: 'sleepy', look: SITE, e: 0.7 }, { at: 0.22, do: rest(), face: 'sleepy*.6+grief*.4', look: 'down', e: 0.9 }, { at: 0.95, do: cut({ v: 0.7, a: 0.5 }), face: 'effort*.6+determined*.4', look: SITE, e: 1.1 }, { at: 1.35, do: rest({ h: 0.06 }), face: 'grief*.5+relief*.4', look: 'away', e: 0.9 }], { mood: 'tired', one: true }); H.tR.visible = t < 0.3 || (t > 1.02 && t < 1.42);
    A.play(t, [{ at: 0, do: HOLDM(), face: 'dread', look: H.face, e: 0.8 }, { at: 0.45, do: HOLDM({ head: [0.2, 0.2, 0] }), face: 'worried', look: H.face, e: 1 }], { mood: 'fear' });
    const fc = fp(H).add(V(0.05 + 0.025 * Math.sin(t * 7), 0.085, 0.0)); B.play(t, [{ at: 0, do: 'stand', face: 'worried', look: H.face, e: 0.8 }, { at: 0.35, do: (u, k) => ({ spine: [0.32, -0.2, 0], head: [0.2, -0.2, 0], armR: { to: fc, pole: [-0.3, 1, -0.1], palm: [0, -1, 0.2] }, lSh: [-0.2, 0, 0.2], hands: { r: 'grip' } }), face: 'regret*.5+determined*.4', look: H.face, e: 0.9 }, { at: 1.0, do: (u, k) => ({ spine: [0.1, -0.1, 0], head: [0.1, -0.2, 0.1], rSh: [-0.9, 0, -0.2], rEl: [-1.0, 0, 0], hands: { r: 'flat' } }), face: 'scared', look: H.face, e: 1 }], { mood: 'fear' }); X.L.visible = false; X.light.position.set(0.5, 1.9, 0.5); { const g = A.grip('l'); X.M.visible = false; X.M.position.y = -9; } cl.position.copy(B.grip('r')).lerp(fp(H).add(V(0.03, 0.07, 0)), 0.35); cl.visible = t > 0.3 && t < 1.06;
    move(c, moves.dolly(t, { from: [-0.25, 1.82, 2.35], to: [-0.12, 1.76, 2.0], look: [0.0, 1.48, -0.2], T: 1.7 }), { roll: 0.06 * Math.sin(t * 2.4) });
    return {};
  } };
}
// ============ 14: But after nearly two hours… (the clock runs) ============
function s14({ makeStage }) {
  const { scene } = plain(makeStage, { furniture: false, fill: [-0.5, 2.0, -0.6] }, { at: [0.6, 1.7, -2], size: 2 }); const C = wallClock({ r: 0.5 }); C.position.set(0.75, 1.62, -2.3); scene.add(C); const txt = bigText('0:00', { h: 0.22, color: '#ffe14a' }); scene.add(txt); const c = cam(40);
  return { scene, camera: c, update(t) {
    const k = easeInOut(range(t, 0.05, 1.45)); C.set(2 + 1.93 * k); const mn = Math.round(116 * k); txt.userData.set(t > 1.4 ? '~2 HOURS' : `${Math.floor(mn / 60)}:${String(mn % 60).padStart(2, '0')}`); txt.position.set(0.75, 2.3, -2.2); txt.scale.setScalar(1 + 0.15 * Math.exp(-Math.max(0, t - 1.4) * 8) * (t > 1.4));
    move(c, moves.dolly(t, { from: [0.35, 1.7, 0.35], to: [0.7, 1.76, -0.15], look: [0.75, 1.8, -2.3], T: 1.9 })); txt.lookAt(c.position);
    return {};
  } };
}
// ============ 15a: He successfully removed his own appendix. (x-ray: it lifts out and drops in the bowl) ============
function s15a({ makeStage }) {
  const scene = stage(makeStage, 8); const B = xrayBelly(); B.position.y = 1.25; scene.add(B); const F = forceps(); F.scale.setScalar(5); scene.add(F); const c = cam(38); B.ring.visible = false;
  return { scene, camera: c, update(t) {
    B.rotation.y = -0.2 + t * 0.12; const k = easeInOut(range(t, 0.3, 0.9)), g = easeOut(range(t, 0, 0.28)); B.appendix.position.set(-0.17 - 0.28 * k, -0.34 + 0.05 * k, 0.12 + 0.62 * k); B.appendix.rotation.z = -0.5 * k; B.am.emissiveIntensity = 1.6 + 1.2 * Math.sin(t * 12) * (1 - k); B.glow.material.opacity = 0.5; B.glass.emissiveIntensity = 0.5 + 0.9 * k;
    B.updateMatrixWorld(true); const a = B.appendix.localToWorld(V(0, -0.05, 0.02)); const dir = V(-0.45, 0.3, 0.85).normalize(); F.position.copy(a).addScaledVector(dir, 0.42 + 0.7 * (1 - g)); F.lookAt(a);
    move(c, moves.dolly(t, { from: [-0.1, 1.15, 2.5], to: [-0.2, 1.05, 2.75], look: [-0.15, 0.95, 0.1], lookTo: [-0.55, 1.02, 0.3], T: 1.2 }));
    return {};
  } };
}
// ============ 15b: (he sinks back, done; the two hug) ============
function s15b({ makeStage }) {
  const X = opRoom(makeStage), { scene, H, A, B } = X; const bw = bowl(); bw.position.set(0.2, 1.06, 0.42); scene.add(bw); const c = cam(38);
  return { scene, camera: c, update(t) {
    H.op(t, [{ at: 0, do: cut({ v: 0.6, a: 0.4, up: 0.03 }), face: 'effort*.5+determined*.5', look: V(0.2, 1.1, 0.42), e: 0.9 }, { at: 0.28, do: rest({ h: 0.12 }), face: 'relief', look: V(0, 1.9, 1.2), e: 0.9 }, { at: 0.75, do: rest({ h: 0.26 }), face: 'laugh*.6+relief*.5', look: V(0.1, 1.6, 2), e: 1 }], { mood: 'tired', one: true }); H.tR.visible = H.tL.visible = t < 0.3;
    A.play(t, [{ at: 0, do: HOLDM(), face: 'tense', look: SITE, e: 0.8 }, { at: 0.36, do: (u, k) => ({ ...ACTS.pump(u, k), armR: undefined }), face: 'glee', look: B.face, e: 1.2 }], { mood: 'joy' }); B.play(t, [{ at: 0, do: HOLDL(), face: 'dread', look: SITE, e: 0.8 }, { at: 0.45, do: 'faceRub', face: 'relief', look: 'down', e: 0.9 }], { mood: 'tired' }); X.M.visible = X.L.visible = false; X.M.position.y = -9; X.light.position.set(0.5, 1.9, 0.5);
    move(c, moves.dolly(t, { from: [0.2, 1.84, 2.75], to: [0.1, 1.78, 3.0], look: [0, 1.48, -0.2], T: 1.2 }));
    return {};
  } };
}
// ============ 16a: And just two weeks later, (pages fly off) ============
function s16a({ makeStage }) {
  const { scene } = plain(makeStage, { furniture: false, fill: [0.2, 1.9, 0.2] }, { at: [0, 1.5, -1.6], size: 2 }); const C = calendar(); C.position.set(0, 1.52, -1.7); scene.add(C); const w = bx(1.6, 1.8, 0.06, std(0x8a5a34, 0.85), [0, 1.5, -1.8]); scene.add(w); const txt = bigText('2 WEEKS', { h: 0.17, color: '#ffe14a' }); scene.add(txt); const c = cam(38);
  return { scene, camera: c, update(t) {
    C.set(14 * Math.pow(range(t, 0.0, 1.05), 0.85)); txt.visible = t > 0.42; txt.position.set(0, 2.06, -1.5); txt.scale.setScalar(0.5 + 0.5 * easeOut(range(t, 0.42, 0.56))); move(c, moves.dolly(t, { from: [0.25, 1.6, 0.9], to: [0.0, 1.62, 0.6], look: [0, 1.56, -1.7], T: 1.4 })); txt.lookAt(c.position);
    return {};
  } };
}
// ============ 16b: he returned to work. ============
function s16b({ makeStage }) {
  const { scene } = plain(makeStage); const H = docAt(scene, [-0.3, 0, 0.1], 0.8), B = who(scene, 'mech', [0.32, 0, 0.2], -0.8, 9); const c = cam(38);
  return { scene, camera: c, update(t) {
    const to = V(0.2, 1.3, 0.34);
    H.play(t, [{ at: 0, do: (u, k) => ({ spine: [0.1, 0, 0], head: [0.1, -0.1, 0.12], armR: { to, pole: [-0.7, -0.9, 0], palm: [0, 0, 1] }, lSh: [-0.1, 0, 0.2], lEl: [-0.9, 0, 0.3], hands: { r: 'flat', l: 'relaxed' } }), face: 'determined*.4+happy*.3', look: B.face, e: 0.9 }, { at: 0.68, do: (u, k) => ({ spine: [-0.06, 0.3, 0], head: [-0.06, 0.35, 0.1], armR: { to: V(0.2, 1.42, 0.34), pole: [-0.7, -0.9, 0] }, lSh: [0.05, 0, 0.2], lEl: [-0.5, 0, 0], hands: { r: 'open' } }), face: 'grin', look: V(0.2, 1.6, 4), e: 1.1 }], { mood: 'joy' });
    B.play(t, [{ at: 0, do: (u, k) => ({ spine: [-0.06, 0, 0], chest: [-0.1 * Math.abs(Math.sin(u * 4)), 0, 0], head: [-0.04, 0, 0], lSh: [0.1, 0, 0.14], rSh: [0.1, 0, -0.14] }), face: 'surprised', look: H.face, e: 0.8 }, { at: 0.6, do: 'disbelief', face: 'disbelief*.6+happy*.5', look: H.face, e: 1 }], { mood: 'calm' });
    const f = hp(H); move(c, moves.dolly(t, { from: [0.15, 1.66, 2.9], to: [0.04, 1.62, 2.5], look: [0.0, 1.42, 0.1], T: 1.3 }));
    return {};
  } };
}
// ============ 17: The craziest part? ============
function s17({ makeStage }) {
  const { scene } = plain(makeStage); const H = docAt(scene, [0, 0, 0.5], 0.3); const c = cam(34);
  return { scene, camera: c, update(t) {
    H.play(t, [{ at: 0, do: (u, k) => ({ spine: [0.02, 0.3, 0], head: [0.04, 0.3, 0.06], armL: { to: { on: 'belly', off: [0.1, 0.2, 0.14] }, pole: [0.8, -0.6, 0] }, armR: { to: { on: 'belly', off: [-0.02, 0.2, 0.16] }, pole: [-0.8, -0.6, 0] }, hands: 'pinch' }), face: 'neutral', look: V(1.5, 1.4, 2), e: 0.7 }, { at: 0.22, do: 'beckon', face: 'mischief', look: V(0.1, 1.6, 3), e: 1.1 }, { at: 0.75, do: (u, k) => ({ spine: [0.18, -0.1, 0], head: [0.0, -0.1, 0.14], armR: { to: { on: 'cheekR', off: [-0.08, -0.02, 0.06] }, pole: [-0.8, -0.8, 0], palm: [1, 0, 0] }, lSh: [0.05, 0, 0.2], lEl: [-0.5, 0, 0], hands: { r: 'flat' } }), face: 'smirk*.7+eureka*.3', look: V(0.1, 1.6, 3), e: 1 }], { mood: 'joy' });
    const f = hp(H); move(c, moves.dolly(t, { from: [f[0] + 0.25, f[1] + 0.02, f[2] + 1.55], to: [f[0] + 0.12, f[1], f[2] + 1.1], look: [f[0], f[1] - 0.12, f[2]], T: 1.2 }));
    return {};
  } };
}
// ============ 18: This wasn't a movie. (a clapperboard slams over the scene, and gets crossed out) ============
function s18({ makeStage }) {
  const X = opRoom(makeStage), { scene, H, A, B } = X; const K = clapper(); K.scale.setScalar(0.8); scene.add(K); const c = cam(38);
  return { scene, camera: c, update(t) {
    H.op(t, [{ at: 0, do: cut({ v: 1.2 }), face: 'determined*.6+tense*.4', look: SITE, e: 0.9 }, { at: 0.42, do: cut({ v: 0.2, a: 0.2, up: 0.05 }), face: 'annoyed', look: V(0, 1.6, 2.2), e: 1.1 }], { mood: 'tense' });
    A.play(t, [{ at: 0, do: HOLDM(), face: 'scared*.6', look: SITE, e: 0.8 }, { at: 0.45, do: HOLDM({ head: [0, 0, 0] }), face: 'confused', look: V(0, 1.6, 2.2), e: 1 }], { mood: 'fear' }); B.play(t, [{ at: 0, do: HOLDL(), face: 'tense', look: SITE, e: 0.8 }, { at: 0.5, do: HOLDL({ head: [0, 0, 0] }), face: 'angry*.7', look: V(0, 1.6, 2.2), e: 1 }], { mood: 'tense' }); X.crewHold();
    const k = easeOut(range(t, 0.02, 0.24)), cl = easeOut(range(t, 0.3, 0.38)), off = easeInOut(range(t, 1.12, 1.4)); K.position.set(0.04 + 0.9 * (1 - k) - 1.3 * off, 1.33 - 0.5 * off, 1.35); K.rotation.set(0.05, 0.1, 0.06 + 0.8 * off); K.open(0.75 * (1 - cl)); K.cross.visible = t > 0.72; K.cross.scale.setScalar(0.72 + 0.6 * (1 - easeOut(range(t, 0.72, 0.87))));
    move(c, moves.dolly(t, { from: [0.08, 1.8, 3.2], to: [0.04, 1.76, 2.95], look: [0, 1.5, 0], T: 1.4 }));
    return {};
  } };
}
// ============ 19: It actually happened. (back to the hook: he looks up at us, then bends to it again) ============
function s19({ makeStage }) {
  const X = opRoom(makeStage, { wide: 0.24 }), { scene, H, A, B } = X; const c = cam(36);
  return { scene, camera: c, update(t) {
    H.op(t, [{ at: 0, do: cut({ v: 0.5, a: 0.3, up: 0.02 }), face: 'smirk*.6+tense*.4', look: V(0.1, 1.6, 2), e: 0.8 }, { at: 0.85, do: cut({ v: 1.2, a: 1 }), face: 'determined', look: SITE, e: 1 }, { at: 1.3, do: cut({ v: 1.6, a: 1.3 }), face: 'effort', look: SITE, e: 1.2 }], { mood: 'fear' }); A.play(t, [{ at: 0, do: HOLDM(), face: 'dread', look: SITE, e: 0.8 }], { mood: 'fear' }); B.play(t, [{ at: 0, do: HOLDL(), face: 'tense', look: SITE, e: 0.7 }], { mood: 'tense' }); X.crewHold();
    const n = V(0.2, 0.3, 1).normalize(), d = 1.42 - 0.12 * Math.min(t, 1.7); move(c, { pos: [n.x * d, 1.26 + n.y * d, -0.06 + n.z * d], look: [0, 1.26, -0.06], fov: 36 }, { shakeAmp: 0.004, t });
    return {};
  } };
}

export const SHOTS = [
  { start: 0.00, end: 2.10, build: lit(s1a, 'op'), qaIgnore: ['person1', 'person2', 'person3', 'scalpel1'], hook: true },
  { start: 2.10, end: 3.55, build: lit(s1b, 'op'), qaIgnore: ['person1', 'person2', 'scalpel1'] },
  { start: 3.55, end: 5.38, build: lit(s1c, 'op') },
  { start: 5.38, end: 7.08, build: lit(s1d, 'op'), qaIgnore: ['person1', 'scalpel1'] },
  { start: 7.08, end: 9.40, build: lit(s2, 'op'), qaIgnore: ['person2'] },
  { start: 9.40, end: 10.62, build: lit(s3a, 'snow'), in: 'whip' },
  { start: 10.62, end: 13.70, build: lit(s3b, 'hut') },
  { start: 13.70, end: 15.32, build: lit(s3c, 'snow') },
  { start: 15.32, end: 16.95, build: lit(s4a, 'hut'), impacts: [[0.5, 1]] },
  { start: 16.95, end: 18.36, build: lit(s4b, 'hut') },
  { start: 18.36, end: 19.50, build: lit(s5a, 'hut') },
  { start: 19.50, end: 20.84, build: lit(s5b, 'xray'), in: 'zoom' },
  { start: 20.84, end: 23.08, build: lit(s6, 'hut') },
  { start: 23.08, end: 24.80, build: lit(s7a, 'hut') },
  { start: 24.80, end: 26.12, build: lit(s7b, 'hut') },
  { start: 26.12, end: 27.62, build: lit(s8a, 'storm'), in: 'whip' },
  { start: 27.62, end: 29.00, build: lit(s8b, 'hut') },
  { start: 29.00, end: 31.64, build: lit(s9, 'hut'), qaIgnore: ['person1'] },
  { start: 31.64, end: 33.72, build: lit(s10, 'hut') },
  { start: 33.72, end: 35.28, build: lit(s11a, 'op') },
  { start: 35.28, end: 35.98, build: lit(s11b, 'op'), qaIgnore: ['person2'] },
  { start: 35.98, end: 37.28, build: lit(s11c, 'op'), qaIgnore: ['hand1'] },
  { start: 37.28, end: 39.96, build: lit(s11d, 'op'), qaIgnore: ['person1', 'person2', 'person3', 'scalpel1'] },
  { start: 39.96, end: 42.12, build: lit(s12, 'op'), qaIgnore: ['person2'] },
  { start: 42.12, end: 43.88, build: lit(s13a, 'dizzy'), qaIgnore: ['person1', 'person2'] },
  { start: 43.88, end: 45.56, build: lit(s13b, 'dizzy'), qaIgnore: ['person2'] },
  { start: 45.56, end: 47.48, build: lit(s14, 'hut'), in: 'whip' },
  { start: 47.48, end: 48.72, build: lit(s15a, 'xray') },
  { start: 48.72, end: 49.80, build: lit(s15b, 'op') },
  { start: 49.80, end: 51.20, build: lit(s16a, 'hut') },
  { start: 51.20, end: 52.44, build: lit(s16b, 'hut') },
  { start: 52.44, end: 53.64, build: lit(s17, 'hut') },
  { start: 53.64, end: 55.08, build: lit(s18, 'op'), qaIgnore: ['person2', 'scalpel1'], impacts: [[0.38, 0.8]] },
  { start: 55.08, end: DURATION + 1, build: lit(s19, 'op'), qaIgnore: ['person1', 'person2', 'person3'], loop: true },
];
