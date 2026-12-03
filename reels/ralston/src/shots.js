import * as THREE from 'three';
import { V, cam, place, kf, range, easeOut, easeInOut, clamp, moves, move } from './anim.js';
import { LOOKS, lit, stage } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor } from './perform.js';
import { follow } from './operator.js';
import { loadWorld, useSky } from './world.js';
import { loadMotions, mocap } from './mocap.js';
import { take } from './grips.js';
import { depthSun, shaft } from './soft.js';
import { bigText } from './yama.js';
import { WORDS } from './words.js';

// Aron Ralston, Bluejohn Canyon, Utah, 2003: one hero (aron), one place (a red sandstone slot canyon)
const CAST = await loadPeople('aron');
const MO = await loadMotions();
const W = await loadWorld({ skies: ['kloofendal_48d_partly_cloudy_puresky'], surfaces: ['rocky_terrain_02', 'aerial_beach_01'] });
const SKY = () => W.sky.kloofendal_48d_partly_cloudy_puresky;
const PI = Math.PI, W3 = () => new THREE.Vector3();
LOOKS.canyon = { stage: { ...LOOKS.field.stage, sunDir: [-4, 12, 3], sun: 2.6, sunColor: 0xffd6a8, hemi: 0.6, hemiSky: 0xf2c49a, hemiGround: 0x9a5230, fog: [0xe9b88e, 40, 220] },
  post: { grade: { tint: [1.08, 0.98, 0.88], sat: 1.04, contrast: 1.1, vignette: 0.5 }, ao: 1.0 } };
LOOKS.slot = { stage: { ...LOOKS.canyon.stage, sun: 2.4, hemi: 1.15, fog: [0xd99a70, 25, 120] },
  post: { grade: { tint: [1.1, 0.96, 0.84], sat: 1.02, contrast: 1.12, vignette: 0.6 }, ao: 1.0 } };
const camF = (f = 36) => { const c = cam(f); c.near = 0.03; c.far = 2000; c.updateProjectionMatrix(); return c; };
const give = (p, seed, o = {}) => { p.A = actor(p, { seed, ...o }); p.root.updateMatrixWorld(true); p.play = (t, b, op) => p.A.play(t, b, op); p.M = mocap(p, MO); return p; };
const person = (scene, seed, pos, ry = 0) => { const p = give(makePerson(CAST.aron), seed); p.root.position.set(...pos); p.root.rotation.y = ry; scene.add(p.root); return p; };
const faceAt = (p, clip, t = 0) => { p.play(0, [{ at: 0, do: 'stand', face: 'neutral' }], {}); p.M.pose(clip, t); p.root.updateMatrixWorld(true); return p.face.getWorldPosition(W3()).toArray(); };
const add = (a, b) => a.map((x, i) => x + b[i]);
const lerp3 = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const ar = v => (v.isVector3 ? v.toArray() : v);

// ---------------- the canyon: two sculpted sandstone walls, a sand floor, the desert plateau on top ----------------
const HW = 1.15, WH = 9;
const dWall = (s, z, y) => 0.16 * Math.sin(z * 0.8 + y * 0.45 + s) + 0.08 * Math.sin(z * 1.9 - y * 0.7 + 2 * s) + 0.04 * Math.sin(y * 2.6 + z * 0.3) + 0.015 * y;
const wallX = (side, z, y, hw = HW) => side * (hw - dWall(side, z, y));
function canyon(scene, { hw = HW, h = WH, len = 80, zc = -15, sunAt = 0.5, strength = 1, floorY = 0 } = {}) {
  const rock = W.surface('rocky_terrain_02', { size: 2.6, tint: 0xe58c58, bump: 1.5, w: len, h, side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const g = new THREE.PlaneGeometry(len, h - floorY, Math.round(len * 3), Math.round((h - floorY) * 5)), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), y = p.getY(i) + (h + floorY) / 2, z = zc + u * -side, top = y > h - 0.05;
      p.setXYZ(i, top ? side * (hw + 0.7) : wallX(side, z, y, hw), y, z); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, rock); m.receiveShadow = m.castShadow = true; scene.add(m);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(80, len), W.surface('rocky_terrain_02', { size: 4, tint: 0xd98a5a, w: 80, h: len }));
    top.rotation.x = -PI / 2; top.position.set(side * (hw + 0.7 + 40), h, zc); top.receiveShadow = true; scene.add(top);
  }
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 + 2, len), W.surface('aerial_beach_01', { size: 2, tint: 0xe0a070, w: hw * 2 + 2, h: len }));
  fl.rotation.x = -PI / 2; fl.position.set(0, floorY, zc); fl.receiveShadow = true; scene.add(fl);
  useSky(scene, SKY(), { sunAt, show: true, blur: 0.02, strength });
  return scene;
}
// a lumpy sandstone rock
function rock(r, seed, sq = [1, 0.85, 0.9], tint = 0xd07a4c) {
  const g = new THREE.IcosahedronGeometry(r, 5), p = g.attributes.position, v = W3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = 1 + 0.12 * Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 - seed) + 0.06 * Math.sin(v.z * 6 + v.x * 4 + seed * 2) + 0.025 * Math.sin(v.y * 11 + seed);
    p.setXYZ(i, v.x * r * k * sq[0], v.y * r * k * sq[1], v.z * r * k * sq[2]); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, W.surface('rocky_terrain_02', { size: 0.9, tint, bump: 1.6, w: 1, h: 1 })); m.castShadow = m.receiveShadow = true; return m;
}
// big 3D words that face the camera
const words3 = (scene, text, o) => { const m = bigText(text, { h: 0.5, color: '#ffffff', stroke: '#3a160a', ...o }); scene.add(m); return m; };
const face2 = (m, c) => m.quaternion.copy(c.quaternion);
// his right forearm after: short, wrapped in a clean white bandage, held in a sling across his belly
function stump(P) {
  P.j.rWr.scale.setScalar(0.001); const fore = P.j.rWr.position.length();
  const m = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.95 });
  for (let i = 0; i < 4; i++) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.047, fore / 3.6, 20), m); a.position.set(0, -fore * (0.18 + i * 0.25), 0); a.rotation.z = (i - 1.5) * 0.08; a.castShadow = true; P.j.rEl.add(a); }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.047, 18, 12), m); cap.scale.set(1, 0.8, 1); cap.position.set(0, -fore * 0.98, 0); P.j.rEl.add(cap);
}
const SLING = { to: { on: 'belly', off: [0.0, 0.2, 0.1] } };
// a rescue helicopter: body, tail, skids and a spinning rotor
function helicopter() {
  const g = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: 0xc8302a, roughness: 0.45, metalness: 0.2 }), dark = new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.5 }), glass = new THREE.MeshStandardMaterial({ color: 0x223040, roughness: 0.1, metalness: 0.6 });
  const b = new THREE.Mesh(new THREE.SphereGeometry(1.3, 24, 16), red); b.scale.set(1, 0.85, 1.7); g.add(b);
  const w = new THREE.Mesh(new THREE.SphereGeometry(1.0, 20, 12), glass); w.scale.set(0.95, 0.65, 0.9); w.position.set(0, 0.25, 1.35); g.add(w);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 4.2, 12), red); tail.rotation.x = PI / 2; tail.position.set(0, 0.35, -3.6); g.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.6), red); fin.position.set(0, 0.8, -5.5); g.add(fin);
  for (const s of [-1, 1]) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 8), dark); sk.rotation.x = PI / 2; sk.position.set(s * 0.9, -1.35, 0.2); g.add(sk); }
  const rot = new THREE.Group(); rot.position.set(0, 1.25, 0); g.add(rot);
  for (let i = 0; i < 2; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(9, 0.04, 0.28), dark); bl.rotation.y = i * PI / 2; rot.add(bl); }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(4.5, 40), new THREE.MeshBasicMaterial({ color: 0x30343a, transparent: true, opacity: 0.18, depthWrite: false })); disc.rotation.x = -PI / 2; rot.add(disc);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData.set = t => { rot.rotation.y = t * 31; };
  return g;
}

