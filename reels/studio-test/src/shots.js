import * as THREE from 'three';
import { cam, move, moves, HOOK_ANGLES } from './anim.js';
import { lit, stage, studioFloor } from './lib.js';
import { makeStick, POSES } from './stick.js';
import { makeHand } from './hands.js';

export const DURATION = 8;
export const CAPTIONS = [[0.1, 'this coin'], [2.9, 'is worth'], [5.3, 'a fortune']];
export const FADES = [];
const gold = () => new THREE.MeshStandardMaterial({ color: 0xe8b84a, metalness: 0.9, roughness: 0.25 });
const coin = (r = 0.06) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.16, 40), gold()); c.castShadow = true; c.userData.tag = 'coin'; return c; };

function s1({ makeStage }) {
  const scene = stage(makeStage, 3); studioFloor(scene, 'teal');
  const h = makeHand({ side: 'r', sleeve: 0x2c63b8 }); h.position.set(0, 1.0, 0); h.rotation.set(0.25, 0.4, -0.2); scene.add(h); h.pose('pinch');
  const c = coin(0.07); h.hand.fingers[0].segs[2].add(c); c.position.set(0.0, 0.03, 0.03); c.rotation.set(1.2, 0, 0.3);
  const C = cam(30);
  return { scene, camera: C, update(t) {
    h.rotation.y = 0.4 + Math.sin(t * 1.2) * 0.12; c.rotation.y = t * 1.5;
    const m = moves.reframe(t, { target: [0, 1.13, 0.05], angles: HOOK_ANGLES, every: 0.9 }); move(C, m);
    return { dof: m.dof, bloom: 0.4 };
  } };
}
function s2({ makeStage }) {
  const scene = stage(makeStage, 6); studioFloor(scene, 'orange');
  const p = makeStick({ outfit: 'shirt', outfitColor: 0xf4f1ea, hair: 'curly', hairColor: 0x3a2416 }); scene.add(p.root);
  const c = coin(0.05); p.j.rWr.add(c); c.position.set(0, -0.12, 0.05); c.rotation.x = 1.4;
  const C = cam(34);
  return { scene, camera: C, update(t, T) {
    p.act(t, [[0, 'surprised', { rSh: [-1.45, 0, -0.3], rEl: [-1.55, 0, 0.25] }, { hands: { r: 'pinch', l: 'open' } }], [0.9, 'shock', { rSh: [-1.6, 0, -0.3], rEl: [-1.45, 0, 0.25], lSh: [-0.3, 0, 2.4], lEl: [-0.5, 0, 1.6] }, { hands: { r: 'pinch', l: 'open' } }]]);
    move(C, moves.talk(t, { head: p.j.head, body: p.root, side: 1, dist: 1.9 }));
    return { dof: { focus: 1.9, aperture: 0.003, maxblur: 0.01 } };
  } };
}
function s3({ makeStage }) {
  const scene = stage(makeStage, 3); studioFloor(scene, 'pink');
  for (let i = 0; i < 9; i++) { const c = coin(0.08); if (i < 8) c.userData.tag = null; c.position.set(0, 0.012 + i * 0.026, 0); c.rotation.y = i; scene.add(c); }
  const h = makeHand({ side: 'r', sleeve: 0x2c2c34 }); h.pose('point'); h.rotation.set(0.2, -0.5, Math.PI / 2 + 0.25); scene.add(h);
  const C = cam(30);
  return { scene, camera: C, update(t) {
    const k = Math.min(1, t / 1.2); h.position.set(0.42 - k * 0.25, 0.3, 0.08);
    const m = moves.macro(t, { target: [0.05, 0.18, 0.1], dir: [0.5, 0.45, 1], dist: 0.9 }); move(C, m);
    return { dof: m.dof, bloom: 0.4 };
  } };
}
export const SHOTS = [
  { start: 0, end: 2.8, build: lit(s1, 'teal'), hook: true },
  { start: 2.8, end: 5.2, build: lit(s2, 'orange') },
  { start: 5.2, end: 8.5, build: lit(s3, 'pink') },
];
