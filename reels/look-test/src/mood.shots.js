import * as THREE from 'three';
import { cam, move } from './anim.js';
import { LOOKS, lit, stage, hill, ground } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor } from './perform.js';
import { depthSun } from './soft.js';
import { hut, outside } from './station.js';
import { lampLight, windowLight, haze } from './light.js';
// every mood of light on two people
const CAST = await loadPeople('doc', 'maya', 'ken', 'anna');
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = [['warmRoom', 'doc', 'anna'], ['coldRoom', 'doc', 'ken'], ['tense', 'ken', 'anna'], ['nightRoom', 'anna', 'doc'], ['candle', 'maya', 'doc'], ['office', 'anna', 'ken'], ['hospital', 'doc', 'maya'], ['sunny', 'ken', 'anna'], ['overcast', 'anna', 'doc'], ['snowDay', 'doc', 'ken'], ['sunset', 'maya', 'anna'], ['moon', 'ken', 'doc']];
export const CAPTIONS = [], FADES = [], DURATION = M.length;
export const SHOTS = M.map(([n, a, b], i) => ({ start: i, end: i + 1, build: lit(({ makeStage }) => { const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 1.2, 0], size: 2.6 }); const inside = i < 7;
  if (inside && i < 5) { hut(scene, { lampAt: [9, 2, 0], lampOn: 0 }); if (n === 'coldRoom') windowLight(scene, { from: [-2.6, 2.3, -0.6], to: [0.2, 0, 0.5] }); else if (n !== 'tense') lampLight(scene, { at: [0.3, 2.15, 0.0], power: n === 'warmRoom' ? 0.7 : 0.9, color: n === 'candle' ? 0xffa048 : 0xffd6a0 }); else haze(scene, { color: 0x1c2430, near: 2, far: 9, dust: [-1.5, 0.4, -1, 1.5, 2.4, 1.2] }); }
  else if (inside) { const w = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), new THREE.MeshStandardMaterial({ color: n === 'office' ? 0xd8d2c4 : 0xc4dcdc, roughness: 0.9 })); w.position.set(0, 2, -1.6); w.receiveShadow = true; scene.add(w); }
  else if (n === 'snowDay') outside(scene, { hutAt: [0.6, 0, -6], n: 260, wind: [3, -1.2, 0.5] }); else { ground(scene, new THREE.MeshStandardMaterial({ color: 0x7a8a5a, roughness: 1 })); hill(scene, -14, -40, 22, 7, new THREE.MeshLambertMaterial({ color: 0x5f7a4a })); hill(scene, 16, -46, 26, 9, new THREE.MeshLambertMaterial({ color: 0x567046 })); }
  const A = makePerson(CAST[a]), B = makePerson(CAST[b]); A.root.position.set(-0.26, 0, 0.1); A.root.rotation.y = 0.25; B.root.position.set(0.32, 0, -0.15); B.root.rotation.y = -0.35; scene.add(A.root, B.root); const pa = actor(A, { seed: 1 }), pb = actor(B, { seed: 7 }); const c = cam(34);
  return { scene, camera: c, update(t) { pa.play(t + 1, [{ at: 0, do: 'explain', face: 'worried*.5', look: B.face }], {}); pb.play(t + 1, [{ at: 0, do: 'think', face: 'confused*.4', look: A.face }], {}); move(c, { pos: [0.15, 1.5, 2.1], look: [0.02, 1.4, 0], fov: 34 }); return {}; } }; }, n) }));