// ---------------- the pin: his right hand jammed between the chockstone and the left wall ----------------
function pinScene(makeStage, o = {}) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 1, -0.3], size: 4 });
  canyon(scene, { sunAt: o.sunAt ?? 0.5 });
  const P = person(scene, o.seed ?? 1, [0, 0, 0.25], PI); P.root.updateMatrixWorld(true);
  const sh = P.j.rSh.getWorldPosition(W3()), T = sh.clone().add(V(0.2, -0.26, -0.12));
  const dx = wallX(1, T.z, T.y) - 0.07 - T.x; P.root.position.x += dx; T.x += dx; P.root.updateMatrixWorld(true);
  const BC = T.clone().add(V(0.0, 0.12, -0.02)), B = rock(0.38, 3); B.position.copy(BC); B.rotation.set(0.3, 0.8, 0.1); scene.add(B);
  const R1 = rock(0.34, 7, [1.2, 0.7, 1]); R1.position.set(BC.x + 0.05, 0.22, BC.z - 0.1); scene.add(R1);
  const R2 = rock(0.18, 11); R2.position.set(BC.x - 0.35, 0.12, BC.z + 0.15); scene.add(R2);
  const f = faceAt(P, 'Idle_Loop', 0);
  let K = null, Bo = null;
  if (o.knife) { K = take(P, 'l', 'knife'); }
  if (o.bottle) Bo = take(P, 'l', 'bottle');
  return { scene, P, T, B, BC, f, K, Bo, top: ar(BC.clone().add(V(-0.15, 0.2, 0.1))) };
}
// a shot in the pin. beats(t, S) -> beats (the right hand stays pinned), clip(t, S) -> mocap args,
// frame(S) -> tt => { pos, look, fov } for the operator, or segs(S) -> [[t0, u => ({ pos, look, fov })], ...] for hard re-frames
function pin({ beats, clip = t => ['Idle_Loop', t], frame, segs, rig = 'handheld', knife, bottle, seed, sunAt, extra, tick, mood = 'tense' }) {
  return ({ makeStage }) => {
    const S = pinScene(makeStage, { knife, bottle, seed, sunAt }); S.c = camF(36);
    const X = extra ? extra(S) : {};
    if (S.K || S.Bo) { const m = 1.2; S.P.play(m, beats(m, S, X).map(b => ({ armR: { to: S.T }, ...b })), { mood }); S.P.M.pose(...clip(m, S)); S.P.root.updateMatrixWorld(true); S.kp = (S.K || S.Bo).getWorldPosition(W3()).toArray(); }
    const F = frame && frame(S), G = segs && segs(S);
    return { scene: S.scene, camera: S.c, update(t, T) {
      S.P.play(t, beats(t, S, X).map(b => ({ armR: { to: S.T }, ...b })), { mood, T, words: WORDS });
      S.P.M.pose(...clip(t, S));
      if (G) { let i = G.length - 1; while (i > 0 && t < G[i][0]) i--; const m = G[i][1](t - G[i][0]); if (m.fov) S.c.fov = m.fov; place(S.c, m.pos, m.look); S.c.updateProjectionMatrix(); }
      else follow(S.c, t, F, { rig });
      return (tick && tick(t, S, X)) || {};
    } };
  };
}
// the hook's opening frame (also the loop's last)
const HOOK0 = S => u => ({ pos: add(S.f, [-0.3, -0.05, -1.05 + 0.1 * u]), look: add(S.f, [0.1, -0.3, 0]), fov: 38 });
const yank = tt => 0.55 + 0.45 * Math.sin(tt * 7.5);

