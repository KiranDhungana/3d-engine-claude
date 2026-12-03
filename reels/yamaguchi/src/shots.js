import * as THREE from 'three';
import { V, cam, place, shake, kf, range, easeOut, easeInOut, clamp, moves, move, frameOn, HOOK_ANGLES } from './anim.js';
import { LOOKS, lit, stage, studioFloor, hill } from './lib.js';
import { makeStick, POSES, walkPose } from './stick.js';
import { loadPeople, makePerson } from './person.js';
import { actor, ACTS } from './perform.js';
import { take, TOOLS } from './grips.js';      // things held in a hand: take(s, 'r', 'mug'), then armR: { tip: V(...) } in a beat
import { depthSun, shaft } from './soft.js';
import { lampLight, windowLight, haze } from './light.js';      // film light on faces is automatic; looks: warmRoom coldRoom tense nightRoom candle office hospital sunny overcast snowDay storm2 sunset moon
import { makeHand } from './hands.js';
import { accessorize } from './accessories.js';
import { dressRoom, dressDesk, dressOutdoor, extras, dust, embers, smoke, birds } from './dressing.js';
import { WORDS } from './words.js';
import { std, bx, town, hills, mushroom, blastLight, shockRing, debris, dustWall, steamTrain, rails, carriage, office, calendar, bandage, certificate, signboard, bigText } from './yama.js';
import { bomber, glasses } from './things.js';

// the realistic cast (only the people this video uses): organizer anna maya ken joe walt kid
const CAST = await loadPeople('yama', 'boss');
// This man survived two nuclear bombs… three days apart.
export const CAPTIONS = [
  [0.00, 'This man survived'],
  [1.36, 'two nuclear bombs…'],
  [3.12, 'three days apart'],
  [4.48, 'In August 1945'],
  [6.00, 'a Japanese engineer'],
  [7.12, 'named Tsutomu Yamaguchi'],
  [8.88, 'was on a business'],
  [9.52, 'trip in Hiroshima'],
  [11.04, 'Suddenly'],
  [11.76, 'an American atomic'],
  [13.04, 'bomb exploded over'],
  [14.24, 'the city'],
  [15.20, 'Buildings were destroyed'],
  [16.80, 'thousands of people'],
  [17.76, 'were killed'],
  [18.32, 'and Yamaguchi suffered'],
  [19.44, 'serious burns'],
  [20.88, 'But somehow'],
  [21.84, 'he survived'],
  [23.60, 'Injured and exhausted'],
  [24.88, 'he boarded a train'],
  [25.84, 'back to his'],
  [26.32, 'hometown'],
  [26.96, 'Nagasaki'],
  [28.56, 'Three days after'],
  [29.36, 'the first explosion'],
  [30.64, 'he returned to work'],
  [32.24, 'He was telling'],
  [32.80, 'his boss what'],
  [33.44, 'had happened'],
  [33.84, 'in Hiroshima…'],
  [35.04, 'When suddenly… ANOTHER'],
  [37.44, 'ATOMIC BOMB EXPLODED'],
  [39.44, 'This time'],
  [39.92, 'over Nagasaki'],
  [41.52, 'And unbelievably'],
  [42.96, 'he survived AGAIN'],
  [44.96, 'Yamaguchi lived until'],
  [46.24, '2010'],
  [46.96, 'dying at the age'],
  [47.68, 'of 93'],
  [48.88, 'He became the only'],
  [49.84, 'person officially recognized'],
  [51.28, 'by Japan as a'],
  [52.24, 'survivor of both'],
  [53.20, 'atomic bombings'],
  [54.80, 'One man'],
  [55.84, 'Two nuclear explosions'],
  [57.60, 'And a story'],
  [58.16, 'almost impossible to believe', 60.04],
];
export const DURATION = 60.24;
export const FADES = [];

// ---------- this video's looks, helpers and places ----------
const PI = Math.PI, W3 = () => new THREE.Vector3();
LOOKS.hiro = { ...LOOKS.sunny, stage: { ...LOOKS.sunny.stage, sunDir: [-5, 7, 6], fog: [0xdfe6ea, 40, 160], sky: { top: 0x4f8ed0, mid: 0x9cc8ee, horizon: 0xf0f0ea, floorC: 0xc8bca8 } } };
LOOKS.ash = { ...LOOKS.storm2, stage: { ...LOOKS.storm2.stage, sunDir: [-6, 4, 5], sun: 1.2, sunColor: 0xffc890, hemiSky: 0xa89884, hemiGround: 0x5a5044, sky: { top: 0x5a4c40, mid: 0x8a7462, horizon: 0xb89c7c, floorC: 0x8a7a66 }, fog: [0xa08a70, 6, 70] } };
LOOKS.dusk = { ...LOOKS.sunset };
LOOKS.harbour = { ...LOOKS.sunny, stage: { ...LOOKS.sunny.stage, sunDir: [6, 7, 6], fog: [0xdae6ee, 40, 160] } };
const give = (p, seed, o = {}) => { p.A = actor(p, { seed, ...o }); p.root.updateMatrixWorld(true); p.f0 = p.root.worldToLocal(p.face.getWorldPosition(W3())); p.play = (t, b, opt) => p.A.play(t, b, opt); return p; };
const hp = s => { s.root.updateMatrixWorld(true); const f = s.face.getWorldPosition(W3()); if (s.f0) f.lerp(s.root.localToWorld(s.f0.clone()), 0.5); return f.toArray(); };
// the hero (one man, the same outfit hook to end); o.hurt adds the bandages (after Hiroshima)
function yama(scene, pos = [0, 0, 0], ry = 0, o = {}) { const H = give(makePerson(CAST.yama, { face: o.face || 'neutral' }), o.seed ?? 1, { mirror: !!o.mirror }); H.root.position.set(...pos); H.root.rotation.y = ry; scene.add(H.root); if (o.hurt) bandage(H); return H; }
function boss(scene, pos, ry = 0, seed = 7) { const B = give(makePerson(CAST.boss, { face: 'neutral' }), seed, { mirror: true }); B.root.position.set(...pos); B.root.rotation.y = ry; scene.add(B.root); B.j.head.add(glasses()); return B; }
const BLAST = [-5, 0, -62], AIR = [-5, 24, -62];
// Hiroshima street (morning). The bomb bursts high over BLAST; u = seconds since the burst (u < 0: before)
function hiroshima(makeStage, o = {}) {
  const scene = stage(makeStage, o.sun ?? 8); depthSun(scene, { at: o.at || [0, 1, 0], size: o.size || 5 }); const TG = new THREE.Group(); TG.rotation.y = PI / 2; scene.add(TG); const T = town(TG, { seed: 3, zs: 5.5 }); hills(scene, { at: [0, -2, -75], color: 0x6f7c66 });
  const M = mushroom({ H: 34 }); M.position.set(...BLAST); scene.add(M); const L = blastLight(scene, { at: AIR, size: 46 }); const ring = shockRing(scene, { at: BLAST, speed: 26 });
  return { scene, T, M, L, ring, set: u => { M.set(u); ring.set(u); return L.set(u); } };
}

