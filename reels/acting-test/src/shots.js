import * as THREE from 'three';
import { cam, move, moves, frameOn } from './anim.js';
import { clouds } from './props.js';
import { lit, stage } from './lib.js';
import { makeStick, POSES } from './stick.js';
import { cityStreet } from './city.js';

export const DURATION = 14;
export const CAPTIONS = [[3.6, 'he said'], [6.6, 'no way'], [11.2, 'everyone']];
export const FADES = [];
// fake word timings for the test (a real reel uses src/words.js from wordsjs.py)
const WORDS = []; for (let t = 0.1; t < 14; t += 0.42) WORDS.push([t, t + 0.3, 'word']);

function world(makeStage, extra = true) {
  const scene = stage(makeStage, 30); cityStreet(scene, { seed: 4, tank: false });
  const A = makeStick({ outfit: 'stripes', outfitColor: 0x2c63b8, hair: 'short', hairColor: 0x3a2416, color: 0x1e1e24 });
  const B = makeStick({ outfit: 'dress', outfitColor: 0xc23b3b, hair: 'bob', hairColor: 0x161214, color: 0x1e1e24 });
  A.root.position.set(-0.55, 0.18, 2); A.root.rotation.y = Math.PI / 2; B.root.position.set(0.55, 0.18, 2); B.root.rotation.y = -Math.PI / 2;
  scene.add(A.root, B.root);
  let C = null; if (extra) { C = makeStick({ outfit: 'apron', outfitColor: 0x6b8f4e, hair: 'curly', hairColor: 0x7a4a22 }); C.root.position.set(0, 0.18, 1.0); scene.add(C.root); }
  return { scene, A, B, C };
}
function t1({ makeStage }) {
  const { scene, A, B } = world(makeStage, false); scene.add(clouds({ y: 62 }));
  const c = cam(42);
  return { scene, camera: c, update(t) { A.act(t, [[0, 'happy', POSES.stand]]); B.act(t, [[0, 'neutral', POSES.stand]]); move(c, moves.descent(t, { target: [0, 0, 20], T: 3.5, focus: [0, 1.2, 2] })); return { bloom: 0.25 }; } };
}
function t2({ makeStage }) {
  const { scene, A, B } = world(makeStage, false); const c = cam(34);
  return { scene, camera: c, update(t, T) {
    A.act(t, [[0, 'smug', POSES.explain, { speak: true }], [1.2, 'laugh', POSES.laughing, { speak: true }], [2.2, 'smirk', POSES.hipsHands]], { T, words: WORDS, lookAt: B.j.head });
    B.act(t, [[0, 'neutral', POSES.stand]], { lookAt: A.j.head, seed: 2 });
    move(c, moves.talk(t, { head: A.j.head, body: A.root, side: -1 }));
    return { dof: { focus: 1.6, aperture: 0.004, maxblur: 0.012 } };
  } };
}
function t3({ makeStage }) {
  const { scene, A, B } = world(makeStage, false); const c = cam(36);
  return { scene, camera: c, update(t, T) {
    B.act(t, [[0, 'confused', POSES.think], [0.9, 'shock', POSES.shockHands], [1.8, 'angry', POSES.fists, { speak: true }]], { T, words: WORDS, lookAt: A.j.head, seed: 2 });
    A.act(t, [[0, 'smirk', POSES.hipsHands]], { lookAt: B.j.head });
    move(c, moves.ots(t, { speaker: B.j.head, listener: A.j.head, side: 1 }));
    return { dof: { focus: 1.4, aperture: 0.003, maxblur: 0.01 } };
  } };
}
function t4({ makeStage }) {
  const { scene, A, B, C } = world(makeStage); const c = cam(40);
  return { scene, camera: c, update(t) {
    A.act(t, [[0, 'worried', POSES.stand]]); B.act(t, [[0, 'annoyed', POSES.armsCrossed]], { seed: 2 }); C.act(t, [[0, 'sleepy', POSES.stand]], { seed: 4 });
    move(c, moves.topDown(t, { target: [0, 0, 1.6], h: 8 }));
    return {};
  } };
}
function t5({ makeStage }) {
  const { scene, A, B, C } = world(makeStage); const c = cam(36);
  return { scene, camera: c, update(t) {
    A.act(t, [[0, 'scared', POSES.cower], [1.6, 'sad', POSES.facepalm]], { lookAt: B.j.head });
    B.act(t, [[0, 'proud', POSES.armsCrossed], [1.4, 'grin', POSES.wave]], { seed: 2 });
    C.act(t, [[0, 'surprised', POSES.shockHands], [1.0, 'happy', POSES.stand]], { seed: 4, lookAt: A.j.head });
    const f = frameOn([A.root, B.root, C.root], { dir: [0.15, 0.12, 1], pad: 1.05 }); f.pos[2] -= t * 0.2; move(c, f);
    return { dof: { focus: 4, aperture: 0.0015, maxblur: 0.006 } };
  } };
}
export const SHOTS = [
  { start: 0, end: 3.5, build: lit(t1, 'field') },
  { start: 3.5, end: 6.5, build: lit(t2, 'field'), in: 'whip', qaIgnore: ['person2'] },
  { start: 6.5, end: 9, build: lit(t3, 'field'), in: 'whipRight', qaIgnore: ['person1'] },
  { start: 9, end: 11, build: lit(t4, 'field'), in: 'zoom' },
  { start: 11, end: 14.5, build: lit(t5, 'field'), in: 'whipUp' },
];
