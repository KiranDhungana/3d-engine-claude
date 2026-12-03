import * as THREE from 'three';
import { V, cam, place, shake, kf, range, easeOut, easeIn, easeInOut, clamp, moves, move, frameOn, HOOK_ANGLES } from './anim.js';
import { LOOKS, lit, stage, studioFloor, hill } from './lib.js';
import { makeStick, POSES, walkPose } from './stick.js';
import { makeHand } from './hands.js';
import { accessorize } from './accessories.js';
import { dressRoom, dressDesk, dressOutdoor, extras, dust, embers, smoke, birds } from './dressing.js';
import { WORDS } from './words.js';
import { glowSprite } from './props.js';
import { signpost } from './dressing.js';
import { beach, whale, whaleRemains, chunk, meatRain, meatBurst, meatField, dynamiteCrate, dynamite, ropeLine, car70, gull, gulls, stink, blast, lightbulb, bigText, filmCamera, onlooker, official, newsman, plunger, FILM, DUCK, NOSE, CARRY, LOOKUP } from './beach.js';
THREE.Sprite.prototype.raycast = function () {};

// The American government once blew up a dead whale… and it started raining whale meat on people.
export const CAPTIONS = [
  [0.16, 'The American government'],
  [1.28, 'once blew up'],
  [2.00, 'a dead whale…'],
  [3.28, 'and it started'],
  [3.92, 'raining whale meat'],
  [5.12, 'on people'],
  [6.32, 'In 1970'],
  [7.36, 'an eight-ton dead'],
  [8.48, 'whale washed up'],
  [9.20, 'on a beach'],
  [9.68, 'in Oregon'],
  [10.80, 'The smell was'],
  [11.68, 'terrible'],
  [12.24, 'and officials needed'],
  [13.04, 'to get rid'],
  [13.52, 'of it'],
  [14.16, 'So someone had'],
  [14.88, 'a brilliant idea'],
  [16.16, 'Why not blow'],
  [16.96, 'it up with dynamite?'],
  [18.56, 'They placed a massive'],
  [19.60, 'amount of explosives'],
  [20.56, 'around the whale'],
  [21.60, 'People gathered at a'],
  [22.48, 'distance to watch'],
  [23.68, 'Then… BOOM!'],
  [25.04, 'But instead of disappearing'],
  [26.48, 'enormous chunks of whale'],
  [27.92, 'flesh flew through'],
  [28.80, 'the sky'],
  [29.76, 'One giant piece'],
  [30.80, 'even crushed a parked'],
  [32.24, 'car'],
  [32.88, 'And the worst'],
  [33.52, 'part?'],
  [34.16, 'Much of the whale'],
  [34.96, 'was still lying'],
  [35.60, 'on the beach'],
  [36.72, 'They had turned'],
  [37.36, 'one dead whale'],
  [38.48, 'into thousands of disgusting'],
  [40.40, 'problems'],
  [41.20, 'And the entire'],
  [41.92, 'disaster was caught'],
  [42.96, 'on camera', 43.94],
];
export const DURATION = 44.14;
export const FADES = [];


// ---------- shared ----------
LOOKS.beach = { stage: { ...LOOKS.field.stage, sunDir: [-9, 11, 8], sun: 2.7, sunColor: 0xfff0d8, hemi: 0.65, hemiSky: 0xc8dcf0, hemiGround: 0x9a8a6a,
  sky: { top: 0x3f82c8, mid: 0x8cbce6, horizon: 0xe6eef2, floorC: 0xe4d6b8 }, fog: [0xdfe6ea, 90, 520] }, post: { grade: { tint: [1.02, 1.0, 0.97], sat: 1.08, contrast: 1.06 }, ao: 1.0 } };
