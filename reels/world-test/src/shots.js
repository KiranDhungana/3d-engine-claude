import * as THREE from 'three';
import { cam, place, moves, move } from './anim.js';
import { lit, stage } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor } from './perform.js';
import { depthSun } from './soft.js';
import { labelTex } from './things.js';
import { loadMotions, mocap } from './mocap.js';
import { loadWorld, useSky } from './world.js';

// before / after: the same man, place and camera; flat colours and the stock light, then a real sky and scanned surfaces
const CAST = await loadPeople('ken');
const MO = await loadMotions();
const W = await loadWorld({ skies: ['lebombo', 'potsdamer_platz', 'venice_sunset'], surfaces: ['wood_floor_deck', 'painted_plaster_wall', 'asphalt_02', 'red_brick_03', 'aerial_beach_01'] });
const give = (p, seed) => { p.A = actor(p, { seed }); p.play = (t, b, o) => p.A.play(t, b, o); p.M = mocap(p, MO); return p; };
const SH = 2.6;

export const CAPTIONS = [[0, 'room'], [SH * 2, 'street'], [SH * 4, 'sunset', SH * 6 - 0.1]];
export const DURATION = SH * 6;
export const FADES = [];

const flat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
function tag(scene, c, after) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.16), new THREE.MeshBasicMaterial({ map: labelTex(after ? 'AFTER' : 'BEFORE', { bg: after ? '#e0482a' : '#6a6a6a', fg: '#fff', w: 384, h: 128, font: 'bold 64px Arial Black, Arial' }), toneMapped: false, depthTest: false }));
  m.renderOrder = 99; c.add(m); m.position.set(0, 0.62, -2.2); scene.add(c); m.userData.text = true;
}
const plane = (w, h, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.receiveShadow = true; return m; };

// a room: wooden floor, two plastered walls, a window light; he talks
function room(after) {
  return ({ makeStage }) => {
    const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 1.2, 0], size: 4 });
    const fl = plane(8, 8, after ? W.surface('wood_floor_deck', { w: 8, h: 8, size: 2.2 }) : flat(0x7a5a3c)); fl.rotation.x = -Math.PI / 2; scene.add(fl);
    const wb = plane(8, 3.2, after ? W.surface('painted_plaster_wall', { w: 8, h: 3.2, size: 2.5, tint: 0xf4ece0 }) : flat(0xd8cdb4)); wb.position.set(0, 1.6, -1.6); scene.add(wb);
    const wl = plane(8, 3.2, after ? W.surface('painted_plaster_wall', { w: 8, h: 3.2, size: 2.5, tint: 0xf4ece0 }) : flat(0xd8cdb4)); wl.rotation.y = Math.PI / 2; wl.position.set(-1.9, 1.6, 0); scene.add(wl);
    if (after) useSky(scene, W.sky.lebombo, { sunAt: -1.1, strength: 0.9 });
    const P = give(makePerson(CAST.ken), 1); P.root.position.set(0.1, 0, 0.1); P.root.rotation.y = 0.25; scene.add(P.root);
    const c = cam(34); tag(scene, c, after);
    return { scene, camera: c, update(t, T) {
      P.play(t, [{ at: 0, do: 'stand', face: 'smirk', look: 'away' }, { at: 1.2, do: 'stand', face: 'laugh', look: 'away' }], { T }); P.M.pose('Idle_Talking_Loop', t + 1);
      move(c, moves.drift(t, { pos: [0.9, 1.45, 3.4], look: [0.05, 1.2, 0], push: 0.1, sway: 0.05 }));
      return {};
    } };
  };
}
// a street: asphalt and a brick wall, overcast city light; he walks past
function street(after) {
  return ({ makeStage }) => {
    const scene = stage(makeStage, 10); depthSun(scene, { at: [0, 1.2, 0], size: 8 });
    const rd = plane(30, 12, after ? W.surface('asphalt_02', { w: 30, h: 12, size: 3 }) : flat(0x55585c)); rd.rotation.x = -Math.PI / 2; scene.add(rd);
    const wall = plane(30, 6, after ? W.surface('red_brick_03', { w: 30, h: 6, size: 2.2 }) : flat(0x8a3b2a)); wall.position.set(0, 3, -2.5); scene.add(wall);
    if (after) useSky(scene, W.sky.potsdamer_platz, { sunAt: 0.9, strength: 1.0, show: true, blur: 0.15 });
    const P = give(makePerson(CAST.ken), 2); P.root.rotation.y = Math.PI / 2; scene.add(P.root);
    const c = cam(34); tag(scene, c, after);
    return { scene, camera: c, update(t, T) {
      const x = -1.9 + t * 1.45; P.root.position.set(x, 0, 0);
      P.play(t, [{ at: 0, do: 'stand', face: 'neutral', look: 'away' }], { T }); P.M.pose('Walk_Loop', t);
      place(c, [x + 1.4, 1.35, 4.2], [x + 0.2, 1.05, 0]);
      return {};
    } };
  };
}
// a rocky hill at sunset; he stands looking out
function sunset(after) {
  return ({ makeStage }) => {
    const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 1.2, 0], size: 6 });
    const g = plane(60, 60, after ? W.surface('aerial_beach_01', { w: 60, h: 60, size: 3, bump: 1.2 }) : flat(0x8d7a62)); g.rotation.x = -Math.PI / 2; scene.add(g);
    if (after) useSky(scene, W.sky.venice_sunset, { sunAt: -0.95, strength: 1.1, show: true, blur: 0.02 });
    const P = give(makePerson(CAST.ken), 3); P.root.rotation.y = -0.4; scene.add(P.root);
    const c = cam(34); tag(scene, c, after);
    return { scene, camera: c, update(t, T) {
      P.play(t, [{ at: 0, do: 'stand', face: 'awe', look: 'away' }], { T }); P.M.pose('Idle_Loop', t);
      move(c, moves.orbit(t, { target: [0, 1.25, 0], r: 3.2, h: 1.5, a0: 0.5, a1: 0.75, T: SH }));
      return {};
    } };
  };
}

export const SHOTS = [
  { start: 0, end: SH, build: lit(room(false), 'warmRoom'), qaIgnore: ['text'] },
  { start: SH, end: SH * 2, build: lit(room(true), 'warmRoom'), qaIgnore: ['text'] },
  { start: SH * 2, end: SH * 3, build: lit(street(false), 'overcast'), qaIgnore: ['text'] },
  { start: SH * 3, end: SH * 4, build: lit(street(true), 'overcast'), qaIgnore: ['text'] },
  { start: SH * 4, end: SH * 5, build: lit(sunset(false), 'sunset'), qaIgnore: ['text'] },
  { start: SH * 5, end: DURATION + 1, build: lit(sunset(true), 'sunset'), qaIgnore: ['text'] },
];
