import * as THREE from 'three';
import { cam, move } from './anim.js';
import { LOOKS, lit, stage, studioFloor } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor } from './perform.js';
import { depthSun } from './soft.js';
import { WORDS } from './words.js';
import { hut } from './station.js';
// the looks people are judged in: a warm room, the bright studio, cold daylight; close-ups of every kind of skin and hair
const N = ['docop', 'anna', 'maya', 'ken', 'walt', 'meteo'];
const CAST = await loadPeople(...N);
export const CAPTIONS = [], FADES = [], DURATION = 9.4;
LOOKS.hutL = { stage: { sunDir: [1.6, 5, 3.4], sun: 1.25, sunColor: 0xffe4c0, hemi: 0.3, hemiSky: 0xc6d4e6, hemiGround: 0x5a4230, rim: 0.7, rimColor: 0xa8c8ff, env: 0.3 }, post: { grade: { tint: [1.03, 1, 0.95], sat: 1.06, contrast: 1.08, vignette: 0.36 }, ao: 0.9 } };
LOOKS.day = { stage: { sunDir: [-5, 5, 5], sun: 2.2, sunColor: 0xfff4e4, hemi: 0.7, hemiSky: 0xcfe2f6, hemiGround: 0x9aa0a0, rim: 0.9, env: 0.6, sky: { top: 0x5f86b0, mid: 0x9dbbd6, horizon: 0xdfeaf3, floorC: 0xb0b8b8 } }, post: { grade: { sat: 1.04, contrast: 1.08 }, ao: 0.8 } };
const F = { docop: ['determined', 'tense'], anna: ['happy', 'joy'], maya: ['worried', 'calm'], ken: ['surprised', 'calm'], walt: ['sad', 'sad'], meteo: ['laugh', 'joy'] };

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const talkShot = (n, i, yaw, beats, mood, d) => ({ makeStage }) => { const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 1.5, 0], size: 1.2 }); hut(scene, { lampAt: [0.8, 2.15, -0.9] }); const H = makePerson(CAST[n]); scene.add(H.root); H.root.rotation.y = yaw; const A = actor(H, { seed: i + 1 }); const l = new THREE.PointLight(0xfff0dc, 1.6, 5, 1.6); l.position.set(-0.6, 1.9, 2); scene.add(l); const c = cam(28); const f0 = V();
  return { scene, camera: c, update(t, T) { A.play(t, beats, { mood, T, words: WORDS }); H.root.updateMatrixWorld(true); const f = H.face.getWorldPosition(V()); f.lerp(V(0, f.y, 0.1), 0.5); move(c, { pos: [f.x + 0.12, f.y + 0.03, f.z + d - t * 0.02], look: [f.x, f.y - 0.05, f.z], fov: 28 }); return {}; } }; };
const at = V(0.15, 1.6, 3);
export const SHOTS = [
  { start: 0, end: 3.55, build: lit(talkShot('docop', 0, 0.12, [{ at: 0, do: 'explain', face: 'determined*.6', look: at, speak: true }, { at: 2.0, do: 'handToHeart', face: 'worried*.6', look: at, speak: true }], 'tense', 1.25), 'hutL') },
  { start: 3.55, end: 7.08, build: lit(talkShot('meteo', 3, -0.15, [{ at: 0, do: 'showman', face: 'happy*.7', look: at, speak: true }, { at: 1.9, do: 'disbelief', face: 'surprised*.5', look: at, speak: true }], 'joy', 1.25), 'hutL') },
  { start: 7.08, end: 10, build: lit(talkShot('anna', 6, 0.1, [{ at: 0, do: 'explain', face: 'sad*.4', look: at, speak: true }, { at: 1.2, do: 'relaxed', face: 'relief*.6+happy*.3', look: at, speak: true }], 'calm', 1.15), 'hutL') },
];
