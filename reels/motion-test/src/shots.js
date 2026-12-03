import * as THREE from 'three';
import { V, cam, place, moves, move, frameOn, range, easeInOut } from './anim.js';
import { lit, stage, studioFloor } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor } from './perform.js';
import { depthSun } from './soft.js';
import { labelTex } from './things.js';
import { loadMotions, mocap } from './mocap.js';

// the motion test: the same man twice, the old hand-made motion on the left, recorded motion on the right
const CAST = await loadPeople('ken');
const MO = await loadMotions();
const W3 = () => new THREE.Vector3();
const give = (p, seed, o = {}) => { p.A = actor(p, { seed, ...o }); p.root.updateMatrixWorld(true); p.play = (t, b, opt) => p.A.play(t, b, opt); return p; };
const SH = 3.4;   // seconds a shot

export const CAPTIONS = [
  [0.0, 'talking'], [SH, 'running'], [SH * 2, 'getting hit'], [SH * 3, 'dancing'], [SH * 4, 'sitting'], [SH * 5, 'falling'], [SH * 6, 'walking', SH * 7 - 0.1],
];
export const DURATION = SH * 7;
export const FADES = [];

function tag(text, x, color) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.3), new THREE.MeshBasicMaterial({ map: labelTex(text, { bg: color, fg: '#ffffff', w: 384, h: 128, font: 'bold 72px Arial Black, Arial' }), toneMapped: false }));
  m.position.set(x * 0.8, 2.35, 0); m.userData.text = true; return m;
}
// one comparison shot: old beats on the left man, a recorded clip on the right man
function pair(oldBeats, clip, { seat = false, cut = 0, face = 'neutral', newFace = null, opt = {} } = {}) {
  return ({ makeStage }) => {
    const scene = stage(makeStage, 6); studioFloor(scene, 'teal'); depthSun(scene, { at: [0, 1.1, 0], size: 4 });
    const A = give(makePerson(CAST.ken), 1), B = give(makePerson(CAST.ken), 1);
    A.root.position.set(-0.85, 0, 0); B.root.position.set(0.85, 0, 0); A.root.rotation.y = 0.12; B.root.rotation.y = -0.12; scene.add(A.root, B.root);
    const M = mocap(B, MO);
    scene.add(tag('OLD', -0.85, '#7a7a7a'), tag('NEW', 0.85, '#e0482a'));
    if (seat) for (const x of [-0.85, 0.85]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.46, 0.5), new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.7 })); s.position.set(x, 0.23, -0.2); s.castShadow = s.receiveShadow = true; scene.add(s); }
    const c = cam(34);
    return { scene, camera: c, update(t, T) {
      A.play(t, oldBeats, { mood: 'calm', T });
      B.play(t, [{ at: 0, do: 'stand', face: newFace || face, look: 'away' }], { T });
      M.pose(clip, t + cut, opt);
      move(c, moves.drift(t, { pos: [0.0, 1.3, 6.4], look: [0, 1.1, 0], push: 0.12, sway: 0.08 }));
      return {};
    } };
  };
}
// a walk across the frame on the new motion only, the camera tracking
function walk({ makeStage }) {
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal'); depthSun(scene, { at: [0, 1.1, 0], size: 8 });
  const B = give(makePerson(CAST.ken), 2); B.root.rotation.y = Math.PI / 2; scene.add(B.root); const M = mocap(B, MO);
  scene.add(tag('NEW', 0, '#e0482a')); const lab = scene.children[scene.children.length - 1];
  const c = cam(34);
  return { scene, camera: c, update(t, T) {
    const x = -2.6 + t * 1.45; B.root.position.set(x, 0, 0); lab.position.x = x;
    B.play(t, [{ at: 0, do: 'stand', face: 'happy', look: 'away' }], { T });
    M.pose('Walk_Loop', t);
    place(c, [x + 1.2, 1.3, 5.2], [x, 1.0, 0]);
    return {};
  } };
}

export const SHOTS = [
  { start: 0, end: SH, build: lit(pair([{ at: 0, do: 'explain', face: 'smirk' }, { at: 1.6, do: 'shrug', face: 'laugh' }], 'Idle_Talking_Loop', { face: 'smirk' }), 'teal'), qaIgnore: ['faces', 'text'] },
  { start: SH, end: SH * 2, build: lit(pair([{ at: 0, do: 'run', face: 'determined' }], 'Jog_Fwd_Loop', { face: 'determined' }), 'teal'), qaIgnore: ['faces', 'text'] },
  { start: SH * 2, end: SH * 3, build: lit(pair([{ at: 0, do: 'stand' }, { at: 0.6, do: 'startle', face: 'wince', e: 1.4 }, { at: 1.6, do: 'stagger', face: 'wince' }], 'Hit_Chest', { cut: -0.6, face: 'wince' }), 'teal'), qaIgnore: ['faces', 'text'] },
  { start: SH * 3, end: SH * 4, build: lit(pair([{ at: 0, do: 'cheer', face: 'glee' }, { at: 1.5, do: 'pump', face: 'laugh' }], 'Dance_Loop', { face: 'glee' }), 'teal'), qaIgnore: ['faces', 'text'] },
  { start: SH * 4, end: SH * 5, build: lit(pair([{ at: 0, do: 'sitSlump', face: 'neutral' }], 'Sitting_Talking_Loop', { seat: true, face: 'neutral' }), 'teal'), qaIgnore: ['faces', 'text'] },
  { start: SH * 5, end: SH * 6, build: lit(pair([{ at: 0, do: 'stand' }, { at: 0.5, do: 'stagger', face: 'wince' }, { at: 1.3, do: 'cower', face: 'scared' }], 'Death01', { cut: -0.5, face: 'wince' }), 'teal'), qaIgnore: ['faces', 'text'] },
  { start: SH * 6, end: DURATION + 1, build: lit(walk, 'teal'), qaIgnore: ['faces', 'text'] },
];
