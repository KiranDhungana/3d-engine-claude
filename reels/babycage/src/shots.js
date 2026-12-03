import * as THREE from 'three';
import { V, cam, place, shake, kf, range, easeOut, easeInOut, clamp, moves, move, frameOn, HOOK_ANGLES } from './anim.js';
import { LOOKS, lit, stage, studioFloor, hill } from './lib.js';
import { makeStick, POSES, walkPose } from './stick.js';
import { makeHand } from './hands.js';
import { accessorize } from './accessories.js';
import { dressRoom, dressDesk, dressOutdoor, extras, dust, embers, smoke, birds } from './dressing.js';
import { WORDS } from './words.js';
import { glowSprite } from './props.js';
import { depthSun, shaft } from './soft.js';
import { londonStreet, stroll, heroBlock, babyCage, baby, mother, doctor, modern, sign, bigText, lightbulb, patentSheet, photoFrame, teacup, holdBaby, WIN, FLOOR, SIT, BOUNCE, GRAB, CLAP, ARMSUP, CRADLE, LEAN, PHONE, LOOKUP } from './london.js';
THREE.Sprite.prototype.raycast = function () {};

// Parents once put their babies inside metal cages hanging outside apartment windows.
export const CAPTIONS = [
  [0.00, 'Parents once put'],
  [1.04, 'their babies inside'],
  [2.08, 'metal cages hanging'],
  [3.68, 'outside apartment windows'],
  [5.20, 'And no'],
  [5.68, 'this wasn\'t a punishment'],
  [7.28, 'During the early'],
  [8.08, 'twentieth century'],
  [8.96, 'some families living'],
  [9.84, 'in crowded cities'],
  [10.80, 'believed babies needed'],
  [11.92, 'more fresh air'],
  [12.96, 'and sunlight'],
  [14.00, 'But many apartments'],
  [14.96, 'had no gardens'],
  [15.76, 'or balconies'],
  [16.88, 'So people developed'],
  [17.84, 'a bizarre solution'],
  [19.52, 'Metal cages that'],
  [20.72, 'could be attached'],
  [21.52, 'outside windows'],
  [22.88, 'The baby would'],
  [23.68, 'be placed inside'],
  [24.56, 'high above the street'],
  [26.08, 'The idea was'],
  [26.72, 'to give infants'],
  [27.44, 'fresh air without'],
  [28.16, 'leaving the apartment'],
  [29.52, 'Historical photographs'],
  [30.64, 'from London in the'],
  [31.28, '1930s show these'],
  [32.48, 'strange structures'],
  [34.00, 'Today'],
  [34.48, 'putting a baby'],
  [35.12, 'in a cage'],
  [35.52, 'outside a high-rise'],
  [36.40, 'window sounds terrifying'],
  [38.40, 'But at the time'],
  [39.20, 'some people genuinely'],
  [40.32, 'thought it was'],
  [40.72, 'a healthy idea', 42.26],
];
export const DURATION = 42.46;
export const FADES = [];

// ---------- shared ----------
LOOKS.london = { stage: { ...LOOKS.field.stage, sunDir: [-14, 9, 6], sun: 4.0, sunColor: 0xffd6a0, hemi: 0.5, hemiSky: 0xa9c4ee, hemiGround: 0x6a5c4e, rim: 0.5, env: 0.7,
  sky: { top: 0x4f82c0, mid: 0x9dbedf, horizon: 0xe6d8c2, floorC: 0xb8b0a4 }, fog: [0xdccfbb, 20, 120] }, post: { grade: { tint: [1.03, 1.0, 0.96], sat: 1.06, contrast: 1.06 }, ao: 1.0 } };
