import * as THREE from 'three';
import { V, cam, place, easeInOut, range } from './anim.js';
import { mats, ground, hill, joseon, pose, STAND, lit, stage } from './lib.js';
import { makeStick, walkPose, POSES, talkAt, blinkAt } from './stick.js';

export const DURATION = 8;
export const CAPTIONS = [];
export const FADES = [];

function s1({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 6); ground(scene, X.courtyard);
  const a = makeStick({ face: 'happy' }); scene.add(a.root);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    pose(a, t, POSES.wave(t)); a.setBlink(blinkAt(t));
    place(c, [0.6, 1.4, 3.6 - t * 0.2], [0, 1.25, 0]);
    return { dof: { focus: 3.4, aperture: 0.002, maxblur: 0.006 } };
  } };
}
function s2({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 8); ground(scene, X.grass); hill(scene, 0, -60, 30, 8, X.grassDark);
  const cols = [0x1b1b1f, 0x2a4f9e, 0xb3312a];
  const faces = ['shock', 'angry', 'worried'];
  const ps = [POSES.shockHands, POSES.fists, POSES.think];
  const S = cols.map((col, i) => { const s = makeStick({ color: col, face: faces[i] }); s.root.position.set((i - 1) * 0.62, 0, -i * 0.1); s.root.rotation.y = (1 - i) * 0.2; scene.add(s.root); return s; });
  const c = cam(34);
  return { scene, camera: c, update(t) {
    S.forEach((s, i) => { pose(s, t + i, ps[i]); s.setBlink(blinkAt(t, 3, i)); });
    place(c, [0, 1.3, 6.4], [0, 1.15, 0]);
    return { dof: { focus: 6.4, aperture: 0.0015, maxblur: 0.006 } };
  } };
}
function s3({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 10); ground(scene, X.dirt);
  const a = makeStick({ face: 'grin', color: 0x2f7a3e }); scene.add(a.root);
  const h = joseon('archer'); h.root.position.x = 1.0; scene.add(h.root);
  const c = cam(34);
  return { scene, camera: c, update(t) {
    const z = (t - 4) * 1.2;
    a.setPose(walkPose(t, 1.8)); a.root.position.set(-0.4, 0, z);
    h.setPose(walkPose(t + 0.3, 1.8)); h.root.position.z = z;
    a.setLook(0.6, 0.1);
    place(c, [3.2, 1.3, z + 2.6], [0.2, 1.0, z]);
    return {};
  } };
}
function s4({ makeStage }) {
  const X = mats(); const scene = stage(makeStage, 5); ground(scene, X.grass);
  const a = makeStick({ face: 'grin' }); scene.add(a.root);
  const c = cam(30);
  return { scene, camera: c, update(t) {
    pose(a, t, POSES.shrug); a.setMouth(talkAt(t)); a.setBlink(blinkAt(t, 2.5));
    place(c, [0.25, 1.75, 1.5], [0, 1.65, 0]);
    return { dof: { focus: 1.5, aperture: 0.004, maxblur: 0.01 } };
  } };
}
export const SHOTS = [
  { start: 0, end: 2, build: lit(s1, 'studio') },
  { start: 2, end: 4, build: lit(s2, 'field') },
  { start: 4, end: 6, build: lit(s3, 'field') },
  { start: 6, end: 8, build: lit(s4, 'gold') },
];