const W3 = () => new THREE.Vector3();
const hp = s => { s.root.updateMatrixWorld(true); return s.j.head.getWorldPosition(W3()); };
const H = [3, 0, 14.6];   // the newsman's spot at the front of the crowd, facing the whale (-z)
const HOOK_A = [{ dir: [0.35, 0.12, -1], dist: 1.9 }, { dir: [-0.9, 0.35, -0.5], dist: 3.4, target: [3, 1.0, 14.6] }, { dir: [0.25, -0.3, -1], dist: 2.2, target: [3, 1.7, 14.6] }, { dir: [0.6, 0.3, -1], dist: 1.5 }];
const HOLDUP = { rSh: [-2.6, 0, -0.35], rEl: [-0.25, 0, 0], lSh: [0.1, 0, 0.75], lEl: [-1.6, 0, -0.5] };
const IDEA = { rSh: [-2.75, 0, -0.15], rEl: [-0.1, 0, 0], lSh: [0.05, 0, 0.2], lEl: [-0.3, 0, 0] };
const UPFILM = { ...FILM, head: [-0.45, 0, 0], spine: [-0.12, 0, 0] };
const CF = ['scared', 'shock', 'surprised', 'worried', 'scared', 'shock'];
const HF = ['happy', 'grin', 'smirk', 'neutral', 'happy', 'surprised'];
// onlookers behind the rope, facing the whale; area [x0, z0, x1, z1]
function crowd(scene, n, { area = [-12, 14.2, 12, 18.5], seed = 4, keep = [[H[0], H[2], 1.3]], kids = true } = {}) {
  let a = seed * 7919 + 13; const r = () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646;
  const out = []; let tries = 0;
  while (out.length < n && tries++ < n * 40) {
    const x = area[0] + r() * (area[2] - area[0]), z = area[1] + r() * (area[3] - area[1]);
    if (keep.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr) || out.some(o => Math.hypot(o.x - x, o.z - z) < 1.1)) continue;
    const i = out.length + seed, v = onlooker(i, 'neutral', { kid: kids && i % 7 === 3 }); v.root.position.set(x, 0, z); v.root.rotation.y = Math.PI + (r() - 0.5) * 0.7; scene.add(v.root);
    out.push({ v, x, z, i, sd: r() * 5, ry: v.root.rotation.y });
  }
  return out;
}
// everyone in the crowd does track(o, k) at time t
const crowdAct = (C, t, track) => C.forEach((o, k) => o.v.act(t, track(o, k), { seed: k, idle: true }));
const panic = (o, k) => [[0, CF[k % 6], k % 3 ? POSES.cower : POSES.shockHands], [0.7 + (k % 4) * 0.3, CF[(k + 2) % 6], k % 2 ? POSES.shockHands : POSES.cower]];
const watching = (o, k) => [[0, HF[k % 6], [POSES.stand, POSES.armsCrossed, POSES.point, POSES.hipsHands, POSES.stand, POSES.think][k % 6]]];
const lookingUp = (o, k) => [[0, ['shock', 'surprised', 'scared'][k % 3], { ...LOOKUP, ...(k % 3 === 1 ? { lSh: [-0.3, 0, 2.6], rSh: [-0.3, 0, -2.6], lEl: [-0.4, 0, 1.9], rEl: [-0.4, 0, -1.9] } : {}) }]];
// the place: the beach, the rope line, gulls; whale: 'whole' | 'remains' | null
function shore(scene, { whale: wk = 'whole', rope = true, birdsOn = true, car = true } = {}) {
  beach(scene);
  let W = null; if (wk === 'whole') { W = whale(); scene.add(W); } else if (wk === 'remains') { W = whaleRemains(); scene.add(W); }
  if (rope) scene.add(ropeLine(-14, 14, 13));
  if (birdsOn) gulls(scene, { n: 6, center: [0, 8, 2], r: 7 });
  let C = null; if (car) { C = car70(); C.position.set(10, 0, 23); C.rotation.y = Math.PI / 2; scene.add(C); }
  const sign = signpost(['FLORENCE', 'OREGON'], { bg: '#f2ead0', fg: '#2a4a2a' }); sign.position.set(-9, 0, 12.4); sign.rotation.y = 0.2; scene.add(sign);
  return { W, C };
}
// the hook scene (used by the first and the last shot, so the loop matches)
function hookScene(makeStage) {
  const scene = stage(makeStage, 26); shore(scene, { whale: 'remains' });
  const C = crowd(scene, 14, { area: [-2.5, 14.0, 8.5, 20], seed: 4 });
  const hero = newsman('shock'); hero.root.position.set(...H); hero.root.rotation.y = Math.PI; scene.add(hero.root);
  const rain = meatRain(70, { area: [-5, 8, 11, 21], h: 18, T: 4, seed: 5, size: 0.42 }); scene.add(rain);
  const big = chunk(0.55, 99); scene.add(big);
  const bigAt = (t, tl = 0.55) => { const u = t - tl; if (u < 0) { big.visible = u > -0.95; big.position.set(2.0, Math.max(0.2, 0.2 + 0.5 * 14 * u * u), 13.9); big.rotation.set(u * 5, u * 3, 0); big.scale.setScalar(1); }
    else { big.visible = true; big.position.set(2.0, 0.17, 13.9); big.rotation.set(0, 1, 0); const k = Math.min(1, u * 8); big.scale.set(1 + 0.35 * k, 1 - 0.5 * k, 1 + 0.35 * k); } };
  return { scene, C, hero, rain, bigAt };
}