LOOKS.sepia = { stage: LOOKS.london.stage, post: { grade: { tint: [1.2, 1.0, 0.74], sat: 0.04, contrast: 1.16, lift: [0.05, 0.035, 0.015], vignette: 0.62 }, ao: 1.0 } };
LOOKS.today = { stage: { ...LOOKS.london.stage, sun: 3.4, sunColor: 0xfff4e4, fog: [0xd8e2ea, 40, 160], sky: { top: 0x2f78d0, mid: 0x86bdf0, horizon: 0xe6f0f6, floorC: 0xb8b0a4 } }, post: { grade: { tint: [0.98, 1.0, 1.04], sat: 1.15, contrast: 1.08 }, ao: 1.0 } };
const W3 = () => new THREE.Vector3();
const hp = s => { s.root.updateMatrixWorld(true); return s.j.head.getWorldPosition(W3()); };
const BABY = [0, 12.7, 4.5];                       // the baby's seat in the cage
const CAGEC = [0, 13.05, 4.45];                    // the cage's middle
const MOM = [0, FLOOR, 3.3];                       // the mother's spot at the window, inside the room
const HOOK_A = [{ dir: [0.25, 0.1, 1], dist: 1.15 }, { dir: [0.25, 1, -0.12], dist: 4.0, target: [0, 12.9, 5.0] }, { dir: [-0.35, 0.2, 1], dist: 0.95 }];
const HOLDUP = { rSh: [-2.6, 0, -0.35], rEl: [-0.25, 0, 0], lSh: [0.1, 0, 0.75], lEl: [-1.6, 0, -0.5] };
const IDEA = { rSh: [-2.75, 0, -0.15], rEl: [-0.1, 0, 0], lSh: [0.05, 0, 0.2], lEl: [-0.3, 0, 0] };
const WAG = t => ({ ...LEAN, rSh: [-1.9, 0, -0.3], rEl: [-1.3, 0, Math.sin(t * 12) * 0.35], lSh: [-1.2, 0, 0.3], lEl: [-0.5, 0, 0] });
const THUMB = { rSh: [-1.6, 0, -0.5], rEl: [-1.2, 0, 0], lSh: [0.1, 0, 0.75], lEl: [-1.6, 0, -0.5], head: [-0.35, 0, 0] };

// the street with the hero window; cage: put the cage and the baby in it; mom: 'lean' | 'hold' | null
function street(makeStage, { cage = true, babyIn = true, mom = null, busOn = true, cages = 0, sash = 1, walkers = true, smokeOn = true, sun = {} } = {}) {
  const scene = stage(makeStage, 40); depthSun(scene, sun);
  const L = londonStreet(scene, { busOn, cages, walkers, smokeOn }); L.hero.sash(sash);
  let C = null, B = null, M = null;
  if (cage) { C = babyCage(); C.position.set(...WIN); scene.add(C); }
  if (babyIn) { B = baby('happy'); B.root.position.set(...BABY); scene.add(B.root); }
  if (mom) { M = mother('happy'); M.root.position.set(...MOM); scene.add(M.root); if (mom === 'hold') { const b2 = baby('happy'); holdBaby(M, b2); M.kid = b2; } }
  return { scene, L, C, B, M };
}
const life = (L, T) => { if (L.bus) L.bus.drive(T, { x0: -26, v: 7 }); stroll(L.walkers, T, walkPose); };

