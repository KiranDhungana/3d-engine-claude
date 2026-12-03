// A crowd of real people: the light copies in people/crowd/<name>.glb, frozen in a few poses and drawn as instances.
//   const CR = await loadPeople('people/crowd/anna.glb', 'people/crowd/ken.glb');   const C = makeCrowd(scene, Object.values(CR), 120, { area: [-15, 19, 15, 36], face: -1 });
//   update: C.set(t, cheer)   cheer 0..1 = how much they hop and sway.   near: [x, z, r] keeps people out of a circle (the camera).
//   For people further than about 4 m from the camera; nearer ones should be makePerson.
import * as THREE from 'three';
import { makePerson } from './person.js';
const baked = new Map();
function bake(T, key, pose) {
  const k = `${T.scene.uuid}|${key}`; if (baked.has(k)) return baked.get(k);
  const p = makePerson(T), v = new THREE.Vector3(), out = []; p.setPose(pose); p.root.updateMatrixWorld(true);
  for (const m of p.meshes) {
    if (!m.visible) continue; m.skeleton.update(); const s = m.geometry, g = new THREE.BufferGeometry(), a = new Float32Array(s.attributes.position.count * 3);
    for (let i = 0; i < s.attributes.position.count; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); a.set([v.x, v.y, v.z], i * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); if (s.attributes.uv) g.setAttribute('uv', s.attributes.uv); g.setIndex(s.index); g.computeVertexNormals(); out.push({ g, m: m.material });
  }
  baked.set(k, out); return out;
}
// each cheer moves between two poses
const CHEERS = {
  up: [{ lSh: [-0.2, 0, 2.75], rSh: [-0.2, 0, -2.75], lEl: [-0.15, 0, 0], rEl: [-0.15, 0, 0], head: [-0.25, 0, 0], spine: [-0.06, 0, 0] }, { lSh: [-0.35, 0, 1.95], rSh: [-0.35, 0, -2.05], lEl: [-1.0, 0, 0], rEl: [-0.85, 0, 0], head: [-0.05, 0.1, 0], spine: [0.06, 0, 0] }],
  fist: [{ rSh: [-2.8, 0, -0.25], rEl: [-0.12, 0, 0], lSh: [0.1, 0, 0.25], lEl: [-0.6, 0, 0], head: [-0.22, 0, 0.05], spine: [0, 0.14, 0] }, { rSh: [-2.0, 0, -0.4], rEl: [-1.6, 0, 0], lSh: [0.0, 0, 0.3], lEl: [-1.1, 0, 0], head: [-0.1, 0, 0], spine: [0, -0.12, 0] }],
  clap: [{ lSh: [-1.15, 0, 0.42], rSh: [-1.15, 0, -0.42], lEl: [-1.2, 0, 0.1], rEl: [-1.2, 0, -0.1], head: [-0.3, 0, 0] }, { lSh: [-1.15, 0, 0.02], rSh: [-1.15, 0, -0.02], lEl: [-1.2, 0, -0.25], rEl: [-1.2, 0, 0.25], head: [-0.22, 0, 0.05] }],
  look: [{ head: [-0.38, 0.2, 0], spine: [-0.06, 0, 0.04], lSh: [0.1, 0, 0.16], rSh: [0.1, 0, -0.16] }, { head: [-0.28, -0.25, 0.06], spine: [-0.04, -0.1, -0.04], lSh: [-0.2, 0, 0.3], lEl: [-0.7, 0, 0], rSh: [0.1, 0, -0.2] }],
};
const TINT = [0xffffff, 0xffc9c4, 0xc9e2ff, 0xfff0b8, 0xd2f5d8, 0xf0d0f5, 0xffffff];
export function makeCrowd(scene, Ts, n, { area = [-15, 19, 15, 36], face = -1, poses = CHEERS, seed = 12, gap = 0.62, near = null } = {}) {
  let a = seed * 7919 + 13; const r = () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646;
  const keys = Object.keys(poses), P = [], [x0, z0, x1, z1] = area;
  for (let tries = 0; P.length < n && tries < n * 30; tries++) {
    const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (near && Math.hypot(x - near[0], z - near[1]) < near[2]) continue; if (P.some(q => Math.hypot(q.x - x, q.z - z) < gap)) continue;
    P.push({ x, z, who: (r() * Ts.length) | 0, pose: (r() * keys.length) | 0, s: 0.94 + r() * 0.1, p: r() * 6.28, sp: 5 + r() * 3.5, yaw: (r() - 0.5) * 0.5 + (face < 0 ? Math.PI : 0), tint: TINT[(r() * TINT.length) | 0] });
  }
  const sets = [], c = new THREE.Color(), d = new THREE.Object3D(), GR = 2;
  Ts.forEach((T, w) => keys.forEach((k, q) => { for (let gr = 0; gr < GR; gr++) {
    const who = P.filter((p, n) => p.who === w && p.pose === q && n % GR === gr); if (!who.length) continue;
    const PA = Array.isArray(poses[k]) ? poses[k] : [poses[k], poses[k]], A = bake(T, k + '0', PA[0]), B = bake(T, k + '1', PA[1]);
    const meshes = A.map(({ g, m }, n) => { const g2 = g.clone(), im = new THREE.InstancedMesh(g2, m, who.length); im.userData.ab = [g, B[n].g]; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; im.raycast = () => {}; if (m.name === 'cloth') who.forEach((p, i) => im.setColorAt(i, c.set(p.tint))); scene.add(im); return im; });
    sets.push({ who, meshes, f: (k === 'look' ? 0.35 : k === 'clap' ? 1.9 : 1.15) + r() * 0.35, ph: r() * 6.28 });
  } }));
  const set = (t, cheer = 1) => {
    for (const { who, meshes, f, ph } of sets) {
      const kk = 0.5 + 0.5 * Math.sin(t * f * 6.283 + ph) * Math.min(1, 0.25 + cheer);
      for (const m of meshes) { const [ga, gb] = m.userData.ab; for (const n of ['position', 'normal']) { const a = ga.attributes[n].array, b = gb.attributes[n].array, o = m.geometry.attributes[n]; for (let i = 0; i < a.length; i++) o.array[i] = a[i] + (b[i] - a[i]) * kk; o.needsUpdate = true; } }
      who.forEach((p, i) => { const w = Math.sin(t * p.sp + p.p); d.position.set(p.x, Math.max(0, w) * 0.1 * cheer, p.z); d.rotation.set(Math.cos(t * p.sp * 0.5 + p.p) * 0.04 * cheer, p.yaw + Math.sin(t * 0.8 + p.p) * 0.12, Math.sin(t * p.sp * 0.5 + p.p) * 0.07 * cheer, 'YXZ'); d.scale.setScalar(p.s); d.updateMatrix(); for (const m of meshes) m.setMatrixAt(i, d.matrix); });
      for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    }
  };
  set(0, 1); return { set, people: P };
}