// 1a (hook): pinned, yanking his trapped arm, a new angle every 0.85 s
const s1a = pin({ seed: 1, rig: 'handheld',
  beats: (t, S) => [{ at: 0, do: 'stand', face: 'effort', look: S.B, armL: { to: V(...S.top) }, e: 1.3 }, { at: 0.85, do: 'stand', face: 'shout', look: S.B, armL: { to: V(...S.top) }, e: 1.5 },
    { at: 1.7, do: 'stand', face: 'panic', look: 'down', armL: { to: V(...S.top) }, e: 1.4 }, { at: 2.4, do: 'stand', face: 'effort', look: 'away', e: 1.5, armL: { to: V(...S.top) } }],
  clip: t => [[['Push_Loop', t, 0.6], ['Idle_Loop', t, 0.4]]],
  segs: S => [[0, HOOK0(S)],
    [0.85, u => { const L = lerp3(S.f, ar(S.T), 0.45); return { pos: add(L, [-0.75, 0.15, -1.25 + 0.1 * u]), look: L, fov: 38 }; }],
    [1.7, u => ({ pos: [S.f[0] - 1.2, 0.45 + 0.1 * u, S.f[2] - 2.4], look: add(S.f, [0.1, -0.4, 0]), fov: 44 })],
    [2.45, u => ({ pos: add(S.f, [-0.55, 0.0, -1.05 + 0.06 * u]), look: add(S.f, [0, -0.25, 0]), fov: 36 })]] });
// 1b: the tiny knife comes up in his free hand; he stares at it
const s1b = pin({ seed: 2, knife: true, rig: 'steadicam',
  beats: (t, S) => { const k = easeOut(range(t, 0, 0.8)), to = V(...lerp3(add(S.f, [-0.2, -0.6, -0.15]), add(S.f, [-0.08, -0.17, -0.28]), k));
    return [{ at: 0, do: 'stand', face: 'dread', look: S.K, armL: { to } }, { at: 1.3, do: 'stand', face: 'determined', look: S.K, armL: { to } }, { at: 2.2, do: 'stand', face: 'tense', look: S.c, armL: { to } }]; },
  frame: S => tt => { const L = lerp3(S.f, S.kp, 0.45), k = easeInOut(range(tt, 0, 2.8)); return { pos: add(L, [-0.15 + 0.05 * k, 0.03, -1.15 + 0.25 * k]), look: add(L, [0.04, 0, 0]), fov: 38 }; } });
// ---------------- the walk in, the walk out (the open canyon) ----------------
function walkScene(makeStage, { hw = HW, h = WH, after = false, seed = 4, sunAt = 0.5 } = {}) {
  const scene = stage(makeStage, after ? 10 : 6); depthSun(scene, { at: [0, 1, 0], size: after ? 8 : 4 }); canyon(scene, { hw, h, sunAt });
  const P = person(scene, seed, [0, 0, 0], PI); if (after) stump(P);
  const f = faceAt(P, 'Walk_Loop', 0); return { scene, P, f };
}
// 2: and somehow he survived: walking out into the sun, his arm wrapped, slow and steady
function s2({ makeStage }) {
  const { scene, P, f } = walkScene(makeStage, { hw: 3.2, h: 22, after: true, seed: 5, sunAt: PI - 0.7 }); P.root.rotation.y = 0;
  const z = tt => -2 + tt * 0.9, c = camF(36);
  for (const [x, zz, r] of [[-2.2, -4, 0.6], [2.4, -1, 0.5], [1.6, -7, 0.8]]) { const R = rock(r, x * 3, [1.2, 0.7, 1]); R.position.set(x, r * 0.4, zz); scene.add(R); }
  return { scene, camera: c, update(t, T) {
    P.root.position.set(0, 0, z(t));
    P.play(t, [{ at: 0, do: 'stand', face: 'tired', look: 'away', armR: SLING }, { at: 1.2, do: 'stand', face: 'relief', look: c, armR: SLING }], { mood: 'tired', T, words: WORDS });
    P.M.pose('Walk_Loop', t * 0.75);
    follow(c, t, tt => ({ pos: [0.5, f[1] - 0.15, z(tt) + 2.2 - 0.3 * tt], look: [0, f[1] - 0.2, z(tt)], fov: 36 }), { rig: 'steadicam' });
    return {};
  } };
}
// 3a: 2003; the crane comes down into the slot onto him walking in (both arms, before)
function s3a({ makeStage }) {
  const { scene, P, f } = walkScene(makeStage, { seed: 6 }); const z = tt => 1.5 - tt * 1.1, c = camF(40);
  const N = words3(scene, '2003', { h: 0.9 }); N.position.set(0, 4.2, -3);
  return { scene, camera: c, update(t, T) {
    P.root.position.set(0.05, 0, z(t));
    P.play(t, [{ at: 0, do: 'stand', face: 'happy', look: 'away' }, { at: 1.2, do: 'stand', face: 'grin', look: 'away' }], { mood: 'joy', T, words: WORDS });
    P.M.pose('Walk_Loop', t);
    N.userData.set(t < 1.08 ? '2003' : 'AGE 27'); N.position.set(0, kf(t, [[0, 4.6], [1.0, 3.8], [1.1, 2.4], [2.4, 2.3]]), z(t) - 2.2);
    follow(c, t, tt => { const k = easeInOut(range(tt, 0, 1.9)); return { pos: [0.35, WH + 2 - (WH + 0.4) * k, z(tt) + 6 - 3.2 * k], look: [0, f[1] - 0.3 + 0.6 * (1 - k), z(tt) - 1.2], fov: 40 }; }, { rig: 'heavy' });
    face2(N, c); return {};
  } };
}
// 3b: Aron Ralston, exploring: tracking beside him through the slot, UTAH on the wall
function s3b({ makeStage }) {
  const { scene, P, f } = walkScene(makeStage, { seed: 7 }); const z = tt => 0.5 - tt * 1.0, c = camF(36);
  const N = words3(scene, 'UTAH', { h: 0.8 }); N.visible = false;
  return { scene, camera: c, update(t, T) {
    P.root.position.set(0.0, 0, z(t));
    P.play(t, [{ at: 0, do: 'stand', face: 'smirk', look: 'away' }, { at: 1.3, do: 'stand', face: 'awe', look: V(0, 6, z(t) - 3) }, { at: 2.4, do: 'stand', face: 'happy', look: 'away' }], { mood: 'joy', T, words: WORDS });
    P.M.pose('Walk_Loop', t + 0.4, { keepHead: true });
    N.visible = t > 2.2; N.position.set(0, 3.2, z(t) - 3.2);
    follow(c, t, tt => ({ pos: [0.6, f[1] - 0.1, z(tt) - 2.1], look: [-0.02, f[1] - 0.15, z(tt)], fov: 36 }), { rig: 'handheld' });
    face2(N, c); return {};
  } };
}
// 4a: suddenly the chockstone shifts and drops onto his reaching arm
const DROP = 0.55;
const s4a = pin({ seed: 3, rig: 'tripod', mood: 'fear',
  beats: (t, S) => [{ at: 0, do: 'stand', face: 'determined', look: S.B, armL: { to: V(...S.top) } }, { at: DROP + 0.2, do: 'startle', face: 'shock', look: S.B, e: 1.5 }, { at: DROP + 0.9, do: 'pull', opt: { k: yank }, face: 'panic', look: 'down', e: 1.3 }],
  clip: t => [t < DROP + 0.2 ? 'Idle_Loop' : 'Hit_Chest', t < DROP + 0.2 ? t : t - DROP - 0.2],
  frame: S => tt => ({ pos: [S.f[0] - 1.3, 1.0, S.f[2] - 2.3], look: [S.f[0] + 0.25, S.f[1] - 0.3, S.f[2] - 0.1], fov: 42 }),
  tick: (t, S) => { const k = clamp((t - DROP) / 0.32), b = k * k; S.B.position.set(S.BC.x - 0.12 * (1 - b), S.BC.y + 0.6 * (1 - b) + 0.02 * Math.sin(k * PI) * (k < 1 ? 0 : 1), S.BC.z - 0.05 * (1 - b)); S.B.rotation.set(0.3 + 0.5 * (1 - b), 0.8, 0.1); return {}; } });