// ============ 1: Parents once put their babies inside metal cages hanging outside apartment windows. (THE HOOK: the baby bouncing in the cage, high up) ============
function s1({ makeStage }) {
  const { scene, L, B } = street(makeStage);
  const c = cam(32);
  return { scene, camera: c, update(t, T) {
    life(L, T);
    B.act(t, [[0, 'laugh', BOUNCE], [0.9, 'grin', GRAB, { hands: 'grip' }], [1.8, 'happy', ARMSUP]], { idle: false });
    const m = moves.reframe(t, { target: B.face, every: 0.9, angles: HOOK_A }); move(c, m);
    return { dof: m.dof };
  } };
}
// ============ 1b: outside apartment windows (pull back: the cage high on the brick wall, the street and a bus far below) ============
function s1b({ makeStage }) {
  const { scene, L, B } = street(makeStage, { sun: { at: [0, 8, 9], size: 34 } });
  shaft(scene, [-9, 19.5, 9], [5, 10.5, 5], { r0: 0.5, r1: 0.9, opacity: 0.1 }); shaft(scene, [-13, 16, 12], [3, 5.7, 5.5], { r0: 0.4, r1: 0.8, opacity: 0.08 });
  const c = cam(40);
  return { scene, camera: c, update(t, T) {
    life(L, T);
    B.act(t, [[0, 'happy', CLAP], [1.3, 'grin', ARMSUP]], { idle: false });
    move(c, moves.dolly(t, { from: [1.6, 13.6, 7.2], to: [6.5, 8.5, 15.4], look: [0, 13.0, 4.5], lookTo: [0, 9.5, 5.5], T: 2.48 }));
    return {};
  } };
}
// ============ 2: And no, this wasn't a punishment. (the mother leans out, smiles and wags a finger; the baby laughs) ============
function s2({ makeStage }) {
  const { scene, L, B, M } = street(makeStage, { mom: 'lean' });
  const c = cam(34);
  return { scene, camera: c, update(t, T) {
    life(L, T);
    M.act(t, [[0, 'smirk', WAG], [1.0, 'happy', LEAN, { hands: 'open' }]], { lookAt: B.j.head, idle: false });
    B.act(t, [[0, 'laugh', CLAP], [1.1, 'grin', ARMSUP]], { lookAt: M.j.head, idle: false });
    const f = frameOn([M.j.head, B.root], { dir: [0.55, 0.12, 1], pad: 1.35, fov: 34 });
    move(c, moves.drift(t, { pos: f.pos, look: f.look, push: 0.25, sway: 0.08 }));
    return {};
  } };
}
// ============ 3a: During the early twentieth century, some families living in crowded cities (whip: over the smoky rooftops, 1920s) ============
function s3a({ makeStage }) {
  const { scene, L } = street(makeStage, { sun: { at: [0, 8, 9], size: 34 } });
  birds(scene, { n: 8, area: [-30, 26, -10, 30, 25] });
  const txt = bigText('1920s', { h: 3.2 }); txt.position.set(0, 21, 10); scene.add(txt);
  scene.fog.near = 30; scene.fog.far = 130; shaft(scene, [-26, 28, 18], [4, 8.7, 6], { r0: 0.9, r1: 2.0, opacity: 0.09 }); shaft(scene, [-12, 26, 18], [14, 9, 7], { r0: 0.8, r1: 1.7, opacity: 0.08 });
  const c = cam(40);
  return { scene, camera: c, update(t, T) {
    life(L, T);
    txt.scale.setScalar(0.4 + 0.6 * easeOut(range(t, 0.1, 0.4)));
    move(c, moves.orbit(t, { target: [0, 12, 9], r: 34, r2: 28, h: 30, h2: 25, a0: 0.55, a1: 0.2, T: 2.68 }));
    txt.lookAt(c.position);
    return {};
  } };
}
// ============ 3b: believed babies needed (the doctor on the pavement holds up FRESH AIR to the mother holding the baby) ============
function s3b({ makeStage }) {
  const { scene, L } = street(makeStage, { babyIn: false, sun: { at: [0, 4, 8], size: 16 } });
  const M = mother('worried'); M.root.position.set(-1.4, 0.16, 5.2); M.root.rotation.y = 0.9; scene.add(M.root); const K = baby('neutral'); holdBaby(M, K);
  const D = doctor('smug'); D.root.position.set(-0.4, 0.16, 5.8); D.root.rotation.y = -2.1; scene.add(D.root);
  const sg = sign(); D.j.rWr.add(sg); sg.position.set(0, -0.08, 0); sg.rotation.x = Math.PI;
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    life(L, T);
    D.act(t, [[0, 'smug', POSES.explain, { speak: true }], [0.9, 'grin', HOLDUP, { speak: true, hands: { r: 'grip' } }]], { T, words: WORDS, lookAt: M.j.head });
    M.act(t, [[0, 'worried', CRADLE], [1.1, 'surprised', CRADLE]], { lookAt: D.j.head });
    K.act(t, [[0, 'neutral', SIT], [1.2, 'happy', SIT]], { lookAt: D.j.head, idle: false });
    const f = frameOn([M.j.head, D.j.head, sg, [-1.4, 0.9, 5.2], [-0.4, 0.9, 5.8]], { dir: [-0.5, 0.12, 0.85], pad: 1.05, fov: 36 });
    move(c, moves.drift(t, { pos: f.pos, look: f.look, push: 0.2, sway: 0.06 }));
    return {};
  } };
}
// ============ 3c: more fresh air and sunlight (close on the baby in the mother's arms, sunbeam, the doctor points at the sun) ============
function s3c({ makeStage }) {
  const { scene, L } = street(makeStage, { babyIn: false, sun: { at: [0, 4, 8], size: 16 } });
  const M = mother('happy'); M.root.position.set(-1.4, 0.16, 5.2); M.root.rotation.y = 0.9; scene.add(M.root); const K = baby('happy'); holdBaby(M, K);
  const sun = glowSprite(0xfff0b0, 6); sun.position.set(-8, 14, 0); scene.add(sun);
  shaft(scene, [-7, 5.6, 8], [-0.6, 1.4, 5.3], { r0: 0.5, r1: 0.9, opacity: 0.22 });
  const c = cam(30);
  return { scene, camera: c, update(t) {
    M.act(t, [[0, 'happy', CRADLE], [1.0, 'grin', CRADLE]], { lookAt: K.j.head });
    K.act(t, [[0, 'surprised', SIT], [0.7, 'laugh', ARMSUP]], { idle: false });
    sun.material.opacity = 0.6 + 0.4 * Math.sin(t * 3) ** 2;
    const f = frameOn([M.j.head, K.face], { dir: [0.8, 0.25, 0.9], pad: 1.7, fov: 32 }); move(c, moves.drift(t, { pos: f.pos, look: f.look, push: 0.15, sway: 0.04 }));
    return { bloom: 0.5, exposure: 1.1 };
  } };
}
// ============ 4: But many apartments had no gardens or balconies. (high on the flat wall: the mother at the window, NO GARDEN, NO BALCONY) ============
function s4({ makeStage }) {
  const { scene, L, M } = street(makeStage, { cage: false, babyIn: false, mom: 'hold' });
  const txt = bigText('NO GARDEN', { h: 0.24, color: '#ff5a46', font: '900 112px Arial Black, Arial' }); txt.position.set(0.42, 12.24, 4.75); scene.add(txt);
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    life(L, T);
    txt.userData.set(t < 1.88 ? 'NO GARDEN' : 'NO BALCONY'); const pop = easeOut(range(t, t < 1.88 ? 0.2 : 1.88, (t < 1.88 ? 0.2 : 1.88) + 0.2)); txt.scale.setScalar(0.3 + 0.7 * pop);
    M.act(t, [[0, 'confused', { ...LEAN, ...CRADLE, head: [0.5, 0, 0] }], [1.4, 'sad', { ...LEAN, ...CRADLE, head: [0.55, 0, 0] }]], { idle: false });
    M.kid.act(t, [[0, 'confused', SIT], [1.6, 'sad', SIT]], { idle: false });
    move(c, moves.drift(t, { pos: [1.4, 13.9, 8.6], look: [0.2, 12.55, 4.2], push: 0.3, sway: 0.06 }));
    txt.lookAt(c.position);
    return {};
  } };
}
// ============ 5: So people developed a bizarre solution. (the mother thinks, then a lightbulb pops on over her headscarf) ============
function s5({ makeStage }) {
  const { scene, L, M } = street(makeStage, { cage: false, babyIn: false, mom: 'hold' });
  M.root.position.y -= 0.22; M.root.position.z += 0.1;
  const bulb = lightbulb(); scene.add(bulb); const glow = glowSprite(0xffe070, 1.6); scene.add(glow);
  const c = cam(34);
  return { scene, camera: c, update(t, T) {
    life(L, T);
    M.act(t, [[0, 'confused', { ...CRADLE, spine: [0.32, 0, 0], head: [-0.1, 0, 0.2] }], [1.0, 'grin', { ...CRADLE, spine: [0.32, 0, 0], head: [-0.3, 0, 0] }], [1.7, 'smug', { ...CRADLE, spine: [0.32, 0, 0], head: [-0.3, 0, -0.1] }]], { idle: false });
    M.kid.act(t, [[0, 'neutral', SIT], [1.1, 'surprised', SIT]], { lookAt: bulb, idle: false });
    const k = easeOut(range(t, 0.95, 1.1)), h = hp(M); bulb.position.set(h.x, h.y + 0.55, h.z + 0.45); bulb.userData.on(k); bulb.scale.setScalar(0.6 + 0.5 * k + Math.sin(range(t, 0.95, 1.35) * Math.PI) * 0.25);
    glow.position.copy(bulb.position).add(V(0, 0.2, 0)); glow.material.opacity = k * 0.8; glow.visible = k > 0.01;
    const f = frameOn([M.j.head, M.kid.j.head, [0, 14.2, 4.0]], { dir: [0.3, 0.08, 1], pad: 1.2, fov: 34 }); move(c, moves.drift(t, { pos: f.pos, look: f.look, push: 0.15, sway: 0.04 }));
    return { bloom: 0.4 * k };
  } };
}
// ============ 6: Metal cages that could be attached outside windows. (zoom: studio, the cage turning in front of its 1922 patent drawing) ============
function s6({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');
  const rig = new THREE.Group(); rig.position.set(0, 1.0, 0); scene.add(rig);
  const C = babyCage(); rig.add(C); C.position.z = -0.45; const B = baby('grin'); rig.add(B.root); B.root.position.set(0, 0.14, 0.05);
  const P = patentSheet(); P.position.set(0.2, 1.9, -2.2); scene.add(P);
  const txt = bigText('1922', { h: 1.0, color: '#ffe14a' }); txt.position.set(0.0, 3.3, -1.0); scene.add(txt);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    rig.rotation.y = -0.6 + t * 0.45;
    B.act(t, [[0, 'grin', CLAP], [1.6, 'laugh', ARMSUP]], { idle: false });
    txt.scale.setScalar(easeOut(range(t, 0.9, 1.15)) * (1 + 0.15 * Math.sin(range(t, 0.9, 1.3) * Math.PI)));
    move(c, moves.orbit(t, { target: [0, 1.75, -0.4], r: 6.2, r2: 5.0, h: 2.6, h2: 2.2, a0: 0.4, a1: 0.05, T: 3.36 }));
    txt.lookAt(c.position);
    return {};
  } };
}
// ============ 7a: The baby would be placed inside (the mother leans out and sets the baby down in the cage) ============
function s7a({ makeStage }) {
  const { scene, L, B, M } = street(makeStage, { mom: 'lean' });
  const c = cam(34);
  return { scene, camera: c, update(t, T) {
    life(L, T);
    const k = easeInOut(range(t, 0.15, 1.1)); B.root.position.set(0, 12.9 - 0.2 * k + Math.sin(k * Math.PI) * 0.12, 3.75 + 0.75 * k);
    M.act(t, [[0, 'happy', { ...LEAN, lSh: [-1.0, 0, 0.3], rSh: [-1.0, 0, -0.3], lEl: [-0.9, 0, -0.3], rEl: [-0.9, 0, 0.3] }], [0.9, 'grin', LEAN, { hands: 'open' }]], { lookAt: B.j.head, idle: false });
    B.act(t, [[0, 'surprised', ARMSUP], [1.1, 'laugh', CLAP]], { idle: false });
    const f = frameOn([M.j.head, C_PT], { dir: [0.6, 0.2, 1], pad: 1.35, fov: 34 });
    move(c, moves.drift(t, { pos: f.pos, look: f.look, push: 0.2, sway: 0.06 }));
    return {};
  } };
}
const C_PT = [0, 12.6, 5.0];
// ============ 7b: high above the street (vertigo, looking down past the cage to the tiny street, 40 FT) ============
function s7b({ makeStage }) {
  const { scene, L, B } = street(makeStage);
  const txt = bigText('40 FT', { h: 1.6, color: '#ffe14a' }); txt.position.set(1.6, 6.5, 8); scene.add(txt);
  const c = cam(40);
  return { scene, camera: c, update(t, T) {
    life(L, T);
    B.act(t, [[0, 'happy', BOUNCE], [0.8, 'grin', GRAB, { hands: 'grip' }]], { idle: false });
    txt.scale.setScalar(easeOut(range(t, 0.25, 0.5)));
    move(c, moves.dollyZoom(t, { target: [0, 12.9, 4.6], dir: [0.25, 0.85, 0.55], d0: 3.2, d1: 1.6, width: 2.0, T: 1.4 }));
    txt.lookAt(c.position);
    return {};
  } };
}
// ============ 8: The idea was to give infants fresh air without leaving the apartment. (inside: the mother sips tea in her armchair, the baby happy outside the open window) ============
function s8({ makeStage }) {
  const { scene, L, B } = street(makeStage);
  const M = mother('happy'); M.root.position.set(-1.1, FLOOR, 3.0); M.root.rotation.y = Math.PI / 2; scene.add(M.root);
  const cup = teacup(); M.j.rWr.add(cup); cup.position.set(0, -0.1, 0.03); cup.rotation.x = Math.PI;
  const SIP = { ...POSES.sit, rSh: [-0.9, 0, -0.2], rEl: [-1.9, 0, 0.2], lSh: [-0.2, 0, 0.3], lEl: [-1.2, 0, 0] };
  const REST = { ...POSES.sit, rSh: [-0.5, 0, -0.2], rEl: [-1.2, 0, 0.2], lSh: [-0.2, 0, 0.3], lEl: [-1.2, 0, 0] };
  shaft(scene, [-0.5, 14.1, 3.9], [1.7, 12.0, 2.3], { r0: 0.35, r1: 0.6, opacity: 0.6 });
  const c = cam(38);
  return { scene, camera: c, update(t, T) {
    life(L, T);
    M.act(t, [[0, 'happy', REST], [1.2, 'sleepy', SIP], [2.3, 'smug', REST]], { lookAt: B.j.head });
    B.act(t, [[0, 'laugh', CLAP], [1.6, 'grin', ARMSUP]], { idle: false });
    move(c, { ...moves.dolly(t, { from: [1.9, 13.25, 0.85], to: [1.75, 13.2, 1.15], look: [-0.55, 12.95, 3.4], lookTo: [-0.5, 12.95, 3.5], T: 3.44 }), fov: 62 });
    return {};
  } };
}
// ============ 9a: Historical photographs from London in the 1930s (flash: a sepia photo of the facade, cages on many windows) ============
function s9a({ makeStage }) {
  const { scene, L, B } = street(makeStage, { cages: 6, busOn: false, walkers: false, sun: { at: [0, 8, 9], size: 34 } });
  const c = cam(40); photoFrame(c, scene, { caption: 'LONDON, 1930s' });
  return { scene, camera: c, update(t) {
    B.act(t, [[0, 'happy', SIT]], { idle: false });
    L.extraCages.forEach(({ b }, i) => b.act(t, [[0, ['happy', 'grin', 'laugh'][i % 3], i % 2 ? CLAP : SIT]], { idle: false, seed: i }));
    move(c, moves.drift(t, { pos: [3.5, 8.5, 15.2], look: [0, 10.0, 4], push: 0.35, sway: 0.05 }));
    return {};
  } };
}
// ============ 9b: show these strange structures (sepia, closer: three cages on the wall, a mother at her window) ============
function s9b({ makeStage }) {
  const { scene, L, B, M } = street(makeStage, { cages: 6, busOn: false, walkers: false, mom: 'lean' });
  const c = cam(36); photoFrame(c, scene, { caption: 'LONDON, 1930s' });
  return { scene, camera: c, update(t) {
    B.act(t, [[0, 'grin', SIT]], { idle: false }); M.act(t, [[0, 'happy', LEAN]], { lookAt: B.j.head, idle: false });
    L.extraCages.forEach(({ b }, i) => b.act(t, [[0, ['happy', 'grin', 'laugh'][i % 3], SIT]], { idle: false, seed: i }));
    move(c, moves.drift(t, { pos: [-2.2, 12.2, 10.6], look: [0.6, 11.6, 4.2], push: 0.3, sway: 0.04 }));
    return {};
  } };
}
// ============ 10a: Today, putting a baby in a cage (glitch: two people today on the pavement, staring at the photo on a phone) ============
function s10a({ makeStage }) {
  const { scene, L } = street(makeStage, { busOn: false, walkers: false, sun: { at: [0, 4, 8], size: 16 } });
  const A = modern(0, 'confused'), Bm = modern(1, 'confused'); A.root.position.set(2.6, 0.16, 14.6); Bm.root.position.set(3.35, 0.16, 14.8); A.root.rotation.y = Math.PI - 0.25; Bm.root.rotation.y = Math.PI + 0.3; scene.add(A.root, Bm.root);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    A.act(t, [[0, 'confused', PHONE, { hands: { r: 'grip' } }], [0.7, 'shock', { ...PHONE, head: [-0.2, 0, 0] }, { hands: { r: 'grip' } }]], { idle: false });
    Bm.act(t, [[0, 'neutral', { head: [0.35, 0.4, 0] }], [0.8, 'scared', POSES.shockHands]], { idle: false });
    const f = frameOn([A.j.head, Bm.j.head, A.phone], { dir: [0.25, 0.1, -1], pad: 1.3, fov: 34 });
    move(c, moves.drift(t, { pos: f.pos, look: f.look, push: -0.2, sway: 0.05 }));
    return {};
  } };
}
// ============ 10b: outside a high-rise window sounds terrifying (from the street, vertigo up the wall to the tiny cage; the baby waves) ============
function s10b({ makeStage }) {
  const { scene, L, B } = street(makeStage, { busOn: false, sun: { at: [0, 9, 6], size: 18 } });
  const c = cam(40);
  return { scene, camera: c, update(t, T) {
    life(L, T);
    B.act(t, [[0, 'happy', ARMSUP], [1.4, 'laugh', CLAP]], { idle: false });
    move(c, moves.dollyZoom(t, { target: [0, 12.9, 4.6], dir: [0.12, -0.62, 0.78], d0: 15.5, d1: 6.5, width: 3.6, T: 2.76 }));
    return {};
  } };
}
// ============ 11a: But at the time, some people genuinely (the doctor on the pavement gives the cage a proud thumbs-up) ============
function s11a({ makeStage }) {
  const { scene, L, B } = street(makeStage, { busOn: false, sun: { at: [0, 4, 8], size: 16 } });
  const D = doctor('proud'); D.root.position.set(1.4, 0.16, 6.8); D.root.rotation.y = Math.PI + 0.4; scene.add(D.root);
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    life(L, T);
    D.act(t, [[0, 'proud', THUMB, { hands: { r: 'thumbsUp' } }], [1.0, 'grin', THUMB, { hands: { r: 'thumbsUp' } }]], { lookAt: B.j.head, idle: false });
    move(c, moves.talk(t, { head: D.j.head, body: D.root, side: -1, dist: 2.4, h: -0.05, fov: 36 }));
    return {};
  } };
}
// ============ 11b: thought it was a healthy idea. (THE PAYOFF and loop: back on the baby in the cage, pushing in to the hook's first frame) ============
function s11b({ makeStage }) {
  const { scene, L, B } = street(makeStage);
  const c = cam(32), end = DURATION - 40.32, n = new THREE.Vector3(...HOOK_A[0].dir).normalize();
  return { scene, camera: c, update(t, T) {
    life(L, T);
    B.act(t, [[0, 'grin', CLAP], [1.0, 'proud', ARMSUP], [end - 0.35, 'laugh', BOUNCE]], { idle: false });
    const h = (B.root.updateMatrixWorld(true), B.face.getWorldPosition(W3())), d = 2.6 - 1.45 * easeInOut(range(t, 0, end));
    place(c, h.clone().addScaledVector(n, d).toArray(), h.toArray());
    return { dof: { focus: d, aperture: 0.016 / Math.max(0.2, d), maxblur: 0.012 } };
  } };
}