// ============ 1a: This man survived two nuclear bombs… (HOOK: the flash already behind him; he shields, staggers) ============
function s1a({ makeStage }) {
  const P = hiroshima(makeStage), { scene } = P; const H = yama(scene, [0, 0, 1], 0.25, { face: 'panic' }); const D = debris(scene, { box: [-5, 0.3, -12, 5, 3.5, -2], n: 50, dir: [0.15, 0.1, 1], speed: 9 }); const W = dustWall(scene, { from: [-1, 0, -34], to: [0, 0, 8], w: 14, h: 5, speed: 12 });
  const c = cam(32);
  return { scene, camera: c, update(t, T) {
    const u = t + 0.55, a = P.set(u); D.set(t - 0.7); W.set(t - 0.2);
    H.play(t, [{ at: 0, do: 'shield', face: 'panic', look: V(...AIR), e: 1.4 }, { at: 0.9, do: 'stagger', face: 'scared', look: V(...AIR), e: 1.3 }, { at: 1.7, do: 'cower', face: 'wince', look: 'down', e: 1.2 }], { mood: 'fear', T, words: WORDS });
    const m = moves.reframe(t, { target: H.face, every: 0.9, angles: [{ dir: [0.35, 0.05, 1], dist: 0.95 }, { dir: [-0.9, 0.25, 0.5], dist: 2.1, target: [0, 1.1, 1] }, { dir: [0.5, -0.1, 1], dist: 1.0 }] }); move(c, m, { shakeAmp: 0.02 + 0.03 * (t > 0.8), t });
    return { dof: m.dof, fx: { flash: 0.45 * a } };
  } };
}
// ============ 1b: three days apart (two clouds, left and right, 3 DAYS between; the hero turns from one to the other) ============
function s1b({ makeStage }) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 1, 0], size: 4 }); studioFloor(scene, 'teal'); const H = yama(scene, [0, 0, 0], 0, { face: 'worried', seed: 3 });
  const A = mushroom({ H: 26, seed: 4 }), B = mushroom({ H: 26, seed: 9 }); A.position.set(-22, 0, -52); B.position.set(22, 0, -52); scene.add(A, B);
  const tA = bigText('HIROSHIMA', { h: 2.2, color: '#ffe14a' }), tB = bigText('NAGASAKI', { h: 2.2, color: '#ffe14a' }), d3 = bigText('3 DAYS', { h: 3.2, color: '#ffffff' }); tA.position.set(-22, 2.5, -50); tB.position.set(22, 2.5, -50); d3.position.set(0, 14, -48); scene.add(tA, tB, d3);
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    A.set(t + 7); B.set(t - 0.35); d3.scale.setScalar(0.01 + easeOut(range(t, 0.9, 1.2))); tB.visible = t > 0.4;
    H.play(t, [{ at: 0, do: 'awe', face: 'awe', look: V(-22, 14, -52), e: 1 }, { at: 0.6, do: 'startle', face: 'shock', look: V(22, 10, -52), e: 1.3 }, { at: 1.3, do: 'disbelief', face: 'disbelief', look: V(0, 14, -48), e: 1 }], { mood: 'awe', T, words: WORDS });
    move(c, moves.dolly(t, { from: [0.2, 1.3, 3.2], to: [0.1, 1.05, 5.6], look: [0, 1.5, 0], lookTo: [0, 4.5, -20], T: 2.2 }));
    return {};
  } };
}
// ============ 2a: In August 1945, a Japanese engineer (morning; reading a drawing in the street; AUGUST 1945 over the roofs) ============
function s2a({ makeStage }) {
  const P = hiroshima(makeStage), { scene } = P; P.set(-1); birds(scene, { n: 6, area: [-30, 14, -50, 30, 22, -10] }); const H = yama(scene, [0.4, 0, 1], -0.2, { seed: 2 }); take(H, 'r', 'paper');
  const txt = bigText('AUGUST 1945', { h: 0.55, color: '#ffe14a' }); txt.position.set(0.3, 4.6, -2); txt.userData.tag = 'date'; scene.add(txt); const c = cam(36);
  return { scene, camera: c, update(t, T) {
    txt.scale.setScalar(0.01 + easeOut(range(t, 0.05, 0.4)));
    H.play(t, [{ at: 0, do: 'stand', face: 'neutral', look: 'down', armR: { tip: V(0.35, 1.25, 1.35), dir: [0, 1, 0.3] }, hands: { l: 'relaxed' } }, { at: 1.4, do: 'stand', face: 'happy', look: V(2, 1.6, 6), armR: { tip: V(0.45, 1.1, 1.3), dir: [0, 1, 0.2] } }], { mood: 'calm', T, words: WORDS });
    const f = hp(H); move(c, moves.dolly(t, { from: [0.4, 5.2, 6], to: [f[0] + 0.35, f[1] - 0.05, f[2] + 1.9], look: [0.3, 4.5, -2], lookTo: [f[0], f[1] - 0.15, f[2]], T: 2.4 }));
    return {};
  } };
}
// ============ 2b: named Tsutomu Yamaguchi (close, slow orbit; he wipes his brow in the August heat) ============
function s2b({ makeStage }) {
  const P = hiroshima(makeStage), { scene } = P; P.set(-1); const H = yama(scene, [0.4, 0, 1], -0.2, { seed: 2 }); const c = cam(34);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'wipeBrow', face: 'sleepy*.5', look: V(3, 2.5, 5), e: 0.9 }, { at: 1.1, do: 'stand', face: 'smirk', look: V(-2, 1.6, 6) }], { mood: 'calm', T, words: WORDS });
    const f = hp(H); move(c, moves.orbit(t, { target: [f[0], f[1] - 0.12, f[2]], r: 1.25, r2: 1.05, h: 0.0, a0: 0.5, a1: 0.15, T: 2 }));
    return {};
  } };
}
// ============ 2c: was on a business trip in Hiroshima (a station sign; he looks up: a tiny plane high overhead) ============
function s2c({ makeStage }) {
  const P = hiroshima(makeStage), { scene } = P; P.set(-1); const sg = signboard(['広島', 'HIROSHIMA']); sg.position.set(-0.4, 0, -0.7); sg.rotation.y = 0.12; scene.add(sg);
  const H = yama(scene, [0.5, 0, 0.6], 0.35, { seed: 4 }); take(H, 'r', 'paper'); const pl = bomber(); pl.scale.setScalar(0.12); scene.add(pl); const c = cam(36);
  return { scene, camera: c, update(t, T) {
    pl.position.set(-30 + t * 5, 34, -40); pl.rotation.y = PI / 2;
    H.play(t, [{ at: 0, do: 'stand', face: 'neutral', look: V(1, 1.6, 5) }, { at: 1.0, do: 'stand', face: 'confused', look: pl, e: 0.9 }], { mood: 'calm', T, words: WORDS });
    move(c, moves.dolly(t, { from: [0.1, 1.4, 6.6], to: [0.05, 1.2, 6.0], look: [-0.05, 1.55, 0], lookTo: [0, 1.8, 0], T: 2.1 }));
    return {};
  } };
}
// ============ 3a: Suddenly, an American atomic bomb (close: he looks up; the sky turns white) ============
function s3a({ makeStage }) {
  const P = hiroshima(makeStage), { scene } = P; const H = yama(scene, [0.4, 0, 1], -0.25, { seed: 5 }); const c = cam(34);
  return { scene, camera: c, update(t, T) {
    const u = t - 0.35, a = P.set(u);
    H.play(t, [{ at: 0, do: 'stand', face: 'confused', look: V(...AIR) }, { at: 0.4, do: 'shield', face: 'panic', look: V(...AIR), e: 1.5 }, { at: 1.3, do: 'startle', face: 'scared', look: V(...AIR), e: 1.2 }], { mood: 'fear', T, words: WORDS });
    const f = hp(H); move(c, moves.dolly(t, { from: [f[0] - 0.45, f[1] - 0.3, f[2] + 1.05], to: [f[0] - 0.35, f[1] - 0.28, f[2] + 0.85], look: [f[0], f[1] - 0.05, f[2]], T: 2 }), { shakeAmp: 0.02 * (u > 0), t });
    return { fx: { flash: 0.85 * a } };
  } };
}
// ============ 3b: exploded over the city (wide from behind him: the cloud climbs, the dust ring races out) ============
function s3b({ makeStage }) {
  const P = hiroshima(makeStage, { at: [0, 1, 2], size: 9 }), { scene } = P; const H = yama(scene, [0.4, 0, -0.6], PI - 0.2, { seed: 6 }); const c = cam(38);
  return { scene, camera: c, update(t, T) {
    const u = t + 0.9, a = P.set(u);
    H.play(t, [{ at: 0, do: 'shield', face: 'panic', look: V(...AIR), e: 1.2 }, { at: 1.2, do: 'runCover', face: 'scared', look: V(...BLAST), e: 1 }], { mood: 'fear', T, words: WORDS });
    move(c, moves.dolly(t, { from: [1.4, 1.7, 8.2], to: [1.2, 2.0, 7.4], look: [-3, 5, -50], lookTo: [-4, 6.5, -55], T: 2.2 }), { shakeAmp: 0.04 * range(t, 1.2, 1.8), t });
    return { fx: { flash: 0.4 * a } };
  } };
}
// ============ 4a: Buildings were destroyed (street level: the wave arrives, houses lean and fall, tiles and paper fly) ============
function s4a({ makeStage }) {
  const P = hiroshima(makeStage, { at: [0, 2, -6], size: 14 }), { scene, T: TN } = P; const D = debris(scene, { box: [-8, 0.5, -24, 8, 6, -6], n: 90, dir: [0.1, 0.25, 1], speed: 14, papers: 0.3 }); const W = dustWall(scene, { from: [0, 0, -40], to: [0, 0, 10], w: 22, h: 7, speed: 16 });
  const near = TN.houses.filter(h => Math.abs(h.position.z) < 12 && Math.abs(h.position.x) < 30); const c = cam(38);
  return { scene, camera: c, update(t, T) {
    P.set(t + 2.2); D.set(t - 0.15); W.set(t);
    for (const h of near) h.set(range(t, 0.1 + (30 - h.position.x) * 0.022, 0.8 + (30 - h.position.x) * 0.022), 1);
    move(c, moves.dolly(t, { from: [2.2, 1.6, 8], to: [1.8, 1.7, 7], look: [-1, 3, -24], lookTo: [-1, 2.6, -20], T: 1.7 }), { shakeAmp: 0.09, t });
    return {};
  } };
}
// ============ 4b: thousands of people were killed (a sombre skyline: smoke over the flattened city, the cloud above) ============
function s4b({ makeStage }) {
  const scene = stage(makeStage, 14); depthSun(scene, { at: [0, 1, -10], size: 20 }); const TN = town(scene, { seed: 5 }); for (const h of TN.houses) h.set(0.75 + 0.25 * Math.sin(h.position.x * 3.1), 1); hills(scene, { at: [0, -2, -75], color: 0x5a5a4c });
  const M = mushroom({ H: 34 }); M.position.set(...BLAST); scene.add(M); for (const x of [-12, -4, 6, 14]) smoke(scene, { at: [x, 0, -22 - Math.abs(x)], n: 18, size: 2.4, height: 16, color: 0x3c3632 }); const c = cam(38);
  return { scene, camera: c, update(t) {
    M.set(t + 9); move(c, moves.dolly(t, { from: [2, 2.2, 8], to: [2, 2.6, 6.6], look: [-4, 8, -40], T: 1.6 }));
    return {};
  } };
}
// ============ 4c: and Yamaguchi suffered serious burns (on the ground in the dust, holding his left arm) ============
function s4c({ makeStage }) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 0.6, 0.5], size: 3 }); const TN = town(scene, { seed: 7, far: false }); for (const h of TN.houses) h.set(0.85, h.position.z < 0 ? 1 : -1); dust(scene, { box: [-3, 0.1, -2, 3, 2.4, 3], n: 260, color: 0xd8c0a0, size: 0.02 }); haze(scene, { color: 0xa08a70, near: 3, far: 30 });
  const H = yama(scene, [0, 0, 0.6], 0.5, { face: 'wince', seed: 8 }); const c = cam(36);
  const hold = (u, k) => ({ ...ACTS.cower(u, k), armR: { to: { on: 'belly', off: [-0.12, 0.12, 0.14] }, pole: [-0.6, -0.8, 0.2] }, hands: { r: 'grip', l: 'relaxed' } });
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'cower', face: 'wince', look: 'down', e: 1.2 }, { at: 0.9, do: hold, face: 'grief*.6+wince*.5', look: V(-0.5, 0.6, 1.5), e: 1 }, { at: 1.8, do: hold, face: 'effort', look: V(1, 1.2, 3) }], { mood: 'sad', T, words: WORDS });
    const f = hp(H); move(c, moves.dolly(t, { from: [f[0] + 1.1, f[1] + 0.1, f[2] + 1.4], to: [f[0] + 0.6, f[1] - 0.05, f[2] + 1.0], look: [f[0], f[1] - 0.22, f[2]], T: 2.5 }));
    return {};
  } };
}
// ============ 5: But somehow, he survived. (he gets up in the haze, looks at his hand; a shaft of light) ============
function s5({ makeStage }) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 1, 0.5], size: 3 }); const TN = town(scene, { seed: 7, far: false }); for (const h of TN.houses) h.set(0.85, h.position.z < 0 ? 1 : -1); dust(scene, { box: [-3, 0.1, -2, 3, 2.4, 3], n: 200, color: 0xe8d0b0, size: 0.018 }); haze(scene, { color: 0xb09a80, near: 3, far: 32 });
  shaft(scene, [-3, 8, -4], [0.3, 0, 0.8], { r0: 0.6, r1: 1.4, color: 0xffe2b0, opacity: 0.22 }); const H = yama(scene, [0, 0, 0.6], 0.3, { face: 'disbelief', seed: 9 }); const c = cam(35);
  const look = (u, k) => ({ ...ACTS.stand(u, k), armL: { to: { on: 'chin', off: [0.05, -0.12, 0.3] }, pole: [0.6, -0.8, 0.3], palm: [0, 0.3, -1] }, hands: { l: 'open' } });
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stagger', face: 'dread', look: 'down', e: 0.8 }, { at: 0.9, do: look, face: 'disbelief', look: H.j.lWr, e: 0.9 }, { at: 1.9, do: 'deflate', face: 'relief', look: V(-2, 4, -4), e: 0.8 }], { mood: 'awe', T, words: WORDS });
    const f = hp(H); move(c, moves.dolly(t, { from: [f[0] + 0.3, f[1] - 0.1, f[2] + 1.6], to: [f[0] + 0.15, f[1] - 0.05, f[2] + 0.95], look: f, T: 2.7 }));
    return {};
  } };
}
// ============ 6a: Injured and exhausted, he boarded a train (a steam train crosses the land at dusk) ============
function s6a({ makeStage }) {
  const scene = stage(makeStage, 30); depthSun(scene, { at: [0, 1, 0], size: 26 }); const gr = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), std(0x6a6a44, 1)); gr.rotation.x = -PI / 2; gr.receiveShadow = true; scene.add(gr); rails(scene); hills(scene, { at: [0, -2, -60], color: 0x4a5a3a, h: 16 });
  const tr = steamTrain({ cars: 3 }); scene.add(tr); const c = cam(36);
  return { scene, camera: c, update(t) {
    tr.position.x = -6 + t * 8; tr.set(t);
    move(c, moves.dolly(t, { from: [8, 1.2, 9], to: [10, 1.5, 8], look: [tr.position.x - 4, 2, 0], T: 1.8 }));
    return {};
  } };
}
// ============ 6b: back to his hometown (inside: bandaged, slumped by the window, fields sliding past) ============
function s6b({ makeStage }) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0.2, 1, -0.6], size: 3 }); const C = carriage(scene); windowLight(scene, { from: [0.2, 1.6, -2.6], to: [0.3, 0.8, 0], color: 0xffc890, power: 1.2 }); lampLight(scene, { at: [0.8, 2.35, -0.3], color: 0xffd6a0, power: 0.6 });
  const H = yama(scene, [0.2, 0, -0.62], PI / 2, { hurt: true, face: 'sleepy', seed: 10 }); const c = cam(38);
  return { scene, camera: c, update(t, T) {
    C.update(t);
    H.play(t, [{ at: 0, do: 'sitSlump', face: 'sleepy*.6+sad*.5', look: V(1.6, 1.3, -2.6), e: 0.7 }, { at: 1.0, do: 'sitSlump', face: 'grief*.5', look: V(2.4, 1.2, -1.6) }], { mood: 'tired', T, words: WORDS });
    const f = H.face.getWorldPosition(W3()).toArray(); move(c, moves.dolly(t, { from: [f[0] + 1.0, f[1] + 0.12, f[2] + 0.85], to: [f[0] + 0.9, f[1] + 0.1, f[2] + 0.72], look: [f[0], f[1] - 0.16, f[2] - 0.12], T: 1.7 }));
    return {};
  } };
}
// ---- Nagasaki: the harbour (hills, water, cranes) ----
function harbour(makeStage, o = {}) {
  const scene = stage(makeStage, o.sun ?? 10); depthSun(scene, { at: o.at || [0, 1, 0], size: o.size || 6 });
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), std(0x8a8070, 1)); gr.rotation.x = -PI / 2; gr.position.z = 6; gr.receiveShadow = true; scene.add(gr);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(300, 120), new THREE.MeshPhysicalMaterial({ color: 0x3e6a80, roughness: 0.15, metalness: 0.1 })); sea.rotation.x = -PI / 2; sea.position.set(0, -0.3, -50); scene.add(sea);
  hills(scene, { at: [0, -1, -70], color: 0x5f7a54, h: 18, n: 8, seed: 12 }); const crM = std(0x3a3a3e, 0.6);
  for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.add(bx(0.5, 12, 0.5, crM, [0, 6, 0], [0, 0, 0], 0), bx(10, 0.5, 0.5, crM, [2, 12, 0], [0, 0, 0], 0)); g.position.set([-30, -20, 26, 36][i], 0, -12); scene.add(g); }
  return { scene };
}
// ============ 7: Nagasaki. (he steps up to the station sign, bandaged; the harbour behind) ============
function s7({ makeStage }) {
  const { scene } = harbour(makeStage); const sg = signboard(['長崎', 'NAGASAKI']); sg.position.set(-0.26, 0, -0.5); sg.rotation.y = 0.2; scene.add(sg); const H = yama(scene, [0.45, 0, 0.6], 0.35, { hurt: true, face: 'sleepy', seed: 11 }); const c = cam(36);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: 'sleepy*.6', look: sg }, { at: 0.8, do: 'deflate', face: 'relief', look: V(2, 1.8, 5), e: 0.9 }], { mood: 'tired', T, words: WORDS });
    move(c, moves.crane(t, { target: [0, 1.45, 0], from: [0.3, 2.6, 6.0], to: [0.2, 0.3, 5.4], T: 1.6 }));
    return {};
  } };
}
// ---- the office in Nagasaki ----
function nagasakiOffice(makeStage, o = {}) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: o.at || [0, 1, -0.6], size: 4 }); const O = office(scene); windowLight(scene, { from: [1.2, 2.2, -3.4], to: [0, 0.6, 0], color: 0xe6f0ff, power: 1.0 }); lampLight(scene, { at: [-0.9, 1.3, -0.9], color: 0xffd6a0, power: 0.35 });
  const cal = calendar(); cal.position.set(-1.0, 1.95, -2.9); scene.add(cal); const blastW = new THREE.PointLight(0xfff4e0, 0, 20, 1.2); blastW.position.set(1.2, 2, -3.6); scene.add(blastW);
  return { scene, O, cal, flash: u => { const a = u < 0 ? 0 : (u < 0.08 ? u / 0.08 : Math.exp(-(u - 0.08) * 1.4)); blastW.intensity = 30 * a; O.back.material.color.setScalar(0.85 + 2 * a); return a; } };
}
// ============ 8a: Three days after the first explosion (the calendar: 6, 7, 8 fly off; 9) ============
function s8a({ makeStage }) {
  const N = nagasakiOffice(makeStage), { scene, cal } = N; const c = cam(34);
  return { scene, camera: c, update(t) {
    cal.set(Math.min(3, Math.max(0, (t - 0.25) * 2.0)));
    move(c, moves.dolly(t, { from: [-0.92, 1.9, -0.75], to: [-0.98, 1.93, -1.05], look: [-1.0, 1.95, -2.9], T: 2 }));
    return {};
  } };
}
// ============ 8b: he returned to work (bandaged, he spreads the drawing on his desk) ============
function s8b({ makeStage }) {
  const N = nagasakiOffice(makeStage), { scene, cal, O } = N; cal.set(3); const H = yama(scene, [0.0, 0, 0.02], PI, { hurt: true, face: 'determined', seed: 12 }); const c = cam(36);
  const spread = (u, k) => ({ ...ACTS.stand(u, k), spine: [0.35, 0, 0], armL: { to: V(0.18, 0.82, -0.36 + 0.02 * Math.sin(u * 3)), pole: [0.6, -0.8, 0.2] }, armR: { to: V(-0.2 + 0.06 * Math.sin(u * 2), 0.82, -0.38), pole: [-0.6, -0.8, 0.2] }, hands: 'flat' });
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: spread, face: 'determined', look: O.plan }, { at: 0.9, do: spread, face: 'effort*.4', look: O.plan }], { mood: 'calm', T, words: WORDS });
    const f = hp(H); move(c, moves.dolly(t, { from: [f[0] - 0.9, f[1] + 0.1, f[2] - 1.7], to: [f[0] - 0.7, f[1] + 0.02, f[2] - 1.35], look: [f[0], f[1] - 0.25, f[2] - 0.3], T: 1.6 }));
    return {};
  } };
}
// office blocking: hero and boss face each other across x, in front of the desk
const HERO_AT = [-0.36, 0, 0.2], BOSS_AT = [0.36, 0, 0.2];
// ============ 9a: He was telling his boss what had happened (big gestures: the size of the blast) ============
function s9a({ makeStage }) {
  const N = nagasakiOffice(makeStage), { scene, cal } = N; cal.set(3); const H = yama(scene, HERO_AT, PI / 2 + 0.2, { hurt: true, seed: 13 }), B = boss(scene, BOSS_AT, -PI / 2 - 0.2); const c = cam(36);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'explain', face: 'worried', look: B.face, e: 1.2 }, { at: 0.7, do: 'pointUp', face: 'scared*.5+shout*.4', look: B.face, e: 1.3 }, { at: 1.2, do: 'showman', face: 'gasp', look: B.face, e: 1.2 }], { mood: 'tense', T, words: WORDS });
    B.play(t, [{ at: 0, do: 'stand', face: 'confused', look: H.face }], { mood: 'calm', T, words: WORDS });
    move(c, moves.ots(t, { speaker: H.face, listener: B.face, side: 1 }));
    return {};
  } };
}
// ============ 9b: in Hiroshima… (the boss does not believe it) ============
function s9b({ makeStage }) {
  const N = nagasakiOffice(makeStage), { scene, cal } = N; cal.set(3); const H = yama(scene, HERO_AT, PI / 2 + 0.2, { hurt: true, seed: 13 }), B = boss(scene, BOSS_AT, -PI / 2 - 0.2); const c = cam(36);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'explain', face: 'worried', look: B.face, e: 1 }], { mood: 'tense', T, words: WORDS });
    B.play(t, [{ at: 0, do: 'disbelief', face: 'disbelief', look: H.face, e: 1 }, { at: 0.75, do: 'think', face: 'smirk*.6+confused*.5', look: H.face }], { mood: 'calm', T, words: WORDS });
    move(c, moves.ots(t, { speaker: B.face, listener: H.face, side: -1 }));
    return {};
  } };
}
// ============ 10: When suddenly… (the window behind them starts to glow; both turn) ============
function s10({ makeStage }) {
  const N = nagasakiOffice(makeStage), { scene, cal } = N; cal.visible = false; const H = yama(scene, HERO_AT, PI / 2 + 0.2, { hurt: true, seed: 13 }), B = boss(scene, BOSS_AT, -PI / 2 - 0.2); const c = cam(36);
  return { scene, camera: c, update(t, T) {
    const a = N.flash(t - 1.45);
    H.play(t, [{ at: 0, do: 'explain', face: 'worried', look: B.face }, { at: 0.8, do: 'stand', face: 'surprised', look: V(1.2, 1.9, -3.2), e: 1.2 }], { mood: 'tense', T, words: WORDS });
    B.play(t, [{ at: 0, do: 'think', face: 'confused', look: H.face }, { at: 0.95, do: 'stand', face: 'surprised', look: V(1.2, 1.9, -3.2), e: 1.1 }], { mood: 'tense', T, words: WORDS });
    move(c, moves.dolly(t, { from: [0.75, 1.62, -2.3], to: [0.65, 1.58, -1.95], look: [0, 1.4, 0.3], T: 1.8 }));
    return { fx: { flash: 0.8 * a } };
  } };
}
// ============ 11: ANOTHER ATOMIC BOMB EXPLODED (white light through the window, the panes burst, papers fly, both duck) ============
function s11({ makeStage }) {
  const N = nagasakiOffice(makeStage), { scene, cal, O } = N; cal.visible = false; const H = yama(scene, HERO_AT, PI / 2 + 0.2, { hurt: true, seed: 14 }), B = boss(scene, BOSS_AT, -PI / 2 - 0.2, 8);
  const D = debris(scene, { box: [0.2, 1.1, -3.0, 2.2, 2.4, -2.8], n: 50, dir: [-0.2, 0.05, 1], speed: 6, papers: 0.6 }); const D2 = debris(scene, { box: [-1.0, 0.8, -1.0, 0.6, 0.85, -0.2], n: 20, dir: [-0.5, 0.6, 1], speed: 3, papers: 1, seed: 3 }); dust(scene, { box: [-3, 0.1, -3, 3, 2.8, 3], n: 220, color: 0xe0d0b8, size: 0.016 });
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    const a = N.flash(t + 0.1); D.set(t - 0.35); D2.set(t - 0.4); O.panes.forEach(p => p.visible = t < 0.35); O.papers.forEach(p => p.visible = t < 0.4);
    H.play(t, [{ at: 0, do: 'shield', face: 'panic', look: V(1.2, 1.9, -3.2), e: 1.5 }, { at: 0.55, do: 'runCover', face: 'scared', look: 'down', e: 1.4 }], { mood: 'fear', T, words: WORDS });
    B.play(t, [{ at: 0, do: 'startle', face: 'shock', look: V(1.2, 1.9, -3.2), e: 1.4 }, { at: 0.6, do: 'cower', face: 'scared', look: 'down', e: 1.3 }], { mood: 'fear', T, words: WORDS });
    move(c, moves.dolly(t, { from: [-0.4, 1.4, 2.45], to: [-0.3, 1.25, 2.9], look: [0.1, 1.2, -1], T: 2.4 }), { shakeAmp: 0.08 * range(t, 0.3, 0.5) * (1 - range(t, 1.6, 2.4)), t });
    return { fx: { flash: 0.95 * a } };
  } };
}
// ============ 12: This time, over Nagasaki (the cloud rises over the harbour hills) ============
function s12({ makeStage }) {
  const { scene } = harbour(makeStage, { size: 20 }); const M = mushroom({ H: 36, seed: 6 }); M.position.set(10, 0, -66); scene.add(M); const c = cam(38);
  return { scene, camera: c, update(t) {
    M.set(t + 1.2); move(c, moves.dolly(t, { from: [-2, 1.5, 9], to: [-2.5, 1.2, 10], look: [6, 12, -60], lookTo: [7, 16, -60], T: 2.1 }), { shakeAmp: 0.02, t });
    return {};
  } };
}
// ============ 13: And unbelievably, he survived AGAIN (he climbs up behind the desk in the dust and light) ============
function s13({ makeStage }) {
  const N = nagasakiOffice(makeStage), { scene, cal, O } = N; cal.set(3); O.panes.forEach(p => p.visible = false); O.papers.forEach(p => p.visible = false); dust(scene, { box: [-3, 0.1, -3, 3, 2.8, 3], n: 300, color: 0xe8d8c0, size: 0.018 }); haze(scene, { color: 0xb8a890, near: 2, far: 14 });
  shaft(scene, [1.2, 2.2, -3.2], [-0.4, 0, 0.8], { r0: 0.8, r1: 1.3, color: 0xfff0d0, opacity: 0.25 }); const H = yama(scene, [-0.4, 0, 0.5], 0.2, { hurt: true, seed: 15 }); const c = cam(35);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'cower', face: 'wince', look: 'down', e: 1 }, { at: 0.9, do: 'coverMouth', face: 'wince*.6', look: V(1.2, 1.8, -3), e: 1 }, { at: 2.0, do: 'disbelief', face: 'disbelief', look: V(0, 1.6, 4), e: 1 }, { at: 2.8, do: 'deflate', face: 'relief', look: V(0, 1.6, 4) }], { mood: 'awe', T, words: WORDS });
    const f = hp(H); move(c, moves.dolly(t, { from: [f[0] + 0.4, f[1] - 0.05, f[2] + 1.9], to: [f[0] + 0.12, f[1] - 0.1, f[2] + 1.0], look: [f[0], f[1] - 0.2, f[2]], T: 3.4 }));
    return {};
  } };
}
// ============ 14: Yamaguchi lived until 2010, dying at the age of 93 (studio: the year counts up, then 93) ============
function s14({ makeStage }) {
  const scene = stage(makeStage, 6); studioFloor(scene, 'teal'); depthSun(scene, { at: [0, 1, 0], size: 3 }); const H = yama(scene, [0, 0, 0], 0, { seed: 16 }); const yr = bigText('1945', { h: 0.3, color: '#ffe14a' }), age = bigText('AGE 93', { h: 0.28, color: '#ffffff' }); yr.position.set(0, 2.42, -0.3); age.position.set(0, 2.08, -0.3); scene.add(yr, age); const c = cam(36);
  return { scene, camera: c, update(t, T) {
    yr.userData.set(String(Math.round(1945 + 65 * easeInOut(range(t, 0.1, 1.3))))); age.scale.setScalar(0.01 + easeOut(range(t, 2.1, 2.4)));
    H.play(t, [{ at: 0, do: 'awe', face: 'awe', look: yr, e: 0.9 }, { at: 1.4, do: 'stand', face: 'happy', look: V(0, 1.6, 4) }, { at: 2.2, do: 'handToHeart', face: 'proud', look: age, e: 0.9 }], { mood: 'joy', T, words: WORDS });
    move(c, moves.dolly(t, { from: [0, 1.7, 3.6], to: [0.05, 1.68, 3.1], look: [0, 1.82, 0], T: 3.9 }));
    return {};
  } };
}
// ============ 15a: He became the only person officially recognized (the certificate; the red seal stamps down) ============
function s15a({ makeStage }) {
  const scene = stage(makeStage, 6); studioFloor(scene, 'teal'); depthSun(scene, { at: [0, 0.8, 0], size: 2 }); const C = certificate(); C.position.set(0, 0.82, 0); C.rotation.x = -PI / 2 + 0.25; scene.add(C); const c = cam(34);
  return { scene, camera: c, update(t) {
    C.set(range(t, 1.0, 1.5)); move(c, moves.dolly(t, { from: [0.08, 2.45, 1.2], to: [0.04, 2.3, 0.95], look: [0, 0.82, -0.05], T: 2.6 }), { shakeAmp: 0.03 * (t > 1.0 && t < 1.25), t });
    return {};
  } };
}
// ============ 15b: by Japan as a survivor of both atomic bombings (he holds it up; two small clouds behind) ============
function s15b({ makeStage }) {
  const scene = stage(makeStage, 6); studioFloor(scene, 'teal'); depthSun(scene, { at: [0, 1, 0], size: 3 }); const H = yama(scene, [0, 0, 0], 0, { seed: 17 }); const C = certificate(); C.set(1); C.scale.setScalar(0.55); scene.add(C);
  const A = mushroom({ H: 3.2, seed: 4 }), B = mushroom({ H: 3.2, seed: 9 }); A.position.set(-1.9, 0, -3); B.position.set(1.9, 0, -3); scene.add(A, B); const c = cam(36);
  return { scene, camera: c, update(t, T) {
    A.set(t + 8); B.set(t + 8); C.position.set(-0.3, 1.42, 0.3); C.rotation.set(-0.1, 0.25, 0);
    H.play(t, [{ at: 0, do: 'stand', face: 'proud', look: V(0, 1.6, 4), armR: { to: { obj: C, off: [0.0, -0.2, -0.02] } }, hands: { r: 'edge' } }, { at: 1.6, do: 'stand', face: 'grin*.5', look: C, armR: { to: { obj: C, off: [0.0, -0.2, -0.02] } }, hands: { r: 'edge' } }], { mood: 'joy', T, words: WORDS });
    move(c, moves.dolly(t, { from: [-0.1, 1.4, 3.4], to: [-0.1, 1.45, 2.8], look: [-0.1, 1.3, 0], T: 3.4 }));
    return {};
  } };
}
// ============ 16a: One man. Two nuclear explosions. (the hero between the two clouds) ============
function s16a({ makeStage }) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 1, 0], size: 4 }); studioFloor(scene, 'teal'); const H = yama(scene, [0, 0, 0], 0, { face: 'determined', seed: 18 });
  const A = mushroom({ H: 26, seed: 4 }), B = mushroom({ H: 26, seed: 9 }); A.position.set(-22, 0, -52); B.position.set(22, 0, -52); scene.add(A, B); const one = bigText('1', { h: 3, color: '#ffffff' }), two = bigText('2', { h: 3, color: '#ffe14a' }); one.position.set(0, 12, -48); two.position.set(0, 12, -48); scene.add(one, two); const c = cam(36);
  return { scene, camera: c, update(t, T) {
    A.set(t + 9); B.set(t + 9); one.visible = t < 1.15; two.visible = t >= 1.15; two.scale.setScalar(0.01 + easeOut(range(t, 1.15, 1.4)));
    H.play(t, [{ at: 0, do: 'stand', face: 'determined', look: V(0, 1.6, 6) }, { at: 1.2, do: 'stand', face: 'tense*.6', look: V(-22, 14, -52) }, { at: 2.0, do: 'stand', face: 'tense*.6', look: V(22, 14, -52) }], { mood: 'tense', T, words: WORDS });
    move(c, moves.dolly(t, { from: [0, 1.0, 6.5], to: [0, 1.25, 3.4], look: [0, 3.5, -20], lookTo: [0, 1.5, 0], T: 2.9 }));
    return {};
  } };
}
// ============ 16b: And a story almost impossible to believe. (back to the street, the hook's framing; the light starts again: loop) ============
function s16b({ makeStage }) {
  const P = hiroshima(makeStage), { scene } = P; const H = yama(scene, [0, 0, 1], 0.25, { face: 'neutral' }); const c = cam(32);
  return { scene, camera: c, update(t, T) {
    const u = t - 2.06, a = P.set(u);
    H.play(t, [{ at: 0, do: 'stand', face: 'neutral', look: V(0, 1.6, 4) }, { at: 1.0, do: 'stand', face: 'confused', look: V(...AIR) }, { at: 2.0, do: 'shield', face: 'panic', look: V(...AIR), e: 1.4 }], { mood: 'tense', T, words: WORDS });
    const f = hp(H); move(c, moves.dolly(t, { from: [f[0] + 0.55, f[1] + 0.02, f[2] + 1.4], to: [f[0] + 0.33, f[1] + 0.05, f[2] + 0.9], look: [f[0], f[1], f[2]], T: 2.6 }));
    return { fx: { flash: 0.45 * a } };
  } };
}

