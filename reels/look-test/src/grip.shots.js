import * as THREE from 'three';
import { cam, move } from './anim.js';
import { LOOKS, lit, stage } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor } from './perform.js';
import { depthSun } from './soft.js';
import { take } from './grips.js';
// every grip, close: a hand holding each thing, and tool tips on red dots
const CAST = await loadPeople('doc');
LOOKS.day = { stage: { sunDir: [-4, 5, 5], sun: 2.0, sunColor: 0xfff4e4, hemi: 0.7, hemiSky: 0xcfe2f6, hemiGround: 0x9aa0a0, rim: 0.9, env: 0.6, sky: { top: 0x5f86b0, mid: 0x9dbbd6, horizon: 0xdfeaf3, floorC: 0xb0b8b8 } }, post: { grade: { sat: 1.04, contrast: 1.08 }, ao: 0.8 } };
const V = (x, y, z) => new THREE.Vector3(x, y, z), N = ['pen', 'scalpel', 'syringe', 'spoon', 'scissors', 'knife', 'hammer', 'torch', 'phone', 'handset', 'mug', 'cup', 'bottle', 'ball', 'coin', 'paper', 'book', 'brush'];
export const CAPTIONS = [], FADES = [], DURATION = N.length;
export const SHOTS = N.map((n, i) => ({ start: i, end: i + 1, build: lit(({ makeStage }) => { const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 1.2, 0.3], size: 1 }); const H = makePerson(CAST.doc); scene.add(H.root); take(H, 'r', n); const tipped = ['pen', 'scalpel', 'syringe', 'spoon', 'scissors', 'brush'].includes(n), T = V(0.0, 1.12, 0.46); if (tipped) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff2020 })); d.position.copy(T); scene.add(d); }
  const A = actor(H, { seed: i + 1 }); const c = cam(28); return { scene, camera: c, update(t) { A.play(t + 1, [{ at: 0, do: () => ({ lSh: [0.1, 0, 0.2], head: [0.15, -0.1, 0], armR: tipped ? { tip: T, pole: [-0.9, -0.5, 0] } : { to: V(-0.08, 1.2, 0.42), pole: [-0.8, -0.8, 0], palm: n === 'book' ? [0, 1, 0] : [1, 0, -0.1] }, hands: { l: 'relaxed', r: 'fist' } }), face: 'neutral', look: V(0, 1.2, 0.5) }], { life: 0.2 }); const g = H.grip('r'); move(c, { pos: [g.x + 0.34, g.y + 0.16, g.z + 0.5], look: [g.x + 0.01, g.y + 0.0, g.z], fov: 28 }); return {}; } }; }, 'day') }));
