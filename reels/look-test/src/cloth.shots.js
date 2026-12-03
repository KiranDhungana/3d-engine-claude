import * as THREE from 'three';
import { cam, move } from './anim.js';
import { LOOKS, lit, stage, studioFloor } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor } from './perform.js';
import { depthSun } from './soft.js';
import { hut } from './station.js';
// the looks people are judged in: a warm room, the bright studio, cold daylight; close-ups of every kind of skin and hair
const CAST = await loadPeople('doc','docop','parka');
export const CAPTIONS = [], FADES = [], DURATION = 6;
LOOKS.hutL = { stage: { sunDir: [1.6, 5, 3.4], sun: 1.25, sunColor: 0xffe4c0, hemi: 0.3, hemiSky: 0xc6d4e6, hemiGround: 0x5a4230, rim: 0.7, rimColor: 0xa8c8ff, env: 0.3 }, post: { grade: { tint: [1.03, 1, 0.95], sat: 1.06, contrast: 1.08, vignette: 0.36 }, ao: 0.9 } };
LOOKS.day = { stage: { sunDir: [-5, 5, 5], sun: 2.2, sunColor: 0xfff4e4, hemi: 0.7, hemiSky: 0xcfe2f6, hemiGround: 0x9aa0a0, rim: 0.9, env: 0.6, sky: { top: 0x5f86b0, mid: 0x9dbbd6, horizon: 0xdfeaf3, floorC: 0xb0b8b8 } }, post: { grade: { sat: 1.04, contrast: 1.08 }, ao: 0.8 } };

const V = (x, y, z) => new THREE.Vector3(x, y, z);
import { ACTS } from './perform.js';
const D = new URLSearchParams(location.search);
const POSES_ = [['doc', 0.15, 'relaxed', 'neutral'], ['docop', 0.3, 'relaxed', 'neutral'], ['parka', 0.2, 'relaxed', 'happy'], ['doc', 0, 'handsOnHead', 'shock'], ['docop', 0.6, 'handsOnHead', 'scared'], ['parka', 0.9, 'run', 'determined']];
export const SHOTS = POSES_.map(([n, yaw, act, face], i) => ({ start: i, end: i + 1, build: lit(({ makeStage }) => { const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 1, 0], size: 1.8 }); const H = makePerson(CAST[n]); scene.add(H.root); H.root.rotation.y = yaw; const A = actor(H, { seed: i + 1 }); const c = cam(34); return { scene, camera: c, update(t) { A.play(t + 1, [{ at: 0, do: act, face }], {}); move(c, { pos: [0.1, 1.15, 3.3], look: [0, 0.98, 0], fov: 34 }); return {}; } }; }, 'day') }));