// 4b: his right arm trapped between the rock and the wall, up to his face
const s4b = pin({ seed: 4, rig: 'steadicam',
  beats: (t, S) => [{ at: 0, do: 'stand', face: 'wince', look: S.B, armL: { to: V(...S.top) } }, { at: 1.4, do: 'pull', opt: { k: yank }, face: 'effort', look: S.B, e: 1.2, armL: { to: V(...S.top) } }, { at: 2.2, do: 'stand', face: 'scared', look: 'down' }],
  clip: t => [[['Push_Loop', t, 0.4], ['Idle_Loop', t, 0.6]]],
  frame: S => tt => { const k = easeInOut(range(tt, 0.4, 2.2)); return { pos: lerp3(add(ar(S.T), [-0.85, 0.4, -0.8]), add(S.f, [-0.45, -0.05, -0.95]), k), look: lerp3(add(ar(S.T), [-0.17, 0.2, 0.06]), add(S.f, [0, -0.06, 0]), k), fov: 38 }; } });
// 5: he tried everything: shoving, yanking, kicking
const s5 = pin({ seed: 5, rig: 'handheld', mood: 'angry',
  beats: (t, S) => [{ at: 0, do: 'stand', face: 'effort', look: S.B, e: 1.6, armL: { to: V(...S.top) } }, { at: 0.9, do: 'stand', face: 'shout', look: S.B, e: 1.8, armL: { to: V(...add(S.top, [-0.05, -0.05, 0.08])) } }],
  clip: t => ['Push_Loop', t * 1.3],
  frame: S => tt => ({ pos: [S.f[0] - 0.6 + 0.1 * tt, S.f[1] - 0.3, S.f[2] - 1.8 + 0.1 * tt], look: [S.f[0] + 0.15, S.f[1] - 0.35, S.f[2] - 0.2], fov: 40 }) });
// 6: but the rock wouldn't move: 800 LB on the boulder, his hand slipping off it
const s6 = pin({ seed: 6, rig: 'tripod',
  beats: (t, S) => [{ at: 0, do: 'pull', opt: { k: yank }, face: 'effort', look: S.B, e: 1.2, armL: { to: V(...S.top) } }, { at: 1.0, do: 'deflate', face: 'grief', look: S.B, armL: { to: V(...add(S.top, [-0.08, -0.15, 0.1])) } }],
  clip: t => [t < 1 ? 'Push_Loop' : 'Idle_Loop', t],
  extra: S => { const N = words3(S.scene, '800 LB', { h: 0.12, top: true }); return { N }; },
  frame: S => tt => ({ pos: add(lerp3(ar(S.BC), S.f, 0.5), [-0.75, 0.2 - 0.05 * tt, -1.3 + 0.05 * tt]), look: add(lerp3(ar(S.BC), S.f, 0.5), [0, 0.12, 0]), fov: 40 }),
  tick: (t, S, X) => { X.N.position.copy(S.BC).add(V(-0.05, 0.48, -0.1)); X.N.scale.setScalar(easeOut(range(t, 0.1, 0.4))); face2(X.N, S.c); return {}; } });
// 7: one terrifying problem: a slow push into his face
const s7 = pin({ seed: 7, rig: 'steadicam', mood: 'fear',
  beats: (t, S) => [{ at: 0, do: 'stand', face: 'worried', look: 'away' }, { at: 1.2, do: 'stand', face: 'dread', look: V(S.f[0], S.f[1] + 4, S.f[2] - 2) }],
  frame: S => tt => { const k = easeInOut(range(tt, 0, 2.5)); return { pos: add(S.f, [-0.5 - 0.15 * k, 0.02, -1.6 + 0.65 * k]), look: add(S.f, [-0, -0.05, 0]), fov: 36 }; } });
