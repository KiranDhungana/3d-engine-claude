import * as THREE from 'three';
import { V, cam, place, range, easeInOut, moves, move } from './anim.js';
import { LOOKS, lit, stage } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor, ACTS } from './perform.js';
import { depthSun } from './soft.js';
import { take, TOOLS } from './grips.js';
import { hut, tableWood } from './station.js';
const CAST = await loadPeople('doc', 'ken');
LOOKS.hutL = { stage: { sunDir: [1.6, 5, 3.4], sun: 1.25, sunColor: 0xffe4c0, hemi: 0.3, hemiSky: 0xc6d4e6, hemiGround: 0x5a4230, rim: 0.7, rimColor: 0xa8c8ff, env: 0.3 }, post: { grade: { tint: [1.03, 1, 0.95], sat: 1.06, contrast: 1.08, vignette: 0.3 }, ao: 0.9 } };
export const CAPTIONS = [], FADES = [], DURATION = 8;
const room = (makeStage) => { const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 1.1, 0.3], size: 2 }); hut(scene, { lampAt: [0.8, 2.15, -0.9] }); const l = new THREE.PointLight(0xfff0dc, 2, 5, 1.6); l.position.set(-0.6, 1.9, 2); scene.add(l); return scene; };
function s1({ makeStage }) {   // writes on a page on the table
  const scene = room(makeStage), tb = tableWood({ w: 1.1, d: 0.5, h: 0.98 }); tb.position.set(0, 0, 0.55); scene.add(tb); const H = makePerson(CAST.doc); scene.add(H.root); const A = actor(H, { seed: 1 }); take(H, 'r', 'pen'); const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.27), new THREE.MeshStandardMaterial({ color: 0xf6f1e4, roughness: 0.9 })); pg.rotation.x = -Math.PI / 2; pg.position.set(-0.06, 0.984, 0.42); pg.receiveShadow = true; scene.add(pg); const c = cam(34);
  return { scene, camera: c, update(t) { const P = V(-0.11 + 0.1 * ((t * 0.6) % 1), 0.988 + 0.004 * Math.max(0, Math.sin(t * 22)), 0.4 + 0.012 * Math.sin(t * 15)); A.play(t, [{ at: 0, do: () => ({ spine: [0.22, 0, 0], head: [0.3, 0, 0.04], armR: { tip: P, dir: [-0.05, -0.8, 0.35], pole: [-1, -0.2, -0.2] }, armL: { to: V(0.16, 1.0, 0.42), pole: [0.9, -0.4, -0.2], palm: [0, -1, 0] }, hands: { l: 'flat' } }), face: 'determined*.5', look: P }], { mood: 'calm' }); move(c, { pos: [0.42, 1.42, 1.35], look: [-0.02, 1.16, 0.3], fov: 34 }); return {}; } };
}
function s2({ makeStage }) {   // drinks: the rim comes to his lips
  const scene = room(makeStage); const H = makePerson(CAST.ken); scene.add(H.root); const A = actor(H, { seed: 4 }); take(H, 'r', 'mug'); const c = cam(34);
  return { scene, camera: c, update(t) { A.play(t, [{ at: 0, do: () => ({ lSh: [0.1, 0, 0.14], armR: { to: V(-0.12, 1.15, 0.36), pole: [-0.9, -0.7, 0], palm: [1, 0, 0] } }), face: 'happy', look: V(0.5, 1.6, 2) }, { at: 0.8, do: () => ({ head: [-0.12, 0, 0], lSh: [0.1, 0, 0.14], armR: { tip: { on: 'mouth', off: [0, -0.005, 0.012] }, pole: [-0.9, -0.6, 0.1] } }), face: 'dreamy', look: V(0, 1.4, 2), e: 0.8 }, { at: 2.6, do: () => ({ lSh: [0.1, 0, 0.14], armR: { to: V(-0.1, 1.22, 0.4), pole: [-0.9, -0.7, 0], palm: [1, 0, 0] } }), face: 'relief', look: V(0.5, 1.6, 2) }], { mood: 'calm' }); move(c, { pos: [0.5, 1.5, 1.5], look: [-0.05, 1.4, 0.1], fov: 34 }); return {}; } };
}
export const SHOTS = [{ start: 0, end: 4, build: lit(s1, 'hutL') }, { start: 4, end: 9, build: lit(s2, 'hutL') }];