export const SHOTS = [
  { start: 0.00, end: 2.60, build: lit(s1, 'london'), hook: true },
  { start: 2.60, end: 5.08, build: lit(s1b, 'london') },
  { start: 5.08, end: 7.16, build: lit(s2, 'london') },
  { start: 7.16, end: 9.84, build: lit(s3a, 'london'), in: 'whip' },
  { start: 9.84, end: 11.92, build: lit(s3b, 'london') },
  { start: 11.92, end: 13.88, build: lit(s3c, 'london') },
  { start: 13.88, end: 16.76, build: lit(s4, 'london') },
  { start: 16.76, end: 19.40, build: lit(s5, 'london') },
  { start: 19.40, end: 22.76, build: lit(s6, 'teal'), in: 'zoom', impacts: [[0.95, 0.5]] },
  { start: 22.76, end: 24.56, build: lit(s7a, 'london'), qaIgnore: ['person2'] },
  { start: 24.56, end: 25.96, build: lit(s7b, 'london'), impacts: [[0.3, 0.4]] },
  { start: 25.96, end: 29.40, build: lit(s8, 'london') },
  { start: 29.40, end: 31.28, build: lit(s9a, 'sepia'), in: 'flash' },
  { start: 31.28, end: 33.88, build: lit(s9b, 'sepia') },
  { start: 33.88, end: 35.52, build: lit(s10a, 'today'), in: 'glitch', force: true, impacts: [[0.7, 0.5]] },
  { start: 35.52, end: 38.28, build: lit(s10b, 'today') },
  { start: 38.28, end: 40.32, build: lit(s11a, 'london') },
  { start: 40.32, end: DURATION + 1, build: lit(s11b, 'london'), loop: true },
];