// 8: completely alone: the camera rises straight out of the slot
const s8 = pin({ seed: 8, rig: 'heavy', mood: 'sad',
  beats: (t, S) => [{ at: 0, do: 'stand', face: 'scared', look: V(S.f[0], S.f[1] + 6, S.f[2] - 1) }, { at: 0.9, do: 'shield', face: 'grief', look: 'up' }],
  frame: S => tt => { const k = easeInOut(range(tt, 0, 1.7)); return { pos: [S.f[0] - 0.35, S.f[1] + 0.5 + (WH + 4) * k, S.f[2] - 1.4 - 2.5 * k], look: [S.f[0], S.f[1] - 0.2, S.f[2] - 0.1], fov: 40 }; } });
// 9: nobody knew where he was: high over the desert, a slit in the rock and a question mark
const s9 = pin({ seed: 9, rig: 'heavy',
  beats: (t, S) => [{ at: 0, do: 'stand', face: 'sad', look: 'up' }],
  extra: S => { const N = words3(S.scene, '?', { h: 3, color: '#ff4a2a', stroke: '#ffffff' }); return { N }; },
  frame: S => tt => ({ pos: [S.f[0] - 2 + 1.0 * tt, WH + 16 + 3 * tt, S.f[2] + 6 + 1.5 * tt], look: [S.f[0], 0.5, S.f[2] - 1], fov: 40 }),
  tick: (t, S, X) => { X.N.position.set(S.f[0] - 0.4, WH + 2.5 + 0.15 * Math.sin(t * 3), S.f[2] - 1); X.N.scale.setScalar(easeOut(range(t, 0.2, 0.6))); face2(X.N, S.c); return {}; } });
// 10a: five days: the counter runs, day and night flicker, light moves across the wall
const s10a = pin({ seed: 10, rig: 'tripod', mood: 'tired',
  beats: (t, S) => [{ at: 0, do: 'stand', face: 'tired', look: 'down' }, { at: 0.8, do: 'faceRub', face: 'sleepy', look: 'down', armL: { to: { on: 'brow', off: [0, 0, 0.05] } } }, { at: 1.4, do: 'stand', face: 'grief', look: 'up' }],
  extra: S => { const N = words3(S.scene, 'DAY 1', { h: 0.26 }); const L = shaft(S.scene, [S.f[0] - 0.6, WH, S.f[2] - 1], [S.f[0] + 0.4, 1.2, S.f[2] - 0.8], { r0: 0.25, r1: 0.6, opacity: 0.22 }); return { N, L, e0: S.scene.environmentIntensity }; },
  frame: S => tt => ({ pos: [S.f[0] - 0.8, S.f[1] - 0.05, S.f[2] - 2.9 + 0.15 * tt], look: [S.f[0] + 0.05, S.f[1] + 0.25, S.f[2] - 0.2], fov: 42 }),
  tick: (t, S, X) => { const d = Math.min(5, 1 + Math.floor(t / 0.38)); X.N.userData.set('DAY ' + d); X.N.position.set(S.f[0] - 0.25, S.f[1] + 0.62, S.f[2] - 0.7); face2(X.N, S.c);
    const ph = (t / 0.38) % 1, day = 0.25 + 0.75 * Math.max(0, Math.sin(ph * PI)); S.scene.environmentIntensity = X.e0 * (0.35 + 0.65 * day); X.L.position.set(0, 0, 1.6 * ph - 0.8); X.L.visible = day > 0.4; return {}; } });
// 10b: the last of the water: he tips the bottle up and nothing comes out
const s10b = pin({ seed: 11, bottle: true, rig: 'handheld', mood: 'sad',
  beats: (t, S) => { const up = easeInOut(range(t, 0.1, 0.7)), tip = V(...add(S.f, [-0.02, -0.06 - 0.12 * (1 - up), -0.1 - 0.1 * (1 - up)]));
    return [{ at: 0, do: 'stand', face: 'tired', look: S.Bo, armL: { tip, dir: [0, -0.7 * up + 0.3, 0.7] } }, { at: 0.9, do: 'stand', face: 'grief', look: S.Bo, armL: { tip, dir: [0, -0.7, 0.7] } }]; },
  frame: S => tt => { const L = lerp3(S.f, S.kp, 0.4); return { pos: add(L, [-0.65, 0.0, -0.85 + 0.05 * tt]), look: L, fov: 36 }; },
  tick: (t, S) => { if (S.Bo) S.Bo.scale.setScalar(1); return {}; } });
// 11: then he realized: the vertigo push on his face
const s11 = pin({ seed: 12, rig: 'tripod', mood: 'fear',
  beats: (t, S) => [{ at: 0, do: 'stand', face: 'tired', look: 'away' }, { at: 0.75, do: 'stand', face: 'shock', look: S.c, e: 1.4 }, { at: 1.5, do: 'stand', face: 'dread', look: S.T }],
  frame: S => tt => moves.dollyZoom(tt, { target: add(S.f, [-0, -0.06, 0]), dir: [-0.15, 0, -1], d0: 2.4, d1: 1.0, width: 0.5, T: 2.0 }) });
// 12: only one way to survive: over his shoulder, down to the trapped arm
const s12 = pin({ seed: 13, rig: 'steadicam', mood: 'sad',
  beats: (t, S) => [{ at: 0, do: 'stand', face: 'sad', look: S.T }, { at: 1.0, do: 'stand', face: 'determined', look: S.T }],
  frame: S => tt => ({ pos: add(S.f, [-0.35, 1.3 - 0.1 * tt, -0.55]), look: lerp3(S.f, ar(S.T), 0.55), fov: 40 }) });
// 13: he would have to cut off his own arm: the knife comes up, his face sets
const s13 = pin({ seed: 14, knife: true, rig: 'handheld',
  beats: (t, S) => { const k = easeOut(range(t, 0.2, 1.0)), to = V(...lerp3(add(S.f, [-0.22, -0.65, -0.2]), add(S.f, [-0.1, -0.19, -0.29]), k));
    return [{ at: 0, do: 'stand', face: 'grief', look: S.T, armL: { to } }, { at: 1.2, do: 'stand', face: 'determined', look: S.K, armL: { to } }]; },
  frame: S => tt => { const L = lerp3(S.f, S.kp, 0.5); return { pos: add(L, [-0.5, -0.05 + 0.04 * tt, -1.05]), look: L, fov: 38 }; } });
