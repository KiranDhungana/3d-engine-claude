import * as THREE from 'three';
import { cam, place, range, easeInOut, clamp } from './anim.js';
import { lit, stage } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor } from './perform.js';
import { depthSun } from './soft.js';
import { labelTex } from './things.js';
import { loadMotions, mocap } from './mocap.js';
import { loadWorld, useSky } from './world.js';
import { follow } from './operator.js';

// before / after: the same action twice; first the camera locked dead-on its framing, then an operator who lags and settles
const CAST = await loadPeople('ken');
const MO = await loadMotions();
const W = await loadWorld({ skies: ['potsdamer_platz'], surfaces: ['asphalt_02', 'red_brick_03'] });
const give = (p, seed) => { p.A = actor(p, { seed }); p.play = (t, b, o) => p.A.play(t, b, o); p.M = mocap(p, MO); return p; };
const SH = 3.2;

export const CAPTIONS = [[0, 'walking past'], [SH * 2, 'stopping short'], [SH * 4, 'turning to camera', SH * 6 - 0.1]];
export const DURATION = SH * 6;
export const FADES = [];

function street(scene) {
  const rd = new THREE.Mesh(new THREE.PlaneGeometry(40, 14), W.surface('asphalt_02', { w: 40, h: 14, size: 3 })); rd.rotation.x = -Math.PI / 2; rd.receiveShadow = true; scene.add(rd);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 7), W.surface('red_brick_03', { w: 40, h: 7, size: 2.2 })); wall.position.set(0, 3.5, -2.6); wall.receiveShadow = true; scene.add(wall);
  useSky(scene, W.sky.potsdamer_platz, { sunAt: 0.9, show: true, blur: 0.15 });
}
function tag(scene, c, after) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.16), new THREE.MeshBasicMaterial({ map: labelTex(after ? 'OPERATOR' : 'LOCKED', { bg: after ? '#e0482a' : '#6a6a6a', fg: '#fff', w: 384, h: 128, font: 'bold 56px Arial Black, Arial' }), toneMapped: false, depthTest: false }));
  m.renderOrder = 99; m.userData.text = true; c.add(m); m.position.set(0, 0.62, -2.2); scene.add(c);
}
const base = (makeStage, after) => { const scene = stage(makeStage, 10); depthSun(scene, { at: [0, 1.2, 0], size: 9 }); street(scene); const c = cam(34); tag(scene, c, after); return { scene, c }; };

// 1: he walks past at a steady pace
const walkX = t => -2.6 + t * 1.45;
function walkPast(after) {
  return ({ makeStage }) => {
    const { scene, c } = base(makeStage, after);
    const P = give(makePerson(CAST.ken), 2); P.root.rotation.y = Math.PI / 2; scene.add(P.root);
    const frame = tt => ({ pos: [walkX(tt) + 1.1, 1.35, 3.6], look: [walkX(tt), 1.15, 0] });
    return { scene, camera: c, update(t, T) {
      P.root.position.set(walkX(t), 0, 0); P.play(t, [{ at: 0, do: 'stand', face: 'neutral', look: 'away' }], { T }); P.M.pose('Walk_Loop', t);
      if (after) follow(c, t, frame, { rig: 'handheld' }); else { const f = frame(t); place(c, f.pos, f.look); }
      return {};
    } };
  };
}
// 2: he walks, then stops short; the operator overshoots a little and settles
const STOP = 1.5, BRK = 0.35;
const stopX = t => { const u = clamp((t - STOP) / BRK); return -2.4 + 1.45 * Math.min(t, STOP) + 1.45 * BRK * (u - u * u / 2); };
function stopShort(after) {
  return ({ makeStage }) => {
    const { scene, c } = base(makeStage, after);
    const P = give(makePerson(CAST.ken), 3); P.root.rotation.y = Math.PI / 2; scene.add(P.root);
    const frame = tt => ({ pos: [stopX(tt) + 0.9, 1.4, 3.2], look: [stopX(tt), 1.2, 0] });
    return { scene, camera: c, update(t, T) {
      P.root.position.set(stopX(t), 0, 0); const k = easeInOut(range(t, STOP - 0.05, STOP + BRK));
      P.play(t, [{ at: 0, do: 'stand', face: 'neutral', look: 'away' }, { at: STOP + 0.2, do: 'stand', face: 'surprised', look: 'away' }], { T });
      P.M.pose([['Walk_Loop', t, 1 - k], ['Idle_Loop', t, k]]);
      if (after) follow(c, t, frame, { rig: 'steadicam' }); else { const f = frame(t); place(c, f.pos, f.look); }
      return {};
    } };
  };
}
// 3: he hears something, turns to camera, the camera pushes in on his face
const TURN = 0.9;
function turnPush(after) {
  return ({ makeStage }) => {
    const { scene, c } = base(makeStage, after);
    const P = give(makePerson(CAST.ken), 4); P.root.position.set(0, 0, 0.4); scene.add(P.root); P.root.updateMatrixWorld(true);
    const fy = P.face.getWorldPosition(new THREE.Vector3()).y;   // his face height, measured
    const frame = tt => { const k = easeInOut(range(tt, TURN + 0.15, TURN + 1.0)); return { pos: [0.45 - k * 0.3, fy * 0.85 + k * fy * 0.15, 4.2 - k * 2.0], look: [0, fy * 0.7 + k * fy * 0.28, 0.4] }; };
    return { scene, camera: c, update(t, T) {
      P.root.rotation.y = -1.3 + easeInOut(range(t, TURN, TURN + 0.45)) * 1.3;
      P.play(t, [{ at: 0, do: 'stand', face: 'neutral', look: 'away' }, { at: TURN, do: 'stand', face: 'shock', look: c }], { T });
      P.M.pose('Idle_Loop', t, { keepHead: true });
      if (after) follow(c, t, frame, { rig: 'handheld' }); else { const f = frame(t); place(c, f.pos, f.look); }
      return {};
    } };
  };
}

export const SHOTS = [
  { start: 0, end: SH, build: lit(walkPast(false), 'overcast'), qaIgnore: ['text'] },
  { start: SH, end: SH * 2, build: lit(walkPast(true), 'overcast'), qaIgnore: ['text'] },
  { start: SH * 2, end: SH * 3, build: lit(stopShort(false), 'overcast'), qaIgnore: ['text'] },
  { start: SH * 3, end: SH * 4, build: lit(stopShort(true), 'overcast'), qaIgnore: ['text'] },
  { start: SH * 4, end: SH * 5, build: lit(turnPush(false), 'overcast'), qaIgnore: ['text'] },
  { start: SH * 5, end: DURATION + 1, build: lit(turnPush(true), 'overcast'), qaIgnore: ['text'] },
];
