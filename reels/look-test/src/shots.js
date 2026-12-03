import * as THREE from 'three';
import { cam, move } from './anim.js';
import { LOOKS, lit, stage, studioFloor } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor } from './perform.js';
import { depthSun } from './soft.js';
import { hut } from './station.js';
// the looks people are judged in: a warm room, the bright studio, cold daylight; close-ups of every kind of skin and hair
const N = ['docop', 'anna', 'maya', 'ken', 'walt', 'meteo'];
const CAST = await loadPeople(...N);
export const CAPTIONS = [], FADES = [], DURATION = N.length * 2;
LOOKS.hutL = { stage: { sunDir: [1.6, 5, 3.4], sun: 1.25, sunColor: 0xffe4c0, hemi: 0.3, hemiSky: 0xc6d4e6, hemiGround: 0x5a4230, rim: 0.7, rimColor: 0xa8c8ff, env: 0.3 }, post: { grade: { tint: [1.03, 1, 0.95], sat: 1.06, contrast: 1.08, vignette: 0.36 }, ao: 0.9 } };
LOOKS.day = { stage: { sunDir: [-5, 5, 5], sun: 2.2, sunColor: 0xfff4e4, hemi: 0.7, hemiSky: 0xcfe2f6, hemiGround: 0x9aa0a0, rim: 0.9, env: 0.6, sky: { top: 0x5f86b0, mid: 0x9dbbd6, horizon: 0xdfeaf3, floorC: 0xb0b8b8 } }, post: { grade: { sat: 1.04, contrast: 1.08 }, ao: 0.8 } };
const F = { docop: ['determined', 'tense'], anna: ['happy', 'joy'], maya: ['worried', 'calm'], ken: ['surprised', 'calm'], walt: ['sad', 'sad'], meteo: ['laugh', 'joy'] };
const one = (n, i, room, yaw) => ({ makeStage }) => {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 1.5, 0], size: 1.2 }); if (room) hut(scene, { lampAt: [0.8, 2.15, -0.9] }); const H = makePerson(CAST[n]); scene.add(H.root); H.root.rotation.y = yaw; const A = actor(H, { seed: i + 1 }); const l = new THREE.PointLight(0xfff0dc, 1.6, 5, 1.6); l.position.set(-0.6, 1.9, 2); if (room) scene.add(l); const c = cam(28);
  return { scene, camera: c, update(t) { A.play(t + 0.5, [{ at: 0, do: 'relaxed', face: F[n][0], look: new THREE.Vector3(0.2, 1.6, 3) }], { mood: F[n][1] }); H.root.updateMatrixWorld(true); const f = H.face.getWorldPosition(new THREE.Vector3()); move(c, { pos: [f.x + 0.06, f.y + 0.03, f.z + 1.0], look: [f.x, f.y + 0.01, f.z], fov: 28 }); return {}; } };
};
const W = [['hutL', true, 0.35], ['hutL', true, -0.5], ['day', false, 0.3], ['day', false, -0.6], ['hutL', true, 0.1], ['day', false, 0.5]];
export const SHOTS = N.map((n, i) => ({ start: i * 2, end: i * 2 + 2, build: lit(one(n, i, W[i][1], W[i][2]), W[i][0]) }));