// 14: too dull for bone: a macro on the tiny blade, his face soft behind it
const s14 = pin({ seed: 15, knife: true, rig: 'tripod',
  beats: (t, S) => { const to = V(...add(S.f, [-0.08, -0.16, -0.3])); return [{ at: 0, do: 'stand', face: 'worried', look: S.K, armL: { to } }, { at: 1.3, do: 'stand', face: 'annoyed', look: S.K, armL: { to: V(...add(S.f, [-0.07, -0.15, -0.31])) } }]; },
  frame: S => tt => { const L = add(lerp3(S.kp, S.f, 0.25), [0, 0.04, 0]); return { pos: add(L, [-0.35, 0.06 + 0.02 * tt, -0.8 + 0.04 * tt]), look: L, fov: 32 }; } });
// 15: he broke the bones: he braces and throws all his weight sideways; a crack, a cut on the hit
const CRACK = 1.1;
const s15 = pin({ seed: 16, rig: 'handheld', mood: 'angry',
  beats: (t, S) => [{ at: 0, do: 'stand', face: 'determined', look: S.T, armL: { to: V(...S.top) } }, { at: 0.5, do: 'pull', opt: { k: tt => easeInOut(range(tt, 0.5, CRACK)) }, face: 'effort', look: S.T, e: 1.8, armL: { to: V(...S.top) } },
    { at: CRACK, do: 'stagger', face: 'shout', look: 'up', e: 1.6 }, { at: CRACK + 1.0, do: 'deflate', face: 'wince', look: 'down' }],
  clip: t => [t < CRACK ? 'Push_Loop' : 'Hit_Chest', t < CRACK ? t : t - CRACK],
  frame: S => tt => ({ pos: [S.f[0] - 0.9, S.f[1] - 0.4, S.f[2] - 2.0], look: [S.f[0] + 0.08, S.f[1] - 0.25, S.f[2] - 0.15], fov: 42 }) });
// 16a: then the knife: his face, the hand and blade go down out of frame
const s16a = pin({ seed: 17, knife: true, rig: 'handheld', mood: 'fear',
  beats: (t, S) => { const k = easeInOut(range(t, 0.2, 0.9)), to = V(...lerp3(add(S.f, [-0.08, -0.17, -0.28]), add(ar(S.T), [-0.18, 0.0, 0.08]), k));
    return [{ at: 0, do: 'stand', face: 'determined', look: S.K, armL: { to } }, { at: 0.8, do: 'stand', face: 'effort', look: 'down', e: 1.5, armL: { to } }, { at: 1.3, do: 'stand', face: 'wince', look: 'down', e: 1.6, armL: { to } }]; },
  frame: S => tt => ({ pos: add(S.f, [-0.4, 0.02, -0.85 + 0.05 * tt]), look: add(S.f, [-0, -0.03, 0]), fov: 36 }) });
