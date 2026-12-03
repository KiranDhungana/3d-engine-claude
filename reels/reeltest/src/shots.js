import * as THREE from 'three';
import { V, cam, place, shake, kf, range, easeOut, easeInOut, clamp, moves, move, frameOn, HOOK_ANGLES } from './anim.js';
import { LOOKS, lit, stage, studioFloor, hill } from './lib.js';
import { makeStick, POSES, walkPose } from './stick.js';
import { makeHand } from './hands.js';
import { accessorize } from './accessories.js';
import { dressRoom, dressDesk, dressOutdoor, extras, dust, embers, smoke, birds } from './dressing.js';
import { WORDS } from './words.js';

// Honey never spoils.
export const CAPTIONS = [
  [0.16, 'Honey never spoils'],
  [1.84, 'Archaeologists found'],
  [3.52, '3,000-year-old honey'],
  [4.56, 'in Egyptian tombs'],
  [6.32, 'And it was'],
  [6.88, 'still edible', 8.02],
];
export const DURATION = 8.22;
export const FADES = [];

// ============ 1: Honey never spoils. (the hook: a macro on the key subject, 3 angles) ============
function s1({ makeStage }) {
  const scene = stage(makeStage, 6); studioFloor(scene, 'teal');
  const subject = new THREE.Group(); scene.add(subject);   // TODO the key object, close
  const c = cam(30);
  return { scene, camera: c, update(t) {
    const m = moves.reframe(t, { target: [0, 1, 0], angles: HOOK_ANGLES, every: 0.9 }); move(c, m);
    return { dof: m.dof };
  } };
}
// ============ 2: Archaeologists found 3,000-year-old honey in Egyptian tombs. ============
function s2({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}
// ============ 3: And it was still edible. ============
function s3({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return { scene, camera: c, update(t, T) {
    move(c, moves.drift(t, { pos: [0, 1.6, 5], look: [0, 1.2, 0] }));
    return {};
  } };
}

export const SHOTS = [
  { start: 0.00, end: 1.72, build: lit(s1, 'teal'), hook: true },
  { start: 1.72, end: 6.20, build: lit(s2, 'teal') },
  { start: 6.20, end: DURATION + 1, build: lit(s3, 'teal') },
];
