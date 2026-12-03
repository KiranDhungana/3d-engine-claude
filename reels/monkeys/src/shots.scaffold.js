import * as THREE from 'three';
import { V, cam, place, shake, kf, range, easeOut, easeInOut, clamp, moves, move, frameOn, HOOK_ANGLES } from './anim.js';
import { LOOKS, lit, stage, studioFloor, hill } from './lib.js';
import { makeStick, POSES, walkPose } from './stick.js';
import { loadPeople, makePerson } from './person.js';
import { actor, ACTS } from './perform.js';
import { follow } from './operator.js';      // a camera that lags and settles like an operator: follow(c, t, tt => ({ pos, look }), { rig: 'handheld' })
import { loadWorld, useSky } from './world.js';      // real sky light and scanned surfaces (API.md "Real light and surfaces")
import { loadMotions, mocap } from './mocap.js';   // real recorded body motion: m = mocap(p, MO), then m.pose('Walk_Loop', t) after p.play (API.md "Motion capture")
import { take, TOOLS } from './grips.js';      // things held in a hand: take(s, 'r', 'mug'), then armR: { tip: V(...) } in a beat
import { depthSun, shaft } from './soft.js';
import { lampLight, windowLight, haze } from './light.js';      // film light on faces is automatic; looks: warmRoom coldRoom tense nightRoom candle office hospital sunny overcast snowDay storm2 sunset moon
import { makeHand } from './hands.js';
import { accessorize } from './accessories.js';
import { dressRoom, dressDesk, dressOutdoor, extras, dust, embers, smoke, birds } from './dressing.js';
import { WORDS } from './words.js';

// the realistic cast (only the people this video uses): organizer anna maya ken joe walt kid
const CAST = await loadPeople('ken');   // TODO the people in this video
const MO = await loadMotions();         // 45 mocap clips; every person's body moves with these
// What would happen if monkeys suddenly had a higher IQ than humans?
export const CAPTIONS = [
  [0.00, 'What would happen'],
  [0.72, 'if monkeys suddenly'],
  [2.00, 'had a higher'],
  [2.80, 'IQ than humans?'],
  [4.40, 'At first'],
  [4.88, 'humans would probably'],
  [5.76, 'be excited'],
  [6.80, 'Scientists would teach'],
  [7.76, 'monkeys mathematics'],
  [9.12, 'programming'],
  [9.84, 'and engineering'],
  [11.36, 'But within months'],
  [12.32, 'the monkeys would'],
  [13.20, 'start teaching the scientists'],
  [15.28, 'They would develop'],
  [16.16, 'advanced technology'],
  [17.36, 'build their own'],
  [18.00, 'cities'],
  [18.64, 'and establish their'],
  [19.60, 'own government'],
  [20.88, 'Eventually'],
  [21.52, 'monkeys would become'],
  [22.64, 'CEOs'],
  [23.68, 'doctors'],
  [24.40, 'and presidents'],
  [25.76, 'Humans would start'],
  [26.56, 'losing their jobs'],
  [27.44, 'because monkeys could'],
  [28.40, 'work faster and were'],
  [29.44, 'willing to accept'],
  [30.16, 'bananas as payment'],
  [32.00, 'Soon'],
  [32.48, 'monkeys would start'],
  [33.36, 'studying human behavior'],
  [35.12, 'They would conduct'],
  [36.00, 'experiments to understand'],
  [37.12, 'why humans spend'],
  [38.08, 'eight hours a day'],
  [39.20, 'staring at rectangular'],
  [40.56, 'screens'],
  [41.84, 'Eventually'],
  [42.48, 'monkeys would build'],
  [43.28, 'zoos where humans'],
  [44.48, 'became the main'],
  [45.28, 'attraction'],
  [46.24, 'Monkey families would'],
  [47.36, 'visit on weekends'],
  [48.40, 'throwing french fries'],
  [49.36, 'at humans and watching'],
  [50.56, 'them fight over'],
  [51.20, 'Wi-Fi passwords'],
  [52.88, 'Scientists would even'],
  [53.92, 'attempt to teach'],
  [54.56, 'humans basic monkey'],
  [55.84, 'language'],
  [56.72, 'And whenever a human'],
  [57.76, 'successfully completed'],
  [58.72, 'a simple mathematical'],
  [59.92, 'equation'],
  [60.64, 'the monkeys would'],
  [61.52, 'clap in excitement'],
  [63.20, 'But the most'],
  [63.76, 'humiliating part?'],
  [65.04, 'A monkey would'],
  [65.76, 'upload a documentary'],
  [66.96, 'titled'],
  [67.68, '"How Humans Are'],
  [68.80, 'Surprisingly Intelligent'],
  [70.40, 'Animals."', 71.40],
];
export const DURATION = 71.60;
export const FADES = [];