// 16b: cut away: up the slot to the sky, the sun burning through the gap
function s16b({ makeStage }) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 1, 0], size: 4 }); canyon(scene, { sunAt: 0.2, strength: 1.2 });
  shaft(scene, [0.3, WH, -2], [-0.2, 0, 0.5], { r0: 0.3, r1: 0.9, opacity: 0.3 }); const c = camF(40);
  return { scene, camera: c, update(t) { follow(c, t, tt => ({ pos: [0.1, 0.7, 1.5], look: [0.25 + 0.15 * tt, WH, -1.5 - 1.2 * tt], fov: 40 }), { rig: 'heavy' }); return {}; } };
}
// 17: the unbelievable part: free, he staggers back from the rock, his arm wrapped
function s17({ makeStage }) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 1, -0.3], size: 4 }); canyon(scene, { sunAt: 0.6 });
  const B = rock(0.42, 3); B.position.set(0.75, 1.0, -0.55); B.rotation.set(0.3, 0.8, 0.1); scene.add(B); const R1 = rock(0.34, 7, [1.2, 0.7, 1]); R1.position.set(0.8, 0.22, -0.65); scene.add(R1);
  const P = person(scene, 18, [-0.15, 0, 0.35], PI + 0.3); stump(P); const f = faceAt(P, 'Idle_Loop', 0), c = camF(38), z = tt => 0.35 + 0.3 * easeOut(range(tt, 0, 0.9));
  return { scene, camera: c, update(t, T) {
    P.root.position.set(-0.15, 0, z(t));
    P.play(t, [{ at: 0, do: 'stagger', face: 'wince', look: B, armR: SLING }, { at: 0.9, do: 'stand', face: 'determined', look: V(0.2, 1.5, 4), armR: SLING }], { mood: 'tense', T, words: WORDS });
    P.M.pose(t < 0.9 ? 'Hit_Chest' : 'Idle_Loop', t);
    follow(c, t, tt => ({ pos: [f[0] - 0.6, f[1] - 0.3, z(tt) - 1.9], look: [f[0] + 0.2, f[1] - 0.3, z(tt)], fov: 40 }), { rig: 'handheld' });
    return {};
  } };
}
// 18a: down the cliff on one rope: 65 FT to the canyon floor
function s18a({ makeStage }) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, -3, 0], size: 8 });
  const H = 20, wall = new THREE.Mesh(new THREE.PlaneGeometry(30, H + 4, 90, 60), W.surface('rocky_terrain_02', { size: 2.6, tint: 0xe58c58, bump: 1.5, w: 30, h: H + 4 }));
  { const p = wall.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, 0.25 * Math.sin(x * 0.7 + y * 0.4) + 0.12 * Math.sin(x * 1.9 - y * 0.9)); } wall.geometry.computeVertexNormals(); }
  wall.position.set(0, -H / 2 + 2, -0.55); wall.receiveShadow = true; scene.add(wall);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), W.surface('aerial_beach_01', { size: 2, tint: 0xe0a070, w: 40, h: 30 })); fl.rotation.x = -PI / 2; fl.position.set(0, -H, 10); fl.receiveShadow = true; scene.add(fl);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), W.surface('rocky_terrain_02', { size: 4, tint: 0xd98a5a, w: 80, h: 40 })); far.position.set(0, -H + 14, 28); far.rotation.y = PI; scene.add(far);
  useSky(scene, SKY(), { sunAt: 0.9, show: true, blur: 0.02 });
  const P = person(scene, 19, [0, 0, -0.2], PI); stump(P); P.root.rotation.x = 0.3;
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 6), new THREE.MeshStandardMaterial({ color: 0x2a6ad8, roughness: 0.7 })); scene.add(rope);
  const N = words3(scene, '65 FT', { h: 0.9 }); const f0 = faceAt(P, 'Idle_Loop', 0), c = camF(42), y = tt => -0.5 * tt;
  return { scene, camera: c, update(t, T) {
    P.root.position.set(0, y(t), -0.2);
    const hand = V(0.1, f0[1] + 0.12 + y(t), -0.3), top = V(0.05, 8, -0.5); rope.position.copy(hand).lerp(top, 0.5); rope.scale.y = hand.distanceTo(top) + 1.5; rope.lookAt(top); rope.rotateX(PI / 2);
    P.play(t, [{ at: 0, do: 'stand', face: 'effort', look: c, armL: { to: hand }, armR: SLING }, { at: 1.2, do: 'stand', face: 'determined', look: V(1, -6, 2), armL: { to: hand }, armR: SLING }], { mood: 'tense', T, words: WORDS });
    P.M.pose('Idle_Loop', t);
    N.position.set(0.1, f0[1] + y(t) - 2.9, -0.2);
    follow(c, t, tt => ({ pos: [2.1, f0[1] + y(tt) - 1.6, 0.4], look: [0, f0[1] + y(tt) - 0.4, -0.3], fov: 42 }), { rig: 'handheld' });
    face2(N, c); return {};
  } };
}
// 18b: the hike out through the wide canyon; the helicopter comes over the rim
function s18b({ makeStage }) {
  const { scene, P, f } = walkScene(makeStage, { hw: 5, h: 26, after: true, seed: 20, sunAt: PI - 0.5 }); P.root.rotation.y = 0;
  const Hc = helicopter(); scene.add(Hc); const z = tt => -1 + tt * 1.1, c = camF(38);
  for (const [x, zz, r] of [[-3, -6, 0.9], [2.8, -3, 0.6], [1.2, -12, 1.1], [-1.6, 2, 0.5]]) { const R = rock(r, x * 5, [1.2, 0.7, 1]); R.position.set(x, r * 0.4, zz); scene.add(R); }
  return { scene, camera: c, update(t, T) {
    P.root.position.set(0.2, 0, z(t));
    P.play(t, [{ at: 0, do: 'stand', face: 'tired', look: 'away', armR: SLING }, { at: 1.3, do: 'stand', face: 'surprised', look: Hc, armR: SLING }], { mood: 'tired', T, words: WORDS });
    P.M.pose('Walk_Loop', t * 0.8, { keepHead: true });
    const k = easeOut(range(t, 0.6, 2.1)); Hc.position.set(9 - 8 * k, 22 - 7 * k, -28 + 8 * k); Hc.rotation.set(0.08, -PI / 2 + 0.5 * k, 0.1 * (1 - k)); Hc.userData.set(t);
    follow(c, t, tt => ({ pos: [0.55, f[1] - 0.25, z(tt) + 2.9], look: [0.15, f[1] + 0.1 + 0.7 * easeOut(range(tt, 0.8, 2.0)), z(tt) - 2], fov: 40 }), { rig: 'steadicam' });
    return {};
  } };
}
// 19: he survived: his face in the sun, the helicopter hanging over him
function s19({ makeStage }) {
  const { scene, P, f } = walkScene(makeStage, { hw: 5, h: 26, after: true, seed: 21, sunAt: PI - 0.6 }); P.root.rotation.y = 0.2;
  const Hc = helicopter(); scene.add(Hc); Hc.position.set(-3, 16, -14); Hc.rotation.set(0.05, 0.6, 0.04); const c = camF(36);
  return { scene, camera: c, update(t, T) {
    P.root.position.set(0, 0, 0);
    P.play(t, [{ at: 0, do: 'stand', face: 'relief', look: Hc, armR: SLING }, { at: 0.6, do: 'stand', face: 'happy', look: Hc, armR: SLING }], { mood: 'joy', T, words: WORDS });
    P.M.pose('Idle_Loop', t + 2); Hc.userData.set(t); Hc.position.y = 16 + 0.2 * Math.sin(t * 2);
    follow(c, t, tt => ({ pos: [f[0] + 0.45, f[1] - 0.55, f[2] + 1.5 - 0.12 * tt], look: [f[0] - 0.1, f[1] + 0.22, f[2]], fov: 40 }), { rig: 'handheld' });
    return {};
  } };
}
// 20 (loop): back at the rock, the hook's framing; 127 HOURS rises in the slot above him
const s20 = pin({ seed: 1, rig: 'tripod',
  beats: (t, S) => [{ at: 0, do: 'stand', face: 'tired', look: 'up' }, { at: 1.9, do: 'stand', face: 'determined', look: S.B }, { at: 3.4, do: 'stand', face: 'effort', look: 'away', e: 1.3, armL: { to: V(...S.top) } }],
  clip: t => [[['Idle_Loop', t, 1], ['Push_Loop', t, t < 3.4 ? 0.01 : 0.6]]],
  extra: S => { const N = words3(S.scene, '127 HOURS', { h: 0.32 }); return { N }; },
  frame: S => tt => { const k = easeInOut(range(tt, 0, 3.6)); const a = { pos: add(S.f, [-0.7, 0.2, -1.9]), look: add(S.f, [0.05, 0.12, 0]) }, b = HOOK0(S)(0); return { pos: lerp3(a.pos, b.pos, k), look: lerp3(a.look, b.look, k), fov: 38 }; },
  tick: (t, S, X) => { X.N.visible = t > 1.85; X.N.position.set(S.f[0] - 0.2, S.f[1] + 0.48 - 0.05 * easeOut(range(t, 1.85, 2.4)), S.f[2] - 0.5); X.N.scale.setScalar(easeOut(range(t, 1.85, 2.3))); face2(X.N, S.c); return {}; } });