// ============ 1: The American government once blew up a dead whale… (THE HOOK: the newsman filming as whale meat rains down) ============
function s1({ makeStage }) {
  const { scene, C, hero, rain, bigAt } = hookScene(makeStage);
  const c = cam(32);
  return { scene, camera: c, update(t) {
    rain.update(t); bigAt(t); crowdAct(C, t, panic);
    hero.hold(t < 1.8 ? 'eye' : 'hand');
    hero.act(t, [[0, 'shock', FILM], [0.55, 'scared', DUCK], [1.25, 'surprised', DUCK], [1.8, 'shock', LOOKUP], [2.7, 'scared', POSES.cower]], { idle: false });
    const m = moves.reframe(t, { target: hero.j.head, every: 0.9, angles: HOOK_A }); move(c, m);
    return { dof: m.dof };
  } };
}
// ============ 1b: and it started raining whale meat on people (low, in front of the crowd, meat falling on them) ============
function s1b({ makeStage }) {
  const { scene, C, hero, rain, bigAt } = hookScene(makeStage);
  const c = cam(38);
  return { scene, camera: c, update(t) {
    rain.update(t + 3.28); bigAt(t + 3.28); crowdAct(C, t + 1, panic);
    hero.hold('hand'); hero.act(t, [[0, 'scared', POSES.cower], [1.4, 'shock', LOOKUP]], { idle: false });
    move(c, moves.drift(t, { pos: [1.0, 1.1, 8.4], look: [3.0, 1.7, 16], push: -0.12, sway: 0.12 }));
    return {};
  } };
}
// ============ 2a: In 1970, an eight-ton dead whale (whip back in time: the whole whale, a big 1970, then 8 TONS) ============
function s2a({ makeStage }) {
  const scene = stage(makeStage, 34); shore(scene, { rope: false });
  const txt = bigText('1970', { h: 2.6 }); txt.position.set(0, 7.2, 0); scene.add(txt);
  const c = cam(40);
  return { scene, camera: c, update(t) {
    txt.userData.set(t < 1.3 ? '1970' : '8 TONS'); const pop = t < 1.3 ? easeOut(range(t, 0, 0.25)) : easeOut(range(t, 1.3, 1.5)); txt.scale.setScalar(0.4 + 0.6 * pop);
    move(c, moves.orbit(t, { target: [0, 2.6, 0], r: 24, r2: 17, h: 9, h2: 4.5, a0: 0.75, a1: 0.25, T: 2.28 }));
    txt.lookAt(c.position);
    return {};
  } };
}
// ============ 2b: whale washed up on a beach in Oregon (low on the X eye, a gull pecking, waves behind) ============
function s2b({ makeStage }) {
  const scene = stage(makeStage, 20); shore(scene, { rope: false });
  const g = gull({ s: 1.6 }); g.position.set(4.6, 3.02, 0.6); g.rotation.y = -1.2; scene.add(g);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    g.rotation.x = Math.max(0, Math.sin(t * 6)) * 0.6; g.userData.flap(t > 1.2 && t < 1.6 ? Math.sin(t * 20) * 0.5 : 0.05);
    move(c, moves.drift(t, { pos: [9.5, 1.8, 10.5], look: [3.2, 1.9, 0.5], push: 0.35, sway: 0.1 }));
    return {};
  } };
}
// ============ 3a: The smell was terrible (the newsman holding his nose, stink lines rising off the whale behind him) ============
function s3a({ makeStage }) {
  const scene = stage(makeStage, 20); const { W } = shore(scene, { rope: false, car: false });
  stink(scene, { at: [0, 2.2, 0.5], n: 9, spread: 9, h: 4 });
  const hero = newsman('sad'); hero.root.position.set(4, 0, 6); hero.root.rotation.y = 0.25; scene.add(hero.root);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    W.userData.puff(0.5 + Math.sin(t * 3) * 0.5); hero.hold('left');
    hero.act(t, [[0, 'sad', NOSE], [0.8, 'annoyed', NOSE], [1.25, 'angry', { ...NOSE, spine: [0.15, 0, 0] }]], { idle: false });
    move(c, moves.talk(t, { head: hero.j.head, body: hero.root, side: -1, dist: 2.6, fov: 36 }));
    return {};
  } };
}
// ============ 3b: and officials needed to get rid of it (two officials in hard hats staring at the whale) ============
function s3b({ makeStage }) {
  const scene = stage(makeStage, 20); shore(scene, { rope: false, car: false });
  stink(scene, { at: [0, 2.2, 0.5], n: 9, spread: 9, h: 4 });
  const boss = official(0, 'worried'), wk = official(1, 'sad'); boss.root.position.set(6.2, 0, 4.2); boss.root.rotation.y = -0.7; wk.root.position.set(7.6, 0, 5.4); wk.root.rotation.y = -0.9; scene.add(boss.root, wk.root);
  const eye = new THREE.Vector3(3, 1.8, 1.4), c = cam(36);
  return { scene, camera: c, update(t) {
    boss.act(t, [[0, 'worried', POSES.hipsHands], [0.9, 'annoyed', POSES.hipsHands]], { lookAt: eye });
    wk.act(t, [[0, 'sad', NOSE], [1.0, 'angry', POSES.facepalm]], { lookAt: eye });
    const f = frameOn([boss.root, wk.root], { dir: [0.7, 0.16, 1], pad: 1.0, fov: 36 });
    move(c, moves.drift(t, { pos: f.pos, look: f.look, push: 0.3, sway: 0.08 }));
    return {};
  } };
}
// ============ 4: So someone had a brilliant idea. (the boss thinking, then a lightbulb pops on over his hard hat) ============
function s4({ makeStage }) {
  const scene = stage(makeStage, 16); shore(scene, { rope: false, car: false });
  const boss = official(0, 'confused'); boss.root.position.set(6.2, 0, 4.2); boss.root.rotation.y = 0.35; scene.add(boss.root);
  const bulb = lightbulb(); scene.add(bulb); const glow = glowSprite(0xffe070, 1.6); scene.add(glow);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    boss.act(t, [[0, 'confused', POSES.think], [0.95, 'grin', IDEA, { hands: { r: 'point' } }], [1.5, 'smug', IDEA, { hands: { r: 'point' } }]], { idle: false });
    const k = easeOut(range(t, 0.9, 1.05)), h = hp(boss); bulb.position.set(h.x, h.y + 0.62, h.z); bulb.userData.on(k); bulb.scale.setScalar(0.6 + 0.5 * k + Math.sin(range(t, 0.9, 1.3) * Math.PI) * 0.25);
    glow.position.copy(bulb.position).add(V(0, 0.2, 0)); glow.material.opacity = k * 0.8; glow.visible = k > 0.01;
    move(c, moves.talk(t, { head: boss.j.head, body: boss.root, side: 1, dist: 3.4, h: 0.2, fov: 36 }));
    return { bloom: 0.4 * k };
  } };
}
// ============ 5: Why not blow it up with dynamite? (the boss holds up a bundle of dynamite, low angle; crates by him) ============
function s5({ makeStage }) {
  const scene = stage(makeStage, 16); shore(scene, { rope: false, car: false });
  const boss = official(0, 'smug'), wk = official(2, 'shock'); boss.root.position.set(6.2, 0, 4.2); boss.root.rotation.y = 0.35; wk.root.position.set(4.6, 0, 3.2); wk.root.rotation.y = 0.8; scene.add(boss.root, wk.root);
  const dy = dynamite(); boss.j.rWr.add(dy); dy.position.set(0, -0.12, 0.03); dy.rotation.x = Math.PI;
  for (let i = 0; i < 3; i++) { const cr = dynamiteCrate(); cr.position.set(7.2 + (i % 2) * 0.1, i * 0.46, 4.9); cr.rotation.y = 0.3 + i * 0.1; scene.add(cr); }
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    boss.act(t, [[0, 'smug', HOLDUP, { speak: true, hands: { r: 'grip' } }], [1.3, 'laugh', HOLDUP, { speak: true, hands: { r: 'grip' } }]], { T, words: WORDS });
    wk.act(t, [[0, 'shock', POSES.shockHands], [1.2, 'scared', POSES.cower]], { lookAt: boss.j.head });
    const f = frameOn([boss.root, dy], { dir: [0.35, -0.08, 1], pad: 1.1, fov: 36 });
    move(c, moves.drift(t, { pos: f.pos, look: f.look, push: 0.4, sway: 0.06 }));
    return {};
  } };
}
// crates along the whale's near side (z + 1.95), the far side and by the head: 20 cases (half a ton)
const CRATES = Array.from({ length: 20 }, (_, i) => i < 12 ? [-5.5 + i, 1.95, 0.1 * (i % 3)] : i < 18 ? [-4.5 + (i - 12) * 1.6, -1.95, 0.2] : [[6.6, 0.5, 1.4], [6.4, -0.6, 1.7]][i - 18]);
function crates(scene) { return CRATES.map(([x, z, r]) => { const c = dynamiteCrate(); c.position.set(x, 0, z); c.rotation.y = r; scene.add(c); return c; }); }
// ============ 6a: They placed a massive amount of explosives (a worker carries a crate down the line of crates) ============
function s6a({ makeStage }) {
  const scene = stage(makeStage, 20); shore(scene, { rope: false, car: false });
  const K = crates(scene); const wk = official(1, 'proud'); wk.root.rotation.y = -Math.PI / 2; scene.add(wk.root);
  const held = dynamiteCrate(); scene.add(held);
  const c = cam(36);
  return { scene, camera: c, update(t) {
    K.forEach((k, i) => k.visible = i < 8 + Math.floor(t * 3));
    const x = 7.5 - t * 1.3; wk.root.position.set(x, 0, 3.0);
    wk.act(t, [[0, 'proud', u => ({ ...walkPose(u, 1.6, 0.8), ...CARRY })], [0.8, 'happy', u => ({ ...walkPose(u, 1.6, 0.8), ...CARRY })]], { idle: false });
    held.position.set(x - 0.55, 0.95 + Math.abs(Math.sin(t * 1.6 * Math.PI)) * 0.03, 3.0); held.rotation.y = Math.PI / 2;
    move(c, moves.dolly(t, { from: [11, 1.5, 7.5], to: [8.5, 1.3, 7.2], look: [6, 1, 2.5], lookTo: [4, 1, 2.2], T: 1.46 }));
    return {};
  } };
}
// ============ 6b: amount of explosives around the whale (top-down: crates ring the whale, a counter counts to 1,000 LBS) ============
function s6b({ makeStage }) {
  const scene = stage(makeStage, 30); shore(scene, { rope: false, car: false, birdsOn: false });
  crates(scene); const txt = bigText('0 LBS', { h: 1.9 }); txt.rotation.x = -Math.PI / 2; txt.position.set(0, 0.2, -3.4); scene.add(txt);
  const c = cam(40);
  return { scene, camera: c, update(t) {
    const n = Math.round(easeOut(range(t, 0.05, 1.0)) * 1000); txt.userData.set((n >= 1000 ? '1,000' : String(n)) + ' LBS');
    move(c, moves.topDown(t, { target: [0, 0, 0.6], h: 19, spin: 0.08, lower: 1.2, fov: 40 }));
    return {};
  } };
}
// ============ 7: People gathered at a distance to watch. (from behind the crowd at the rope line; the newsman filming in front) ============
function s7({ makeStage }) {
  const scene = stage(makeStage, 34); shore(scene);
  crates(scene); const C = crowd(scene, 18, { seed: 9 });
  const hero = newsman('neutral'); hero.root.position.set(...H); hero.root.rotation.y = Math.PI; scene.add(hero.root);
  const c = cam(38);
  return { scene, camera: c, update(t) {
    crowdAct(C, t, watching); hero.hold('eye'); hero.act(t, [[0, 'neutral', FILM]]);
    move(c, moves.dolly(t, { from: [-5, 3.2, 25], to: [-3.6, 2.6, 22.5], look: [2, 0.8, 3], T: 2.08 }));
    return {};
  } };
}
// ============ 7b: Then… (hands slam the plunger down) ============
function s7b({ makeStage }) {
  const scene = stage(makeStage, 10); shore(scene, { birdsOn: false });
  const P = plunger(); P.position.set(-4, 0, 13.6); P.rotation.y = 0.5; scene.add(P);
  const hands = ['l', 'r'].map(sd => { const h = makeHand({ side: sd, color: 0xf2c9a5, sleeve: 0x5a6a7a }); h.pose('grip'); scene.add(h); return h; });
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const k = easeIn(range(t, 0.12, 0.3)); P.userData.press(k);
    const hd = P.userData.handle; P.updateMatrixWorld(true);
    hands.forEach((h, i) => { const p = hd.localToWorld(V((i ? 1 : -1) * 0.12, 0.22, 0)); h.position.copy(p); h.rotation.set(Math.PI * 0.9, 0.5, 0); });
    move(c, moves.macro(t, { target: P.localToWorld(V(0, 0.3, 0)), dir: [0.5, 0.35, 1], dist: 1.3, push: 0.4 }), { shakeAmp: t > 0.3 ? 0.03 : 0, t });
    return { dof: { focus: 1.2, aperture: 0.015, maxblur: 0.01 } };
  } };
}
// ============ 8: BOOM! (flash: the whale blows apart, a fireball, chunks fly) ============
function s8({ makeStage }) {
  const scene = stage(makeStage, 34); const { W } = shore(scene); const Rm = whaleRemains(); scene.add(Rm);
  const K = crates(scene); const B = blast({ at: [0, 1.8, 0], scale: 1.7 }); scene.add(B);
  const M = meatBurst(90, { origin: [0, 1.8, 0], speed: 9, up: 24, bias: [0, 0, 0.25], big: 4 }); scene.add(M);
  const C = crowd(scene, 6, { area: [-6, 14.5, 8, 16.5], seed: 12 });
  const c = cam(42);
  return { scene, camera: c, update(t) {
    const b = t - 0.05; W.visible = b < 0.02; K.forEach(k => k.visible = b < 0); Rm.visible = b >= 0.02; B.update(b); M.update(Math.max(0, b)); crowdAct(C, t, panic);
    move(c, moves.dolly(t, { from: [3, 2.0, 19], to: [3, 2.4, 18], look: [0, 4, 0], lookTo: [0, 6.5, 0], T: 1.2 }), { shakeAmp: b > 0 ? 0.15 * Math.max(0, 1 - b) : 0, t });
    return { exposure: 1 + (b > 0 ? Math.max(0, 0.6 - b * 2) : 0) };
  } };
}
// ============ 9a: But instead of disappearing, enormous chunks of whale flesh (riding up with the chunks into the sky) ============
function s9a({ makeStage }) {
  const scene = stage(makeStage, 34); shore(scene, { whale: 'remains' });
  smoke(scene, { at: [0, 1.5, 0], n: 12, size: 1.6, height: 8, color: 0x8a8078 });
  const M = meatBurst(90, { origin: [0, 1.8, 0], speed: 9, up: 24, bias: [0, 0, 0.25], big: 4 }); scene.add(M);
  const c = cam(42);
  return { scene, camera: c, update(t) {
    const tt = 0.55 + t * 0.42; M.update(tt);
    const y = 4 + easeInOut(t / 2.9) * 13;
    move(c, { pos: [10, y, 17 + t * 0.5], look: [0, y + 2.5, 2] }, { shakeAmp: 0.03, t });
    return {};
  } };
}
// ============ 9b: flew through the sky (the crowd looks up as the chunks come down on them) ============
function s9b({ makeStage }) {
  const scene = stage(makeStage, 26); shore(scene, { whale: 'remains' });
  const C = crowd(scene, 14, { area: [-2.5, 14.0, 8.5, 20], seed: 4 });
  const hero = newsman('shock'); hero.root.position.set(...H); hero.root.rotation.y = Math.PI; scene.add(hero.root);
  const rain = meatRain(40, { area: [-6, 9, 10, 20], h: 22, T: 2, seed: 8, size: 0.45, pre: 0.2 }); scene.add(rain);
  const c = cam(42);
  return { scene, camera: c, update(t) {
    rain.update(t - 0.4); crowdAct(C, t, lookingUp); hero.hold('eye'); hero.act(t, [[0, 'shock', UPFILM], [0.9, 'scared', UPFILM]], { idle: false });
    move(c, moves.drift(t, { pos: [1.4, 1.1, 9.6], look: [2.6, 2.3, 16], push: -0.25, sway: 0.08 }));
    return {};
  } };
}
// the car scene: the 1970s sedan parked behind the crowd; a giant chunk lands on the roof at global 31.0
const CAR = [10, 0, 23], LAND = 31.0, BIG = 1.5;
function carScene(makeStage) {
  const scene = stage(makeStage, 20); const { C } = shore(scene, { whale: 'remains', birdsOn: true });
  const big = chunk(BIG, 77); big.userData.tag = 'bigchunk'; scene.add(big);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(1.6, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false })); sh.rotation.x = -Math.PI / 2; scene.add(sh);
  const owner = onlooker(2, 'neutral'); owner.root.position.set(7.4, 0, 24.6); owner.root.rotation.y = 1.9; scene.add(owner.root);
  const at = T => { const u = T - LAND, k = easeOut(range(u, 0, 0.14)); C.userData.crush(k); const roof = C.userData.roofY();
    if (u < 0) { big.position.set(CAR[0] + u * 1.5, roof + BIG * 0.45 + 0.5 * 14 * u * u, CAR[2]); big.rotation.set(u * 2, u * 1.5, 0); big.scale.setScalar(1); }
    else { big.position.set(CAR[0], roof + BIG * 0.35, CAR[2]); big.rotation.set(0, 0, 0); const q = Math.min(1, u * 7); big.scale.set(1 + 0.2 * q, 1 - 0.3 * q, 1 + 0.2 * q); }
    const hgt = clamp(1 - (big.position.y - roof) / 14); sh.position.set(CAR[0], roof + 0.03, CAR[2]); sh.material.opacity = 0.55 * hgt; sh.scale.setScalar(0.5 + 0.6 * hgt); };
  return { scene, C, big, owner, at };
}
// ============ 10a: One giant piece even (the parked car, a shadow growing on it, a huge chunk coming down) ============
function s10a({ makeStage }) {
  const { scene, owner, at } = carScene(makeStage);
  const c = cam(40);
  return { scene, camera: c, update(t, T) {
    at(T); owner.act(t, [[0, 'confused', LOOKUP], [0.6, 'shock', POSES.point]], { idle: false });
    move(c, moves.dolly(t, { from: [3.0, 1.3, 31], to: [3.6, 1.4, 30.2], look: [9.5, 2.4, 23], lookTo: [9.5, 3.4, 23], T: 1.26 }));
    return {};
  } };
}
// ============ 10b: crushed a parked car (CRUNCH: the roof caves in) ============
function s10b({ makeStage }) {
  const { scene, owner, at } = carScene(makeStage);
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    at(T); owner.act(t, [[0, 'shock', POSES.shockHands], [0.9, 'sad', POSES.facepalm]], { idle: false });
    move(c, moves.drift(t, { pos: [14.5, 1.0, 27.5], look: [10, 1.2, 23], push: 0.25, sway: 0.05 }), { shakeAmp: T > LAND && T < LAND + 0.5 ? 0.12 : 0, t });
    return {};
  } };
}
// ============ 11: And the worst part? (glitch: the newsman lowers his camera, chunks all round him) ============
function s11({ makeStage }) {
  const scene = stage(makeStage, 20); shore(scene, { whale: 'remains' });
  scene.add(meatField(90, { area: [-8, 4, 10, 14], seed: 3, keep: [[2, 9, 1.4]] })); smoke(scene, { at: [1, 1.5, 0], n: 14, size: 1.4, height: 8, color: 0x8a8078 });
  const hero = newsman('worried'); hero.root.position.set(2, 0, 9); hero.root.rotation.y = 0.15; scene.add(hero.root);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    hero.hold('hand'); hero.act(t, [[0, 'worried', POSES.stand], [0.55, 'confused', POSES.shrug]], { idle: false });
    move(c, moves.talk(t, { head: hero.j.head, body: hero.root, side: 1, dist: 2.2, fov: 36 }));
    return {};
  } };
}
// ============ 12: Much of the whale was still lying on the beach. (the remains, smoking; gulls pecking; officials puzzled) ============
function s12({ makeStage }) {
  const scene = stage(makeStage, 26); shore(scene, { whale: 'remains' });
  scene.add(meatField(70, { area: [-12, -6, 14, 10], seed: 5, keep: [[0, 0, 7]] })); smoke(scene, { at: [0.5, 1.6, 0], n: 16, size: 1.5, height: 9, color: 0x8a8078 });
  const G = [[-1, 2.6, 1.2], [-4, 2.4, 0.6], [2.2, 0.1, 3.2]].map(([x, y, z], i) => { const g = gull({ s: 1.5 }); g.position.set(x, y, z); g.rotation.y = i * 2; scene.add(g); return g; });
  const boss = official(0, 'confused'), wk = official(1, 'sad'); boss.root.position.set(5.2, 0, 4.4); boss.root.rotation.y = -0.6; wk.root.position.set(6.6, 0, 3.4); wk.root.rotation.y = -1.0; scene.add(boss.root, wk.root);
  const c = cam(38);
  return { scene, camera: c, update(t) {
    G.forEach((g, i) => { g.rotation.x = Math.max(0, Math.sin(t * 5 + i * 2)) * 0.7; g.userData.flap(0.05); });
    boss.act(t, [[0, 'confused', POSES.think], [1.3, 'sad', POSES.facepalm]], { lookAt: V(0, 1.2, 0) });
    wk.act(t, [[0, 'sad', POSES.shrug], [1.1, 'annoyed', POSES.hipsHands]], { lookAt: V(0, 1.2, 0) });
    move(c, moves.crane(t, { target: [1.5, 1.2, 1], from: [8, 1.2, 11], to: [10.5, 6, 15], T: 2.56 }));
    return {};
  } };
}
// ============ 13a: They had turned one dead whale (a big "1 WHALE" over the remains) ============
function s13a({ makeStage }) {
  const scene = stage(makeStage, 30); shore(scene, { whale: 'remains' });
  scene.add(meatField(160, { area: [-20, -8, 22, 22], seed: 6, keep: [[0, 0, 6]] }));
  const txt = bigText('1 WHALE', { h: 1.5 }); txt.position.set(0, 5.8, 0.5); scene.add(txt);
  const c = cam(40);
  return { scene, camera: c, update(t) {
    txt.scale.setScalar(0.4 + 0.6 * easeOut(range(t, 0.6, 0.85)));
    move(c, moves.dolly(t, { from: [2, 5, 17], to: [1, 6.5, 14.5], look: [0, 3, 0], T: 1.88 })); txt.lookAt(c.position);
    return {};
  } };
}
// ============ 13b: into thousands of disgusting problems (top-down: the beach covered in chunks, a counter racing up) ============
function s13b({ makeStage }) {
  const scene = stage(makeStage, 40); shore(scene, { whale: 'remains', birdsOn: false });
  scene.add(meatField(380, { area: [-26, -9, 28, 30], seed: 7, keep: [[0, 0, 5]] }));
  const txt = bigText('1', { h: 4.4 }); txt.rotation.x = -Math.PI / 2; txt.position.set(0, 0.3, 9); scene.add(txt);
  const P = [0, 1, 2, 3].map(i => { const p = onlooker(i + 1, 'sad'); scene.add(p.root); return p; });
  const c = cam(42);
  return { scene, camera: c, update(t) {
    const k = easeInOut(range(t, 0.1, 1.9)), n = Math.round(1 + k * 999); txt.userData.set(t > 2.0 ? '1,000s' : n.toLocaleString('en-US'));
    P.forEach((p, i) => { p.root.position.set(-8 + i * 5 + t * 0.6, 0, 4 + i * 4); p.root.rotation.y = Math.PI / 2; p.act(t, [[0, ['sad', 'annoyed', 'worried', 'angry'][i], u => walkPose(u + i, 1.4, 0.7)]], { idle: false }); });
    move(c, moves.topDown(t, { target: [0, 0, 9], h: 14, spin: 0.05, lower: -4, fov: 44 }));
    return {};
  } };
}
// ============ 14: And the entire disaster was caught on camera. (close on the film camera, then the hook's framing as the meat starts falling again: loop) ============
function s14({ makeStage }) {
  const { scene, C, hero, rain, bigAt } = hookScene(makeStage);
  const end = DURATION - 41.08, c = cam(32);
  return { scene, camera: c, update(t) {
    const u = t - end; rain.update(u); bigAt(u); crowdAct(C, t, (o, k) => [[0, HF[k % 6], POSES.stand], [end - 0.4, CF[k % 6], POSES.shockHands]]);
    hero.hold('eye'); hero.act(t, [[0, 'proud', FILM], [1.1, 'smirk', FILM], [end - 0.35, 'shock', FILM]], { idle: false });
    if (t < 1.9) { const m = moves.macro(t, { target: hero.cam, dir: [0.6, 0.2, -1], dist: 1.5, push: 0.2 }); move(c, m); return { dof: m.dof }; }
    const m = moves.reframe(clamp(end - t, 0, 0.85), { target: hero.j.head, every: 0.9, angles: HOOK_A }); move(c, m); return { dof: m.dof };
  } };
}