export const SHOTS = [
  { start: 0.00, end: 2.20, build: lit(s1a, 'hiro'), hook: true, qaIgnore: ['person1'] },
  { start: 2.20, end: 4.36, build: lit(s1b, 'sunset') },
  { start: 4.36, end: 6.90, build: lit(s2a, 'hiro'), in: 'whip', qaIgnore: ['text', 'person1'] },
  { start: 6.90, end: 8.80, build: lit(s2b, 'hiro') },
  { start: 8.80, end: 10.92, build: lit(s2c, 'hiro') },
  { start: 10.92, end: 12.90, build: lit(s3a, 'hiro'), in: 'flash', qaIgnore: ['person1', 'hand1'] },
  { start: 12.90, end: 15.08, build: lit(s3b, 'hiro'), qaIgnore: ['faces'], ramp: [[0.3, 1.4, 0.45]] },
  { start: 15.08, end: 16.75, build: lit(s4a, 'ash'), impacts: [[0.25, 0.9]] },
  { start: 16.75, end: 18.25, build: lit(s4b, 'ash') },
  { start: 18.25, end: 20.76, build: lit(s4c, 'ash') },
  { start: 20.76, end: 23.48, build: lit(s5, 'ash'), qaIgnore: ['person1'] },
  { start: 23.48, end: 25.20, build: lit(s6a, 'dusk'), in: 'whip' },
  { start: 25.20, end: 26.84, build: lit(s6b, 'warmRoom'), qaIgnore: ['person1'] },
  { start: 26.84, end: 28.44, build: lit(s7, 'harbour') },
  { start: 28.44, end: 30.50, build: lit(s8a, 'office') },
  { start: 30.50, end: 32.12, build: lit(s8b, 'office') },
  { start: 32.12, end: 33.60, build: lit(s9a, 'office'), qaIgnore: ['person2'] },
  { start: 33.60, end: 34.92, build: lit(s9b, 'office'), qaIgnore: ['person1'] },
  { start: 34.92, end: 36.76, build: lit(s10, 'office'), qaIgnore: ['light', 'person1', 'person2'] },
  { start: 36.76, end: 39.32, build: lit(s11, 'office'), qaIgnore: ['faces', 'light', 'person2'], in: 'flash', impacts: [[0.35, 1]], ramp: [[0.4, 1.2, 0.5]] },
  { start: 39.32, end: 41.40, build: lit(s12, 'harbour') },
  { start: 41.40, end: 44.84, build: lit(s13, 'office') },
  { start: 44.84, end: 48.76, build: lit(s14, 'teal'), in: 'whip' },
  { start: 48.76, end: 51.30, build: lit(s15a, 'teal'), qaIgnore: ['text'] },
  { start: 51.30, end: 54.68, build: lit(s15b, 'teal') },
  { start: 54.68, end: 57.60, build: lit(s16a, 'sunset') },
  { start: 57.60, end: DURATION + 1, build: lit(s16b, 'hiro'), loop: true, qaIgnore: ['person1'] },
];