// A man once cut off his OWN arm with a tiny pocketknife… just to stay alive.
export const CAPTIONS = [
  [0.00, 'A man once'],
  [0.72, 'cut off his'],
  [1.60, 'OWN arm with a'],
  [2.72, 'tiny pocketknife…'],
  [4.24, 'just to stay'],
  [5.04, 'alive'],
  [5.84, 'And somehow'],
  [6.72, 'he survived'],
  [8.16, 'In 2003'],
  [9.12, 'a 27-year-old climber'],
  [10.40, 'named Aron Ralston'],
  [11.60, 'was exploring a remote'],
  [12.64, 'canyon in Utah'],
  [14.00, 'Suddenly'],
  [14.72, 'an enormous boulder'],
  [15.84, 'shifted and trapped'],
  [16.80, 'his right arm'],
  [17.44, 'against a rock'],
  [18.16, 'wall'],
  [18.80, 'He tried everything'],
  [19.60, 'to escape'],
  [20.56, 'But the rock'],
  [21.12, 'wouldn\'t move'],
  [22.24, 'And there was'],
  [22.72, 'one terrifying problem'],
  [24.72, 'He was completely'],
  [25.52, 'alone'],
  [26.32, 'Nobody knew exactly'],
  [27.44, 'where he was'],
  [28.56, 'For five days'],
  [29.60, 'he remained trapped'],
  [30.40, 'as his food'],
  [30.96, 'and water ran'],
  [31.92, 'out'],
  [32.48, 'Then he realized'],
  [33.28, 'something horrifying'],
  [34.56, 'There was only'],
  [35.04, 'one way to survive'],
  [36.48, 'He would have'],
  [36.96, 'to cut off'],
  [37.60, 'his own arm'],
  [38.96, 'But his pocketknife'],
  [39.84, 'was too dull'],
  [40.32, 'to cut through'],
  [40.88, 'bone'],
  [41.36, 'So he deliberately'],
  [42.24, 'broke the bones'],
  [42.88, 'in his trapped'],
  [43.44, 'forearm'],
  [44.32, 'Then'],
  [44.72, 'using the small'],
  [45.44, 'knife'],
  [45.92, 'he amputated his'],
  [46.96, 'arm'],
  [47.68, 'And here\'s the unbelievable'],
  [48.96, 'part'],
  [49.52, 'He still had'],
  [50.08, 'to climb down'],
  [50.72, 'a cliff and hike'],
  [51.60, 'through the canyon'],
  [52.40, 'before help arrived'],
  [53.84, 'He survived'],
  [55.04, 'And his incredible'],
  [55.92, 'story later became'],
  [56.80, 'the movie 127'],
  [58.32, 'Hours', 59.03],
];
export const DURATION = 59.23;
export const FADES = [];

export const SHOTS = [
  { start: 0.00, end: 2.88, build: lit(s1a, 'slot'), hook: true, qaIgnore: ['person1'] },
  { start: 2.88, end: 5.72, build: lit(s1b, 'slot') },
  { start: 5.72, end: 8.04, build: lit(s2, 'canyon'), in: 'whip', qaIgnore: ['person1'] },
  { start: 8.04, end: 10.40, build: lit(s3a, 'canyon'), in: 'whipDown', qaIgnore: ['text'] },
  { start: 10.40, end: 13.88, build: lit(s3b, 'slot'), qaIgnore: ['text'] },
  { start: 13.88, end: 15.84, build: lit(s4a, 'slot'), in: 'flash', ramp: [[0.45, 0.6, 0.35]], impacts: [[1.15, 0.8]] },
  { start: 15.84, end: 18.68, build: lit(s4b, 'slot'), qaIgnore: ['person1'] },
  { start: 18.68, end: 20.44, build: lit(s5, 'slot'), shake: 1.5 },
  { start: 20.44, end: 22.12, build: lit(s6, 'slot'), qaIgnore: ['text', 'person1'] },
  { start: 22.12, end: 24.60, build: lit(s7, 'slot') },
  { start: 24.60, end: 26.20, build: lit(s8, 'slot') },
  { start: 26.20, end: 28.44, build: lit(s9, 'canyon'), qaIgnore: ['faces', 'text'] },
  { start: 28.44, end: 30.40, build: lit(s10a, 'slot'), qaIgnore: ['text'] },
  { start: 30.40, end: 32.36, build: lit(s10b, 'slot'), qaIgnore: ['person1'] },
  { start: 32.36, end: 34.44, build: lit(s11, 'slot'), in: 'zoom' },
  { start: 34.44, end: 36.36, build: lit(s12, 'slot') },
  { start: 36.36, end: 38.84, build: lit(s13, 'slot') },
  { start: 38.84, end: 41.24, build: lit(s14, 'slot'), qaIgnore: ['person1'] },
  { start: 41.24, end: 44.20, build: lit(s15, 'slot'), impacts: [[CRACK + 0.05, 1.0]] },
  { start: 44.20, end: 45.90, build: lit(s16a, 'slot') },
  { start: 45.90, end: 47.56, build: lit(s16b, 'slot'), in: 'flash', qaIgnore: ['faces'] },
  { start: 47.56, end: 49.40, build: lit(s17, 'slot') },
  { start: 49.40, end: 51.60, build: lit(s18a, 'canyon'), in: 'whipDown', qaIgnore: ['text', 'faces'] },
  { start: 51.60, end: 53.72, build: lit(s18b, 'canyon') },
  { start: 53.72, end: 54.92, build: lit(s19, 'canyon') },
  { start: 54.92, end: DURATION + 1, build: lit(s20, 'slot'), in: 'whip', loop: true, qaIgnore: ['text', 'person1'] },
];