export const SHOTS = [
  { start: 0.00, end: 3.28, build: lit(s1, 'beach'), hook: true, qaIgnore: ['person2', 'person5', 'person6', 'person7', 'person10', 'person11', 'person13', 'person15', 'filmcam1'], impacts: [[0.55, 0.5]] },
  { start: 3.28, end: 6.20, build: lit(s1b, 'beach') },
  { start: 6.20, end: 8.48, build: lit(s2a, 'beach'), in: 'whip' },
  { start: 8.48, end: 10.68, build: lit(s2b, 'beach') },
  { start: 10.68, end: 12.24, build: lit(s3a, 'beach') },
  { start: 12.24, end: 14.04, build: lit(s3b, 'beach') },
  { start: 14.04, end: 16.04, build: lit(s4, 'beach') },
  { start: 16.04, end: 18.44, build: lit(s5, 'beach') },
  { start: 18.44, end: 19.90, build: lit(s6a, 'beach') },
  { start: 19.90, end: 21.48, build: lit(s6b, 'beach') },
  { start: 21.48, end: 23.56, build: lit(s7, 'beach'), qaIgnore: ['person15'] },
  { start: 23.56, end: 24.14, build: lit(s7b, 'beach') },
  { start: 24.14, end: 25.04, build: lit(s8, 'beach'), in: 'flash', impacts: [[0.06, 1.0]], shake: 2, ramp: [[0.12, 0.75, 0.35]] },
  { start: 25.04, end: 27.92, build: lit(s9a, 'beach'), qaIgnore: ['no'] },
  { start: 27.92, end: 29.64, build: lit(s9b, 'beach'), qaIgnore: ['person13'] },
  { start: 29.64, end: 30.90, build: lit(s10a, 'beach') },
  { start: 30.90, end: 32.76, build: lit(s10b, 'beach'), impacts: [[0.1, 0.9]] },
  { start: 32.76, end: 34.04, build: lit(s11, 'beach'), in: 'glitch', qaIgnore: ['filmcam1', 'person15'] },
  { start: 34.04, end: 36.60, build: lit(s12, 'beach'), qaIgnore: ['person2'] },
  { start: 36.60, end: 38.48, build: lit(s13a, 'beach') },
  { start: 38.48, end: 41.08, build: lit(s13b, 'beach'), qaIgnore: ['person1', 'person2', 'person3', 'person4'] },
  { start: 41.08, end: DURATION + 1, build: lit(s14, 'beach'), in: 'whip', loop: true, qaIgnore: ['person5', 'person7', 'person11', 'person15'] },
];