// ============ 1: What would happen if monkeys suddenly had a higher IQ than humans? (THE HOOK: cold open, see SKILL.md "The hook") ============
// The hero (the person the whole video follows) is already IN the strangest moment of this sentence at t=0: doing it or
// suffering it, face and hands close, moving from frame 1. Never an empty object, a studio, a wide place or a title.
function s1({ makeStage }) {
  const scene = stage(makeStage, 8); studioFloor(scene, 'teal');   // TODO the real place of sentence 1 (not a studio)
  const hero = makePerson(CAST.ken, { face: 'shock' }); scene.add(hero.root);   // TODO the hero: the same person every time
  const subject = new THREE.Group(); scene.add(subject);   // TODO the key object of sentence 1, touching or hitting the hero
  const c = cam(32);
  return { scene, camera: c, update(t) {
    // TODO the action, already happening at t=0 (a new face and pose every ~0.9 s, each entry repeats its pose)
    hero.act(t, [[0, 'shock', POSES.shockHands], [0.9, 'scared', POSES.cower], [1.8, 'surprised', POSES.point]], { idle: false });
    const m = moves.reframe(t, { target: hero.face, every: 0.9, angles: [
      { dir: [0.3, 0.1, 1], dist: 1.1 }, { dir: [-0.8, 0.3, 0.6], dist: 2.4, target: [0, 1.2, 0] }, { dir: [0.2, 0.5, 1], dist: 0.8 }] }); move(c, m);
    return { dof: m.dof };
  } };
}
// ============ 2: At first, humans would probably be excited. ============
function s2({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 3: Scientists would teach monkeys mathematics, programming, and engineering. ============
function s3({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 4: But within months, the monkeys would start teaching the scientists. ============
function s4({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 5: They would develop advanced technology, build their own cities, and establish their own government. ============
function s5({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 6: Eventually, monkeys would become CEOs, doctors, and presidents. ============
function s6({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 7: Humans would start losing their jobs because monkeys could work faster and were willing to accept bananas as payment. ============
function s7({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 8: Soon, monkeys would start studying human behavior. ============
function s8({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 9: They would conduct experiments to understand why humans spend eight hours a day staring at rectangular screens. ============
function s9({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 10: Eventually, monkeys would build zoos where humans became the main attraction. ============
function s10({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 11: Monkey families would visit on weekends, throwing french fries at humans and watching them fight over Wi-Fi passwords. ============
function s11({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 12: Scientists would even attempt to teach humans basic monkey language. ============
function s12({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 13: And whenever a human successfully completed a simple mathematical equation, the monkeys would clap in excitement. ============
function s13({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 14: But the most humiliating part? ============
function s14({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 15: A monkey would upload a documentary titled, "How Humans Are Surprisingly Intelligent Animals." (THE PAYOFF: a punchline image, then back to the hook's subject and framing so the replay loops) ============
function s15({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO the payoff, ending on the hook's hero and framing
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}

export const SHOTS = [
  { start: 0.00, end: 4.28, build: lit(s1, 'teal'), hook: true },
  { start: 4.28, end: 6.68, build: lit(s2, 'teal') },
  { start: 6.68, end: 11.24, build: lit(s3, 'teal') },
  { start: 11.24, end: 15.16, build: lit(s4, 'teal') },
  { start: 15.16, end: 20.76, build: lit(s5, 'teal') },
  { start: 20.76, end: 25.64, build: lit(s6, 'teal') },
  { start: 25.64, end: 31.88, build: lit(s7, 'teal') },
  { start: 31.88, end: 35.00, build: lit(s8, 'teal') },
  { start: 35.00, end: 41.72, build: lit(s9, 'teal') },
  { start: 41.72, end: 46.12, build: lit(s10, 'teal') },
  { start: 46.12, end: 52.76, build: lit(s11, 'teal') },
  { start: 52.76, end: 56.60, build: lit(s12, 'teal') },
  { start: 56.60, end: 63.08, build: lit(s13, 'teal') },
  { start: 63.08, end: 64.92, build: lit(s14, 'teal') },
  { start: 64.92, end: DURATION + 1, build: lit(s15, 'teal'), loop: true },
];
