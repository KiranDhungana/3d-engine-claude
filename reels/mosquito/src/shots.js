import * as THREE from 'three';
import { V, cam, place, kf, range, easeOut, easeInOut, clamp, moves, move } from './anim.js';
import { LOOKS, lit, stage, studioFloor } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor } from './perform.js';
import { follow } from './operator.js';
import { loadWorld, useSky } from './world.js';
import { loadMotions, mocap } from './mocap.js';
import { depthSun } from './soft.js';
import { lampLight, windowLight } from './light.js';
import { makeHand } from './hands.js';
import { labelTex } from './things.js';
import { WORDS } from './words.js';
import { mosquito, swarm, racket, repellent, sprayCloud, net, bedroom, tinyHouse, parliament, flagTex, podium, newsDesk, chalkboard, moneyStack, helmetProp, labBench, calendar, textPlane, shadowAll } from './mozzie.js';

const CAST = await loadPeople('ken');
const MO = await loadMotions();
const W = await loadWorld({ skies: ['kloofendal_48d_partly_cloudy_puresky', 'lebombo'], surfaces: ['wood_floor_deck', 'painted_plaster_wall', 'aerial_beach_01', 'rocky_terrain_02'] });
const W3 = () => new THREE.Vector3(), PI = Math.PI;
// the hero's face (a crop of the hook's close-up), used on posters and screens
const FACE = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = 'face.jpg'; });
const give = (p, seed, o = {}) => { p.A = actor(p, { seed, ...o }); p.root.updateMatrixWorld(true); p.play = (t, b, op) => p.A.play(t, b, op); p.M = mocap(p, MO); return p; };
const faceAt = (p, clip, t = 0, o) => { p.play(0, [{ at: 0, do: 'stand', face: 'neutral' }], {}); p.M.pose(clip, t, o); p.root.updateMatrixWorld(true); return p.face.getWorldPosition(W3()).toArray(); };
const add = (a, b) => a.map((x, i) => x + b[i]);
const camN = (f = 36) => { const c = cam(f); c.near = 0.01; c.updateProjectionMatrix(); return c; };
const SLEEP = 'sleepy*1.5';
// a segmented camera: SEG = [[t0, u => ({ pos, look, fov })], ...]; each segment reads as a cut
function seg(c, t, SEG) { let i = SEG.length - 1; while (i > 0 && t < SEG[i][0]) i--; const f = SEG[i][1](t - SEG[i][0], t); if (f.fov && c.fov !== f.fov) { c.fov = f.fov; c.updateProjectionMatrix(); } place(c, f.pos, f.look); }
// a mosquito placed in a scene; fly(m, t, pos, look, o) moves it
const MQ = (scene, kind, pos, o = {}) => { const m = mosquito({ kind, seed: o.seed ?? 1, scale: o.scale ?? 1 }); m.position.set(...pos); if (o.ry != null) m.rotation.y = o.ry; if (o.mood) m.mood(o.mood); scene.add(m); return m; };
const fly = (m, t, pos, look, o = {}) => { m.position.set(...pos); if (look) m.lookAt(...look); m.update(t, o); };
const stand = (m, t, o = {}) => m.update(t, { legs: 0, amp: 0.25, bob: 0.3, ...o });
// canvases with the hero's face
function faceCanvas(kind) {
  const c = document.createElement('canvas'); c.width = 512; c.height = kind === 'wanted' ? 680 : 288; const x = c.getContext('2d');
  const face = (X, Y, w, h) => { if (FACE) x.drawImage(FACE, X, Y, w, h); else { x.fillStyle = '#c89a7a'; x.fillRect(X, Y, w, h); x.fillStyle = '#3a2a20'; x.beginPath(); x.arc(X + w / 2, Y + h * 0.55, w * 0.32, 0, 7); x.fill(); } };
  if (kind === 'wanted') {
    x.fillStyle = '#eadcb4'; x.fillRect(0, 0, 512, 680); x.fillStyle = '#2a1a10'; x.font = '900 82px Georgia'; x.textAlign = 'center'; x.fillText('MOST WANTED', 256, 92);
    face(86, 128, 340, 340); x.lineWidth = 6; x.strokeStyle = '#2a1a10'; x.strokeRect(86, 128, 340, 340);
    x.font = '900 46px Georgia'; x.fillText('HUMAN #1', 256, 530); x.fillStyle = '#a0101e'; x.font = '900 36px Arial Black, Arial'; x.fillText('REWARD: 1,000,000', 256, 590); x.fillText('DROPS OF BLOOD', 256, 636);
  } else if (kind === 'news') {
    x.fillStyle = '#0c1a3a'; x.fillRect(0, 0, 512, 288); face(16, 30, 210, 210); x.fillStyle = '#c8102e'; x.fillRect(0, 238, 512, 50); x.fillStyle = '#fff'; x.font = '900 30px Arial Black, Arial';
    x.fillText('BREAKING: STAY AWAY!', 30, 274); x.font = '900 40px Arial Black, Arial'; x.fillStyle = '#ffd040'; x.fillText('MOST', 250, 80); x.fillText('DANGEROUS', 250, 130); x.fillText('HUMAN', 250, 180);
  } else {   // the tiny TV: the hero's face with a red X
    x.fillStyle = '#18243a'; x.fillRect(0, 0, 512, 288); face(130, 14, 250, 250); x.strokeStyle = '#ff2030'; x.lineWidth = 22; x.beginPath(); x.moveTo(140, 24); x.lineTo(370, 254); x.moveTo(370, 24); x.lineTo(140, 254); x.stroke();
    x.fillStyle = '#ffd040'; x.font = '900 34px Arial Black, Arial'; x.textAlign = 'center'; x.fillText('STAY AWAY', 256, 278);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const plane = (tex, w, h, basic = true) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide })); m.userData.text = true; return m; };
// a puff (poof) of smoke at a point, k 0..1
function puff(scene, n = 8, color = 0xdddddd) { const g = new THREE.Group(), P = []; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.8, roughness: 1, depthWrite: false })); m.userData.noShadow = true; g.add(m); P.push({ m, d: [Math.sin(i * 2.4), Math.cos(i * 1.7) * 0.6 + 0.3, Math.cos(i * 2.4)] }); } scene.add(g);
  g.set = (k, s = 0.05) => { g.visible = k > 0 && k < 1; for (const p of P) { p.m.position.set(...p.d.map(v => v * k * s * 2)); p.m.scale.setScalar(s * (0.3 + k * 0.8)); p.m.material.opacity = 0.8 * (1 - k); } }; g.set(0); return g; }
// an electric zap burst: a star of bright rods
function zapStar(scene, s = 0.06) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0xbff4ff, toneMapped: false }); for (let i = 0; i < 9; i++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.001, s, 4), m); r.rotation.set(i * 0.7, i * 1.3, i * 2.1); g.add(r); } const L = new THREE.PointLight(0x9fe8ff, 0, 2, 2); g.add(L); scene.add(g); g.set = k => { g.visible = k > 0 && k < 1; g.scale.setScalar(0.5 + k * 1.5); L.intensity = (1 - k) * 4; }; g.set(0); return g; }

// If mosquitoes had their own government, you would probably be their most wanted criminal.
export const CAPTIONS = [
  [0.00, 'If mosquitoes had'],
  [0.96, 'their own government'],
  [2.00, 'you would probably'],
  [2.64, 'be their most'],
  [3.28, 'wanted criminal'],
  [4.56, 'Every night'],
  [5.28, 'thousands of mosquitoes'],
  [6.40, 'would leave their'],
  [6.80, 'homes to collect'],
  [7.52, 'food'],
  [8.00, 'But many of them'],
  [8.80, 'would never return'],
  [9.92, 'The mosquito government'],
  [10.96, 'would declare your'],
  [11.60, 'bedroom a dangerous'],
  [12.80, 'war zone'],
  [13.92, 'Your electric mosquito'],
  [14.96, 'racket would be'],
  [15.68, 'classified as a weapon'],
  [16.72, 'of mass destruction'],
  [18.24, 'And your mosquito'],
  [19.04, 'repellent would be'],
  [19.84, 'banned under international'],
  [21.04, 'mosquito law'],
  [22.40, 'Mosquito news channels'],
  [23.60, 'would broadcast your'],
  [24.40, 'face'],
  [24.80, 'warning citizens to stay'],
  [26.16, 'away from your'],
  [26.80, 'house'],
  [27.60, 'Meanwhile'],
  [28.24, 'mosquito scientists'],
  [29.28, 'would spend billions'],
  [30.08, 'developing tiny helmets'],
  [31.36, 'that could survive'],
  [31.92, 'human slaps'],
  [33.28, 'Their military would'],
  [34.16, 'train elite soldiers'],
  [35.20, 'to attack humans'],
  [36.08, 'while they were'],
  [36.64, 'sleeping'],
  [37.68, 'But there would'],
  [38.32, 'always be one'],
  [38.88, 'stupid mosquito who'],
  [40.08, 'ignored the entire'],
  [40.88, 'military strategy'],
  [42.32, 'Instead of silently'],
  [43.36, 'collecting blood'],
  [44.24, 'he would fly'],
  [44.80, 'directly into your'],
  [45.52, 'ear and announce'],
  [46.40, 'his arrival'],
  [47.72, 'Bzzzzzzzzzz'],
  [48.88, 'You would immediately'],
  [49.60, 'turn on the lights'],
  [50.32, 'and destroy the entire'],
  [51.28, 'squad'],
  [52.24, 'The following morning'],
  [53.04, 'the mosquito president'],
  [54.00, 'would hold an emergency'],
  [54.88, 'press conference'],
  [56.16, '"We have lost'],
  [56.96, '47 brave soldiers'],
  [58.72, 'and the human'],
  [59.36, 'didn\'t even wake'],
  [60.08, 'up properly."'],
  [60.84, 'And after'],
  [61.36, 'years of military'],
  [62.32, 'research'],
  [62.96, 'billions in government'],
  [64.08, 'spending'],
  [64.64, 'and countless failed'],
  [65.68, 'missions'],
  [66.32, 'Their greatest enemy'],
  [67.44, 'would still be'],
  [67.92, 'a five-dollar mosquito'],
  [69.12, 'net', 69.78],
];
export const DURATION = 69.98;
export const FADES = [];

// ---------- places ----------
function room(makeStage, { on = false, wall } = {}) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 0.6, -0.3], size: 3 });
  const R = bedroom(scene, W, { on, wall });
  if (on) { useSky(scene, W.sky.lebombo, { sunAt: PI - 0.5, strength: 0.25 }); lampLight(scene, { at: [-1.1, 0.95, -0.95], power: 1.4 }); lampLight(scene, { at: [0.3, 2.6, 0.4], power: 1.6, color: 0xfff0d8 }); }
  else { useSky(scene, W.sky.lebombo, { sunAt: -PI / 2, strength: 0.06 }); windowLight(scene, { from: [2.6, 2.2, -0.2], to: [0, 0.6, -0.3], color: 0x8fb0ff, power: 0.9 }); }
  return { scene, R };
}
// the hero asleep on his back in bed (head on the pillow at -z)
function sleeper(scene, seed = 1, y = 0.64) { const H = give(makePerson(CAST.ken), seed); H.root.rotation.x = -PI / 2; H.root.position.set(0, y, 0.98); scene.add(H.root); return H; }
// the mosquitoes' night garden: dark grass, tiny houses, the human house far behind with one lit window
function garden(makeStage, { houses = 7 } = {}) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 0.3, 0], size: 4 });
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), W.surface('aerial_beach_01', { w: 60, h: 60, size: 2.5, tint: 0x5a7048 })); gr.rotation.x = -PI / 2; gr.receiveShadow = true; scene.add(gr);
  const pos = [[-0.8, -0.4], [0.7, -0.6], [-0.2, -1.3], [1.4, -1.6], [-1.5, -1.2], [0.3, -2.2], [-0.9, -2.6], [1.6, -0.2]];
  pos.slice(0, houses).forEach(([x, z], i) => { const h = tinyHouse({ color: [0xd9a46a, 0xc9c4b0, 0xa8c0d0, 0xe0c090][i % 4], roof: [0x9a3a2a, 0x3a5a7a, 0x6a4a2a][i % 3], seed: i }); h.position.set(x, 0, z); h.rotation.y = -x * 0.25; scene.add(h); });
  const tuft = new THREE.MeshStandardMaterial({ color: 0x3e6a2e, roughness: 0.9 });
  for (let i = 0; i < 70; i++) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.25 + (i % 5) * 0.06, 4), tuft); b.position.set(Math.sin(i * 12.9) * 3, 0.12, -Math.abs(Math.cos(i * 7.3)) * 4 + 0.6); b.rotation.z = Math.sin(i) * 0.3; b.castShadow = true; scene.add(b); }
  // the giant human house: a wall far away with a warm lit window
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), W.surface('painted_plaster_wall', { w: 30, h: 14, size: 3, tint: 0x8a8070 })); wall.position.set(0, 7, -16); scene.add(wall);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(4, 3.2), new THREE.MeshBasicMaterial({ color: 0xffcf80, toneMapped: false })); win.position.set(2.5, 4.5, -15.9); scene.add(win);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.2, 24, 12), new THREE.MeshBasicMaterial({ color: 0xf4f0dc, toneMapped: false })); moon.position.set(-9, 15, -30); scene.add(moon);
  lampLight(scene, { at: [2.5, 4.5, -14], color: 0xffc070, power: 0.8, shadow: false });
  return scene;
}
// the capital in the morning: grass, the parliament, a real sky
function capital(makeStage) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 0.6, 0], size: 5 });
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), W.surface('aerial_beach_01', { w: 60, h: 60, size: 2.5, tint: 0x8aa868 })); gr.rotation.x = -PI / 2; gr.receiveShadow = true; scene.add(gr);
  const P = parliament(); P.position.set(0, 0, -1.6); scene.add(P);
  useSky(scene, W.sky.kloofendal_48d_partly_cloudy_puresky, { sunAt: 2.4, show: true, blur: 0.02 });
  return { scene, P };
}
function studio(makeStage, col) { const scene = stage(makeStage, 6); studioFloor(scene, col); depthSun(scene, { at: [0, 0.3, 0], size: 3 }); return scene; }
// a mosquito-size room (the family's living room): plank floor, a papered wall
function nest(makeStage) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 0.3, 0], size: 3 });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), W.surface('wood_floor_deck', { w: 8, h: 8, size: 0.8 })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; scene.add(fl);
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(8, 3), W.surface('painted_plaster_wall', { w: 8, h: 3, size: 0.8, tint: 0xe8c8a0 })); wl.position.set(0, 1.5, -0.9); wl.receiveShadow = true; scene.add(wl);
  useSky(scene, W.sky.lebombo, { sunAt: PI - 0.6, strength: 0.5 }); lampLight(scene, { at: [-0.6, 1.0, 0.2], power: 0.8 });
  return scene;
}

// ============ 1: HOOK. If mosquitoes had their own government, you would probably be their most wanted criminal. ============
function s1({ makeStage }) {
  const { scene } = room(makeStage);
  const H = sleeper(scene, 1), f = faceAt(H, 'Idle_Loop');
  const m1 = MQ(scene, 'soldier', [0, 1, 0], { scale: 0.3, seed: 2, mood: 'angry' });
  const sw = swarm(12, { kind: 'soldier', scale: 0.25, seed: 4 }); scene.add(sw);
  const post = plane(faceCanvas('wanted'), 0.3, 0.4, false); scene.add(post);
  const ca = MQ(scene, 'soldier', [0, 0, 0], { scale: 0.25, seed: 5, mood: 'proud' }), cb = MQ(scene, 'soldier', [0, 0, 0], { scale: 0.25, seed: 6, mood: 'angry' });
  const mp = t => [f[0] + 0.16 * Math.sin(t * 2.2), f[1] + 0.13 + 0.04 * Math.sin(t * 3.3), f[2] + 0.06 + 0.1 * Math.cos(t * 2.2)];
  const pp = t => [-0.25 + t * 0.12, f[1] + 0.32, f[2] + 0.55];
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'swat', face: 'wince', look: 'away', e: 1.3 }, { at: 1.0, do: 'stand', face: SLEEP, look: 'away' }, { at: 3.4, do: 'swat', face: 'annoyed', look: m1 }], { mood: 'tired', T });
    H.M.pose('Idle_Loop', t);
    fly(m1, t, mp(t), f); sw.update(t, [0, 1.25, 0.1], [0.55, 0.22, 0.7], { face: f });
    const p = pp(t); post.position.set(...p); post.rotation.set(0, 0, Math.sin(t * 3) * 0.05);
    fly(ca, t, add(p, [-0.17, 0.2, 0.02]), add(p, [0, 0.2, 2])); fly(cb, t + 0.3, add(p, [0.17, 0.2, 0.02]), add(p, [0, 0.2, 2]));
    seg(c, t, [[0, u => ({ pos: [f[0] + 0.08, f[1] + 0.72 - 0.07 * u, f[2] + 0.32], look: [f[0], f[1], f[2] + 0.07], fov: 38 })],
      [0.9, (u, tt) => { const q = mp(tt); return { pos: add(q, [0.1, 0.02, 0.2 - 0.03 * u]), look: q, fov: 34 }; }],
      [1.8, u => ({ pos: [0.35, 2.45 - 0.15 * u, 0.55], look: [0, 0.6, -0.05], fov: 42 })],
      [2.6, (u, tt) => { const q = pp(tt); return { pos: add(q, [0.05, 0.03, 0.62 - 0.08 * u]), look: q, fov: 36 }; }],
      [3.5, u => ({ pos: [f[0] - 0.14, f[1] + 0.8 - 0.05 * u, f[2] + 0.42], look: [f[0], f[1], f[2] + 0.08], fov: 38 })]]);
    return {};
  } };
}
// ============ 2a: Every night, thousands of mosquitoes would leave their homes ============
function s2a({ makeStage }) {
  const scene = garden(makeStage);
  const dad = MQ(scene, 'plain', [0.05, 0.21, 0.25], { seed: 11, mood: 'proud' }), mom = MQ(scene, 'mom', [-0.35, 0.21, 0.1], { seed: 12, mood: 'happy' }), kid = MQ(scene, 'plain', [-0.15, 0.13, 0.35], { seed: 13, scale: 0.6 });
  const pail = new THREE.Group(); pail.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.05, 12, 1, true), new THREE.MeshStandardMaterial({ color: 0x9a9aa2, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }))); shadowAll(pail); scene.add(pail);
  const many = swarm(26, { scale: 0.7, seed: 9 }); scene.add(many);
  const c = camN(36);
  return { scene, camera: c, update(t) {
    const up = easeInOut(range(t, 0.7, 1.75)), dp = [0.05 + up * 0.2, 0.21 + up * 0.9, 0.25 - up * 0.6];
    fly(dad, t, dp, up > 0.05 ? add(dp, [0.2, 0.5, -1]) : [0.05, 0.3, 2], { legs: up, amp: 0.3 + up }); pail.position.set(dp[0], dp[1] - 0.17, dp[2] + 0.02);
    mom.lookAt(...dp); stand(mom, t); mom.mood(t > 1 ? 'sad' : 'happy');
    kid.lookAt(...dp); stand(kid, t, { amp: 0.6 });
    many.update(t, [0.2, 0.6 + t * 0.35, -1.5 - t * 0.4], [1.6, 0.4, 1.0]);
    follow(c, t, tt => ({ pos: [0.5, 0.45 + 0.12 * tt, 2.0 - 0.1 * tt], look: [-0.1, 0.3 + 0.15 * tt, 0.1] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 2b: to collect food. (the swarm rises to the giant lit window) ============
function s2b({ makeStage }) {
  const scene = garden(makeStage);
  const sw = swarm(60, { scale: 0.5, seed: 21 }); scene.add(sw);
  const lead = MQ(scene, 'plain', [0, 0, 0], { seed: 22, mood: 'proud' });
  const ctr = t => [0.5 + t * 0.6, 0.5 + t * 0.9, -1.0 - t * 2.2];
  const c = camN(40);
  return { scene, camera: c, update(t) {
    const p = ctr(t); sw.update(t, p, [1.4, 0.6, 1.2]); fly(lead, t, add(p, [-0.3, -0.2, 1.4]), [2.5, 4.5, -16]);
    follow(c, t, tt => { const q = ctr(tt); return { pos: add(q, [-0.6, -0.3, 4.0]), look: [1.4 + 0.1 * tt, 2.2 + 0.4 * tt, -12] }; }, { rig: 'steadicam' });
    return {};
  } };
}
// ============ 3: But many of them would never return. ============
function s3({ makeStage }) {
  const scene = garden(makeStage, { houses: 5 });
  const mom = MQ(scene, 'mom', [-0.68, 0.21, -0.2], { seed: 31, mood: 'sad' }), kid = MQ(scene, 'plain', [-0.5, 0.13, -0.12], { seed: 32, scale: 0.6, mood: 'sad' });
  const tear = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.05 })); scene.add(tear);
  const cnt = ['1 HOME', '2 HOME', '...'].map((s, i) => { const p = textPlane(i < 2 ? s : '0 HOME', { w: 0.5, h: 0.12, fg: '#ffd27a', px: 512 }); p.position.set(-0.6, 0.7, -0.3); p.visible = false; scene.add(p); return p; });
  const c = camN(36);
  return { scene, camera: c, update(t) {
    mom.rotation.y = 0.35; stand(mom, t); mom.look(0.3, 0.4); kid.rotation.y = -0.1; stand(kid, t + 1); kid.look(0.5, 0.5); kid.mood(t > 1 ? 'scared' : 'sad');
    const k = (t * 0.9) % 1; const hp = mom.head.getWorldPosition(W3()); tear.position.set(hp.x + 0.03, hp.y + 0.01 - k * 0.2, hp.z + 0.06);
    follow(c, t, tt => ({ pos: [-0.2, 0.4, 1.6 - 0.25 * tt], look: [-0.6, 0.28, -0.2] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 4a: The mosquito government ============
function s4a({ makeStage }) {
  const { scene, P } = capital(makeStage);
  const sw = swarm(8, { kinds: ['president', 'judge', 'anchor', 'soldier'], seed: 41 }); scene.add(sw);
  const c = camN(40);
  return { scene, camera: c, update(t) {
    P.wave(t); sw.update(t, [0, 0.85, -0.4], [0.9, 0.25, 0.25], { face: [0, 1, 3] });
    follow(c, t, tt => ({ pos: [0.6 - 0.25 * tt, 0.35 + 0.25 * tt, 2.6 - 0.2 * tt], look: [0, 1.1, -1.4] }), { rig: 'heavy' });
    return {};
  } };
}
// ============ 4b: would declare your bedroom a dangerous war zone. ============
function s4b({ makeStage }) {
  const { scene } = room(makeStage);
  const H = sleeper(scene, 3); faceAt(H, 'Idle_Loop');
  const zone = textPlane('WAR ZONE', { w: 0.9, h: 0.22, fg: '#ff2a2a', px: 1024 }); zone.rotation.x = -PI / 2; zone.position.set(0, 1.25, 0.15); scene.add(zone);
  const tapeTex = (() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 32; const x = cv.getContext('2d'); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#111' : '#f2c81a'; x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16 + 16, 0); x.lineTo(i * 16, 32); x.lineTo(i * 16 - 16, 32); x.fill(); } const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.repeat.set(4, 1); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (const [w, x, z, r] of [[1.9, 0, 1.25, 0], [1.9, 0, -1.2, 0], [2.4, -0.95, 0, PI / 2], [2.4, 0.95, 0, PI / 2]]) { const tp = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.06), new THREE.MeshBasicMaterial({ map: tapeTex, side: THREE.DoubleSide })); tp.position.set(x, 0.75, z); tp.rotation.y = r; scene.add(tp); }
  const red = new THREE.PointLight(0xff2020, 0, 4, 2); red.position.set(0, 1.6, 0.2); scene.add(red);
  const sw = swarm(10, { kind: 'soldier', scale: 0.25, seed: 44 }); scene.add(sw);
  const c = camN(44);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: SLEEP, look: 'away' }], { mood: 'tired', T }); H.M.pose('Idle_Loop', t);
    red.intensity = 2.5 * (0.5 + 0.5 * Math.sin(t * 9)); zone.scale.setScalar(easeOut(range(t, 0.9, 1.3)) + 0.001);
    sw.update(t, [0, 1.0, 0.1], [0.7, 0.15, 0.9]);
    follow(c, t, tt => ({ pos: [0.05, 3.0 - 0.3 * tt, 0.9 - 0.1 * tt], look: [0, 0.6, 0.05] }), { rig: 'heavy' });
    return {};
  } };
}
// ============ 5a: Your electric mosquito racket ============
function s5a({ makeStage }) {
  const { scene, R } = room(makeStage);
  const rp = R.racket.localToWorld(V(0, 0.33, 0)).toArray(); R.racket.updateMatrixWorld(true);
  const m = MQ(scene, 'plain', [0, 0, 0], { scale: 0.3, seed: 51, mood: 'happy' }), pf = puff(scene, 8, 0x555555), zs = zapStar(scene, 0.08);
  const ml = new THREE.PointLight(0x9fb8ff, 1.8, 3, 2); ml.position.set(rp[0] + 0.5, rp[1] + 0.6, rp[2] + 0.5); scene.add(ml);
  const HIT = 1.15, mp = t => [rp[0] + 0.25 - 0.2 * easeInOut(range(t, 0.2, HIT)), rp[1] + 0.15 - 0.1 * easeInOut(range(t, 0.2, HIT)), rp[2] + 0.15];
  const c = camN(34);
  return { scene, camera: c, update(t) {
    m.visible = t < HIT; fly(m, t, mp(t), rp); m.mood(t > 0.8 ? 'shock' : 'happy');
    R.racket.zap(t > HIT && t < HIT + 0.5 ? 1 : (Math.sin(t * 23) > 0.85 ? 0.4 : 0), t); const q = mp(HIT); pf.position.set(...q); pf.set(range(t, HIT, HIT + 0.8)); zs.position.set(...q); zs.set(range(t, HIT, HIT + 0.3));
    follow(c, t, tt => ({ pos: [rp[0] + 0.75, rp[1] + 0.45, rp[2] + 0.8 - 0.08 * tt], look: [rp[0] + 0.05, rp[1] + 0.02, rp[2]] }), { rig: 'handheld' });
    return { fx: t > HIT && t < HIT + 0.12 ? { flash: 0.8 } : {} };
  } };
}
// ============ 5b: would be classified as a weapon of mass destruction. ============
function s5b({ makeStage }) {
  const scene = studio(makeStage, 'purple');
  const rk = racket(); rk.scale.setScalar(3); rk.position.set(0, 0.62, -0.3); rk.rotation.z = 0.15; scene.add(rk);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.6, 24), new THREE.MeshStandardMaterial({ color: 0x2a2a34, roughness: 0.4 })); ped.position.set(0, 0.3, -0.3); ped.castShadow = ped.receiveShadow = true; scene.add(ped);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.4, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xccefff, transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false })); glass.position.set(0, 1.3, -0.3); scene.add(glass);
  const sign = textPlane('WEAPON OF', { w: 1.2, h: 0.2, fg: '#ff3a3a', px: 1024, lines: null }); sign.position.set(0, 2.42, -0.6); scene.add(sign);
  const sign2 = textPlane('MASS DESTRUCTION', { w: 1.6, h: 0.2, fg: '#ff3a3a', px: 1024 }); sign2.position.set(0, 2.2, -0.6); scene.add(sign2);
  const g1 = MQ(scene, 'soldier', [-0.65, 0.21, 0.25], { seed: 52, mood: 'scared' }), g2 = MQ(scene, 'soldier', [0.65, 0.21, 0.25], { seed: 53, mood: 'scared' });
  const red = new THREE.PointLight(0xff3030, 3, 3, 2); red.position.set(0, 1.8, 0.4); scene.add(red);
  const c = camN(38);
  return { scene, camera: c, update(t) {
    rk.zap(Math.sin(t * 17) > 0.7 ? 0.7 : 0, t); red.intensity = 2 + Math.sin(t * 6);
    g1.lookAt(0, 1.0, -0.3); g2.lookAt(0, 1.0, -0.3); stand(g1, t); stand(g2, t + 1); g1.rotation.z = Math.sin(t * 30) * 0.03; g2.rotation.z = Math.sin(t * 31) * 0.03;
    follow(c, t, tt => ({ pos: [0.2 - 0.1 * tt, 0.55 + 0.12 * tt, 3.9 - 0.3 * tt], look: [0, 1.3, -0.3] }), { rig: 'heavy' });
    return {};
  } };
}
// ============ 6a: And your mosquito repellent ============
function s6a({ makeStage }) {
  const scene = studio(makeStage, 'mint');
  const can = repellent(); can.scale.setScalar(4); can.position.set(0, 0, 0); scene.add(can);
  const cloud = sprayCloud(3); cloud.scale.setScalar(1.5); cloud.position.set(0, 0.82, 0.12); cloud.rotation.y = 0.5; scene.add(cloud);
  const hand = makeHand({ side: 'r', sleeve: 0x3a5d9a, scale: 2.4 }); hand.pose('point'); const hg = hand; scene.add(hg);
  const M = [0, 1, 2].map(i => MQ(scene, 'plain', [0, 0, 0], { seed: 61 + i, mood: 'happy' }));
  const c = camN(38);
  return { scene, camera: c, update(t) {
    const press = easeInOut(range(t, 0.15, 0.4)); hg.position.set(-0.05, 1.12 - press * 0.06, -0.05); hg.rotation.set(PI * 0.95, 0, -0.2);
    cloud.update(range(t, 0.35, 1.6));
    M.forEach((m, i) => { const k = range(t, 0.7 + i * 0.15, 1.3 + i * 0.15), base = [0.5 + i * 0.25, 0.75 + (i % 2) * 0.2, 0.5 - i * 0.2]; m.mood(k > 0 ? 'shock' : 'happy');
      fly(m, t, [base[0] + k * 0.1, base[1] - easeInOut(k) * (base[1] - 0.05), base[2]], [0, 0.8, 0], { amp: 1 - k }); m.rotation.z += k * 2.6; m.blink(k > 0.6 ? 1 : 0); });
    follow(c, t, tt => ({ pos: [2.2 - 0.15 * tt, 1.0, 2.9 - 0.1 * tt], look: [0.4, 0.62, 0.1] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 6b: would be banned under international mosquito law. ============
function s6b({ makeStage }) {
  const scene = studio(makeStage, 'orange');
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.55, 0.35), new THREE.MeshStandardMaterial({ color: 0x5a3a26, roughness: 0.5 })); bench.position.set(0, 0.275, 0); bench.castShadow = bench.receiveShadow = true; scene.add(bench);
  const J = MQ(scene, 'judge', [0, 0.72, -0.05], { seed: 64, mood: 'angry' });
  const gav = new THREE.Group(); const gm = new THREE.MeshStandardMaterial({ color: 0x4a2a16, roughness: 0.4 }); const gh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 14), gm); gh.rotation.z = PI / 2; gav.add(gh); const gs = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 8), gm); gs.position.y = -0.1; gav.add(gs); shadowAll(gav); scene.add(gav);
  const can = repellent(); can.scale.setScalar(4); can.position.set(0, 0.75, -1.1); scene.add(can);
  const ban = new THREE.Group(); const bm = new THREE.MeshBasicMaterial({ color: 0xe01a1a, toneMapped: false }); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 10, 40), bm); ban.add(ring); const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.05), bm); bar.rotation.z = -PI / 4; ban.add(bar); ban.position.set(0, 1.12, -0.8); scene.add(ban);
  const law = textPlane('INTERNATIONAL MOSQUITO LAW', { w: 1.8, h: 0.14, fg: '#ffffff', bg: '#7a1010', px: 1024, font: '900 64px Georgia' }); law.position.set(0, 1.92, -1.0); scene.add(law);
  const stamp = textPlane('BANNED', { w: 0.9, h: 0.3, fg: '#e01a1a', px: 512 }); stamp.position.set(0, 0.32, 0.18); scene.add(stamp);
  const c = camN(38);
  return { scene, camera: c, update(t) {
    stand(J, t, { amp: 0.4 }); J.lookAt(0, 0.72, 3);
    const k = t % 0.7, hit = k > 0.35 ? Math.max(0, 1 - (k - 0.35) * 4) : easeInOut(k / 0.35);
    gav.position.set(0.22, 0.6 + 0.05 + (1 - hit) * 0.18, 0.08); gav.rotation.z = (1 - hit) * 0.9;
    ban.scale.setScalar(0.001 + easeOut(range(t, 0.5, 0.8))); stamp.scale.setScalar(0.001 + easeOut(range(t, 1.2, 1.4)) * (1 + 0.6 * (1 - range(t, 1.2, 1.5))));
    follow(c, t, tt => ({ pos: [0.15, 0.95, 2.5 - 0.35 * tt], look: [0, 1.0, -0.5] }), { rig: 'handheld' });
    return { fx: t > 1.2 && t < 1.3 ? { punch: 0.6 } : {} };
  } };
}
// ============ 7a: Mosquito news channels would broadcast your face ============
function s7a({ makeStage }) {
  const scene = studio(makeStage, 'purple');
  const D = newsDesk(faceCanvas('news')); scene.add(D);
  const A = MQ(scene, 'anchor', [0, 0.52, -0.55], { seed: 71, mood: 'shock' });
  const c = camN(36);
  return { scene, camera: c, update(t) {
    A.update(t, { legs: 0, amp: 0.2, bob: 0.2 }); A.lookAt(0.0, 0.55, 3); A.talk(t > 0.2 ? 0.5 + 0.5 * Math.sin(t * 16) : 0); A.mood(t < 1.3 ? 'shock' : 'angry');
    seg(c, t, [[0, u => ({ pos: [0.7, 0.75, 1.9 - 0.1 * u], look: [0, 0.7, -0.6], fov: 36 })], [1.35, u => ({ pos: [0.15, 0.95, 1.3 - 0.15 * u], look: [-0.4, 0.9, -0.9], fov: 40 })]]);
    return {};
  } };
}
// ============ 7b: warning citizens to stay away from your house. ============
function s7b({ makeStage }) {
  const scene = nest(makeStage);
  const couch = new THREE.Group(); const cm = new THREE.MeshStandardMaterial({ color: 0x8a3a4a, roughness: 0.9 }); couch.add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.34), cm)); couch.children[0].position.y = 0.08; const bk = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 0.08), cm); bk.position.set(0, 0.2, -0.15); couch.add(bk); shadowAll(couch); couch.position.set(0, 0, 0.6); couch.rotation.y = PI; scene.add(couch);
  const tv = new THREE.Group(); tv.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.38, 0.06), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.4 }))); const scr = plane(faceCanvas('tv'), 0.54, 0.31); scr.position.z = 0.032; tv.add(scr); tv.position.set(0, 0.45, -0.3); shadowAll(tv); scene.add(tv);
  tv.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.08), new THREE.MeshStandardMaterial({ color: 0x333333 }))); tv.children[2].position.y = -0.32;
  const glow = new THREE.PointLight(0x9ab8ff, 1.5, 2, 2); glow.position.set(0, 0.45, -0.1); scene.add(glow);
  const mom = MQ(scene, 'mom', [-0.2, 0.37, 0.62], { seed: 72, ry: PI, mood: 'scared' }), dad = MQ(scene, 'plain', [0.25, 0.37, 0.62], { seed: 73, ry: PI, mood: 'shock' }), kid = MQ(scene, 'plain', [0.02, 0.29, 0.6], { seed: 74, scale: 0.6, ry: PI, mood: 'scared' });
  const c = camN(38);
  return { scene, camera: c, update(t) {
    for (const [m, o] of [[mom, 0], [dad, 1], [kid, 2]]) { m.lookAt(0, 0.45, -0.3); stand(m, t + o); }
    kid.position.x = 0.02 - 0.12 * easeInOut(range(t, 0.8, 1.2)); kid.position.y = 0.29 + 0.04 * easeInOut(range(t, 0.8, 1.2));
    dad.mood(t > 1.5 ? 'scared' : 'shock');
    seg(c, t, [[0, u => ({ pos: [0.6, 0.78, -0.25 - 0.05 * u], look: [0, 0.42, 0.62], fov: 50 })], [1.4, u => ({ pos: [0.45, 0.7, 2.0 - 0.12 * u], look: [0, 0.45, -0.3], fov: 38 })]]);
    return {};
  } };
}
// ============ 8a: Meanwhile, mosquito scientists would spend billions developing tiny helmets ============
function s8a({ makeStage }) {
  const scene = studio(makeStage, 'white');
  const B = labBench(); B.position.set(0, 0, -0.5); scene.add(B);
  const hp = helmetProp(); hp.scale.setScalar(1.6); hp.position.set(0, 0.62, -0.1); scene.add(hp); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.15, 16), new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.6, roughness: 0.3 })); st.position.set(0, 0.545, -0.1); scene.add(st);
  const S = [[-0.38, 0.62, 0.05, 81], [0.36, 0.64, 0.1, 82], [0.05, 0.85, 0.35, 83]].map(([x, y, z, s]) => MQ(scene, 'scientist', [x, y, z], { seed: s, mood: 'happy' }));
  for (let i = 0; i < 5; i++) { const ms = moneyStack(5 + i * 2, i); ms.scale.setScalar(1.6); ms.position.set(0.75 + (i % 2) * 0.26, 0, -0.15 + i * 0.12); scene.add(ms); }
  const cnt = ['$1,000,000,000', '$2,000,000,000', '$5,000,000,000'].map(s => { const p = textPlane(s, { w: 1.4, h: 0.2, fg: '#1f8a4c', px: 1024 }); p.position.set(0.1, 1.35, -0.9); scene.add(p); return p; });
  const c = camN(38);
  return { scene, camera: c, update(t) {
    S.forEach((m, i) => { fly(m, t + i, m.position.toArray(), [0, 0.65, -0.1], { amp: 0.6, bob: 0.6 }); m.mood(i === 2 ? 'proud' : 'happy'); });
    hp.rotation.y = t * 1.2; const i = t < 0.8 ? 0 : t < 1.6 ? 1 : 2; cnt.forEach((p, j) => p.visible = j === i);
    follow(c, t, tt => ({ pos: [0.4 + 0.1 * tt, 1.1, 3.0 - 0.15 * tt], look: [0.15, 0.95, -0.4] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 8b: that could survive human slaps. (a giant hand comes down on a test mosquito) ============
function s8b({ makeStage }) {
  const scene = studio(makeStage, 'white');
  const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, 0.8), new THREE.MeshStandardMaterial({ color: 0xd8dde2, roughness: 0.5 })); tbl.position.set(0, 0.25, 0); tbl.castShadow = tbl.receiveShadow = true; scene.add(tbl);
  const T = MQ(scene, 'soldier', [0, 0.71, 0.05], { seed: 84, mood: 'proud' });
  const hand = makeHand({ side: 'r', color: 0xe8b894, sleeve: null, scale: 3 }); hand.pose('flat'); scene.add(hand);
  const sci = MQ(scene, 'scientist', [0.55, 0.92, 0.3], { seed: 85, mood: 'happy' });
  const pf = puff(scene, 10, 0xffffff); pf.position.set(0, 0.62, 0.05);
  const HIT = 1.4;
  const c = camN(36);
  return { scene, camera: c, update(t) {
    const k = easeInOut(range(t, 0.6, HIT)), back = range(t, HIT + 0.5, HIT + 1.2);
    hand.position.set(0.05, 2.0 - k * 1.25 + back * 1.2, 0.05 - 0.2 * (1 - k)); hand.rotation.set(-PI / 2 + 0.25 * (1 - k), 0, 0);
    const sq = t > HIT ? 1 : 0; T.scale.set(0.001 + 1, 1 - sq * 0.75, 1 + sq * 0.3); T.position.y = 0.71 - sq * 0.14; T.mood(t > HIT ? 'derp' : t > 0.6 ? 'shock' : 'proud'); T.lookAt(0, 0.7, 3);
    T.update(t, { legs: t > HIT ? 0.6 : 0, amp: t > HIT ? 0 : 0.4, bob: 0 }); if (T.userData.helmet) { T.userData.helmet.position.y = 0.055 + (t > HIT ? 0.05 + Math.abs(Math.sin((t - HIT) * 9)) * 0.06 * Math.max(0, 1 - (t - HIT)) : 0); }
    sci.mood(t > HIT ? 'shock' : 'happy'); fly(sci, t, sci.position.toArray(), [0, 0.7, 0]); pf.set(range(t, HIT, HIT + 0.7), 0.12);
    seg(c, t, [[0, u => ({ pos: [1.2, 1.2, 2.4 - 0.1 * u], look: [0, 0.9, 0], fov: 38 })], [HIT - 0.05, u => ({ pos: [0.35, 0.8, 0.85], look: [0, 0.68, 0.05], fov: 34 })]]);
    return {};
  } };
}
// ============ 9a: Their military would train elite soldiers ============
function camp(makeStage) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 0.4, -0.5], size: 4 });
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), W.surface('rocky_terrain_02', { w: 60, h: 60, size: 2, tint: 0xb09a78 })); gr.rotation.x = -PI / 2; gr.receiveShadow = true; scene.add(gr);
  useSky(scene, W.sky.kloofendal_48d_partly_cloudy_puresky, { sunAt: 2.2, show: true, blur: 0.02 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.2, 8), new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.6 })); pole.position.set(-1.2, 1.1, -1.6); scene.add(pole);
  const fl = plane(flagTex(), 0.6, 0.38, false); fl.position.set(-0.9, 1.95, -1.6); scene.add(fl);
  const sign = textPlane('ELITE TRAINING CAMP', { w: 1.6, h: 0.18, fg: '#ffffff', bg: '#3a4a2a', px: 1024 }); sign.position.set(0.6, 1.4, -1.8); scene.add(sign);
  return scene;
}
function s9a({ makeStage }) {
  const scene = camp(makeStage);
  const S = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) S.push(MQ(scene, 'soldier', [(i - 2) * 0.35 + r * 0.06, 0.21, -0.4 - r * 0.38], { seed: 90 + r * 5 + i, mood: 'angry' }));
  const sg = MQ(scene, 'soldier', [0.25, 0.25, 0.55], { seed: 99, scale: 1.2, mood: 'angry', ry: PI });
  const c = camN(40);
  return { scene, camera: c, update(t) {
    S.forEach((m, i) => { const up = Math.max(0, Math.sin(t * 5 - i * 0.2)) * 0.05 * (t > 0.6 ? 1 : 0); m.position.y = 0.21 + up; stand(m, t + i * 0.1, { legs: up * 8 }); });
    stand(sg, t); sg.talk(0.5 + 0.5 * Math.sin(t * 18)); sg.mood('angry');
    follow(c, t, tt => ({ pos: [-0.7 + 0.3 * tt, 0.5 + 0.08 * tt, 1.6 - 0.1 * tt], look: [0.05, 0.3, -0.4] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 9b: to attack humans while they were sleeping. (they dive at a pillow dummy) ============
function s9b({ makeStage }) {
  const scene = camp(makeStage);
  const dummy = new THREE.Group(); const pil = new THREE.Mesh(new THREE.SphereGeometry(0.6, 24, 12), new THREE.MeshStandardMaterial({ color: 0xbdb6a8, roughness: 0.9 })); pil.scale.set(1.2, 0.35, 0.7); dummy.add(pil);
  const fc = textPlane('- _ -', { w: 0.5, h: 0.22, fg: '#222', px: 512 }); fc.rotation.x = -PI / 2; fc.position.set(-0.3, 0.22, 0); dummy.add(fc);
  const z = textPlane('Zzz', { w: 0.4, h: 0.2, fg: '#ffffff', px: 512 }); z.position.set(-0.2, 0.55, 0.2); dummy.add(z);
  dummy.position.set(0, 0.2, -0.6); shadowAll(dummy); scene.add(dummy);
  const D = [0, 1, 2, 3].map(i => MQ(scene, 'soldier', [0, 0, 0], { seed: 101 + i, mood: 'angry' }));
  const c = camN(40);
  return { scene, camera: c, update(t) {
    D.forEach((m, i) => { const k = ((t + i * 0.45) % 1.8) / 1.8, a = [1.4 - i * 0.2, 1.3, 0.6 - i * 0.3], b = [-0.3 + i * 0.22, 0.48, -0.55]; const e = easeInOut(Math.min(1, k * 1.6));
      const p = a.map((v, j) => v + (b[j] - v) * e); fly(m, t, p, b, { legs: 0.6 }); m.mood(e > 0.9 ? 'proud' : 'angry'); });
    z.position.y = 0.55 + Math.sin(t * 2) * 0.05;
    follow(c, t, tt => ({ pos: [1.5 - 0.2 * tt, 0.95, 1.6 - 0.15 * tt], look: [0.1, 0.45, -0.5] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 10a: But there would always be one stupid mosquito ============
function s10a({ makeStage }) {
  const scene = camp(makeStage);
  const S = []; for (let i = 0; i < 6; i++) S.push(MQ(scene, i === 5 ? 'stupid' : 'soldier', [-1.2 + i * 0.42, 0.21, -0.3], { seed: 110 + i, mood: 'angry' }));
  const X = -1.2 + 5 * 0.42;
  const c = camN(36);
  return { scene, camera: c, update(t) {
    S.forEach((m, i) => { if (i === 5) { m.position.y = 0.21 + Math.abs(Math.sin(t * 4)) * 0.08; m.rotation.y = Math.sin(t * 3) * 0.4; m.update(t, { legs: 0.5, amp: 1 }); m.look(Math.sin(t * 5), Math.cos(t * 4)); } else { m.lookAt(m.position.x, 0.21, 3); stand(m, t + i); } });
    follow(c, t, tt => { const x = -1.1 + (X + 1.1) * easeInOut(range(tt, 0.1, 1.5)); return { pos: [x + 0.1, 0.42, 1.3 - 0.3 * range(tt, 1.5, 2.3)], look: [x, 0.3, -0.3] }; }, { rig: 'steadicam' });
    return {};
  } };
}
// ============ 10b: who ignored the entire military strategy. ============
function s10b({ makeStage }) {
  const scene = camp(makeStage);
  const B = chalkboard(['PLAN: SILENT APPROACH', '1. LAND  2. DRINK  3. LEAVE']); B.position.set(0, 0.75, -0.6); scene.add(B);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), new THREE.MeshStandardMaterial({ color: 0x6a4630 })); leg.position.set(0, 0.2, -0.62); scene.add(leg);
  const sg = MQ(scene, 'soldier', [-0.55, 0.35, -0.3], { seed: 120, scale: 1.2, mood: 'angry' });
  const st = MQ(scene, 'stupid', [0, 0, 0], { seed: 121 });
  const c = camN(38);
  return { scene, camera: c, update(t) {
    fly(sg, t, [-0.55, 0.42, -0.3], [0.2, 0.7, -0.6]); sg.talk(0.5 + 0.5 * Math.sin(t * 15)); sg.mood(t > 1.2 ? 'shock' : 'angry');
    const a = t * 3.2, p = [0.15 + Math.cos(a) * 0.35, 0.8 + Math.sin(a * 2) * 0.2, -0.3 + Math.sin(a) * 0.2]; fly(st, t, p, [p[0] - Math.sin(a), p[1], p[2] + Math.cos(a)]); st.rotation.z += t * 4;
    follow(c, t, tt => ({ pos: [0.2, 0.8, 3.0 - 0.2 * tt], look: [0, 0.75, -0.5] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 11a: Instead of silently collecting blood, ============
function s11a({ makeStage }) {
  const { scene } = room(makeStage);
  const H = sleeper(scene, 5); const f = faceAt(H, 'Idle_Loop');
  const S = [0, 1, 2, 3, 4].map(i => MQ(scene, 'soldier', [0, 0, 0], { scale: 0.25, seed: 130 + i, mood: 'angry' }));
  const goal = [0.32, 0.7, 0.1];
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: SLEEP, look: 'away' }], { mood: 'tired', T }); H.M.pose('Idle_Loop', t);
    S.forEach((m, i) => { const k = clamp((t - i * 0.12) / 2.6), p = [0.9 - 0.55 * k + i * 0.06, 0.95 - 0.2 * k, 0.6 - 0.45 * k + i * 0.1]; fly(m, t, p, goal, { amp: 0.5, legs: 0.3 }); m.blink(0); });
    follow(c, t, tt => { const k = clamp(tt / 2.6); return { pos: [1.6 - 0.4 * k, 1.25 - 0.1 * k, 1.7 - 0.4 * k], look: [0.45 - 0.2 * k, 0.8, 0.3 - 0.3 * k] }; }, { rig: 'steadicam' });
    return {};
  } };
}
// ============ 11b: he would fly directly into your ear and announce his arrival. ============
function s11b({ makeStage }) {
  const { scene } = room(makeStage);
  const H = sleeper(scene, 6); const f = faceAt(H, 'Idle_Loop');
  const ear = [f[0] + 0.08, f[1] - 0.01, f[2] - 0.02];
  const st = MQ(scene, 'stupid', [0, 0, 0], { scale: 0.3, seed: 140 });
  const path = t => { const k = easeInOut(clamp(t / 2.6)); return [ear[0] + 0.9 * (1 - k) + 0.05 * Math.sin(t * 7) * (1 - k), ear[1] + 0.6 * (1 - k) + 0.05, ear[2] + 0.7 * (1 - k) + 0.03]; };
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: SLEEP, look: 'away' }], { mood: 'tired', T }); H.M.pose('Idle_Loop', t);
    const p = path(t); fly(st, t, p, ear); st.mood(t > 2.2 ? 'happy' : 'derp');
    follow(c, t, tt => { const q = path(tt); return { pos: add(q, [0.25, 0.12, 0.3]), look: [ear[0], ear[1], ear[2]] }; }, { rig: 'handheld' });
    return {};
  } };
}
// ============ 12: Bzzzzzzzzzz. ============
function s12({ makeStage }) {
  const { scene } = room(makeStage);
  const H = sleeper(scene, 6); const f = faceAt(H, 'Idle_Loop');
  const ear = [f[0] + 0.09, f[1] - 0.01, f[2] - 0.02];
  const st = MQ(scene, 'stupid', [ear[0] + 0.1, ear[1] + 0.04, ear[2] + 0.02], { scale: 0.3, seed: 140, mood: 'happy' });
  const mega = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xf0c020, side: THREE.DoubleSide, roughness: 0.4 })); scene.add(mega);
  const rings = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.004, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false })); scene.add(r); return r; });
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: SLEEP, look: 'away' }, { at: 0.55, do: 'startle', face: 'shock', look: 'away', e: 1.3 }], { mood: 'tired', T }); H.M.pose('Idle_Loop', t);
    fly(st, t, [ear[0] + 0.1, ear[1] + 0.04, ear[2] + 0.02], ear, { amp: 1 }); st.talk(1);
    const sp = st.position, dir = V(...ear).sub(sp).normalize(); mega.position.copy(sp).addScaledVector(dir, 0.04); mega.quaternion.setFromUnitVectors(V(0, -1, 0), dir);
    rings.forEach((r, i) => { const k = ((t * 2.2 + i / 3) % 1); r.position.copy(sp).addScaledVector(dir, 0.06 + k * 0.05); r.quaternion.setFromUnitVectors(V(0, 0, 1), dir); r.scale.setScalar(0.4 + k * 2); r.material.opacity = 1 - k; });
    seg(c, t, [[0, u => ({ pos: [ear[0] + 0.25, ear[1] + 0.12, ear[2] + 0.18], look: add(ear, [0.03, 0.02, 0]), fov: 34 })], [0.55, u => ({ pos: [f[0] + 0.08, f[1] + 0.62, f[2] + 0.3], look: [f[0], f[1], f[2] + 0.07], fov: 36 })]]);
    return { fx: { aber: 0.05 } };
  } };
}
// ============ 13a: You would immediately turn on the lights ============
function s13a({ makeStage }) {
  const { scene, R } = room(makeStage);
  const ON = 0.4, L = lampLight(scene, { at: [-1.1, 0.92, -0.95], power: 2.2, on: t => (t > ON ? 1 : 0) }), L2 = lampLight(scene, { at: [0.3, 2.6, 0.4], power: 2.2, color: 0xfff0d8, on: t => (t > ON + 0.08 ? 1 : 0) });
  const hand = makeHand({ side: 'r', sleeve: 0x3a6a9a, scale: 1 }); hand.pose('point'); scene.add(hand);
  const sw = swarm(14, { kind: 'soldier', scale: 0.25, seed: 150 }); scene.add(sw);
  const c = camN(36);
  return { scene, camera: c, update(t) {
    const k = easeInOut(range(t, 0, ON)); hand.position.set(-0.85 - 0.15 * k, 0.75 + 0.05 * k, -0.6 - 0.25 * k); hand.rotation.set(-1.2, 0.5, 0.6);
    R.shadeM.emissiveIntensity = t > ON ? 1.4 : 0; sw.update(t, [-0.3, 1.0, -0.3], [0.6, 0.2, 0.5]); sw.list.forEach(m => m.mood(t > ON ? 'shock' : 'angry'));
    seg(c, t, [[0, u => ({ pos: [-0.35, 1.05, 0.0], look: [-1.0, 0.82, -0.9], fov: 38 })], [ON + 0.15, u => ({ pos: [0.6, 1.2, 1.3 + 0.05 * u], look: [-0.4, 0.95, -0.4], fov: 40 })]]);
    return { fx: t > ON && t < ON + 0.1 ? { flash: 1 } : {} };
  } };
}
// ============ 13b: and destroy the entire squad. ============
function s13b({ makeStage }) {
  const { scene } = room(makeStage, { on: true });
  const H = give(makePerson(CAST.ken), 7); H.root.position.set(0, 0.55, 0.1); H.root.rotation.y = 0.3; scene.add(H.root);
  const rk = racket(); H.grab('r', rk, 'bar'); const f = faceAt(H, 'Idle_Loop');
  const N = 7, M = [], P = [], Z = [];
  for (let i = 0; i < N; i++) { M.push(MQ(scene, 'soldier', [0, 0, 0], { scale: 0.3, seed: 160 + i, mood: 'scared' })); P.push(puff(scene, 6, 0x444444)); Z.push(zapStar(scene, 0.12)); }
  const at = i => [0.55 * Math.cos(i * 0.9) + 0.1, 1.2 + 0.4 * Math.sin(i * 1.7), 0.55 * Math.sin(i * 0.9) + 0.4], tk = i => 0.25 + i * 0.27;
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: 'angry', look: c }, { at: 0.8, do: 'stand', face: 'shout*.6+determined*.6', look: M[3] }, { at: 1.6, do: 'stand', face: 'mischief', look: c }], { mood: 'angry', T });
    H.M.pose('Sword_Attack', (t % 0.55) * 1.6, { hold: '' });
    rk.zap(Math.sin(t * 40) > 0.3 ? 0.6 : 0.2, t);
    M.forEach((m, i) => { const p = at(i); m.visible = t < tk(i); fly(m, t, add(p, [0.05 * Math.sin(t * 6 + i), 0, 0]), f); P[i].position.set(...p); P[i].set(range(t, tk(i), tk(i) + 0.7), 0.08); Z[i].position.set(...p); Z[i].set(range(t, tk(i), tk(i) + 0.25)); });
    follow(c, t, tt => ({ pos: [0.9 - 0.25 * tt, 1.6, 2.7 - 0.2 * tt], look: [0.05, 1.5, 0.2] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 14a: The following morning, the mosquito president would hold ============
function s14a({ makeStage }) {
  const { scene, P } = capital(makeStage);
  const ban = textPlane('EMERGENCY PRESS CONFERENCE', { w: 1.9, h: 0.17, fg: '#ffffff', bg: '#c8102e', px: 1024, font: '900 60px Arial Black, Arial' }); ban.position.set(0, 0.95, -1.08); scene.add(ban);
  const pd = podium(); pd.position.set(0, 0.25, -0.55); scene.add(pd);
  const press = []; for (let i = 0; i < 7; i++) { const m = MQ(scene, ['anchor', 'plain', 'scientist'][i % 3], [(i - 3) * 0.28, 0.21, 0.55 + (i % 2) * 0.22], { seed: 170 + i, mood: 'shock', ry: PI });
    const cm = new THREE.Group(); cm.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.05), new THREE.MeshStandardMaterial({ color: 0x222222 }))); const fl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.01), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })); fl.position.set(0, 0.04, -0.026); cm.add(fl); cm.position.set(0, 0.02, -0.15); m.add(cm); m.userData.fl = fl; press.push(m); }
  const c = camN(40);
  return { scene, camera: c, update(t) {
    P.wave(t); press.forEach((m, i) => { m.lookAt(0, 0.6, -0.55); stand(m, t + i); m.userData.fl.visible = Math.sin(t * 7 + i * 2.3) > 0.85; });
    follow(c, t, tt => ({ pos: [0.6 - 0.2 * tt, 0.55 + 0.05 * tt, 1.9 - 0.15 * tt], look: [0, 0.7, -0.8] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 14b: an emergency press conference. (he flies in to the podium, flashes) ============
function s14b({ makeStage }) {
  const { scene, P } = capital(makeStage);
  const pd = podium(); pd.position.set(0, 0.25, -0.55); scene.add(pd);
  const pr = MQ(scene, 'president', [0, 0, 0], { seed: 180, mood: 'sad' });
  const flash = new THREE.PointLight(0xffffff, 0, 3, 2); flash.position.set(0.2, 0.8, 0.4); scene.add(flash);
  const c = camN(38);
  return { scene, camera: c, update(t) {
    P.wave(t); const k = easeInOut(range(t, 0, 1.2)), p = [0.6 * (1 - k), 0.98 + 0.2 * (1 - k), -0.62]; fly(pr, t, p, [0, 0.88, 3], { legs: 1 - k * 0.6 });
    flash.intensity = Math.sin(t * 9) > 0.8 || Math.sin(t * 13 + 1) > 0.9 ? 6 : 0;
    follow(c, t, tt => ({ pos: [0.25, 0.97, 0.9 - 0.08 * tt], look: [0, 0.9, -0.6] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 15a: "We have lost 47 brave soldiers, ============
function s15a({ makeStage }) {
  const { scene, P } = capital(makeStage);
  const pd = podium(); pd.position.set(0, 0.25, -0.55); scene.add(pd);
  const pr = MQ(scene, 'president', [0, 0.88, -0.62], { seed: 180, mood: 'sad' });
  const big = textPlane('47', { w: 0.7, h: 0.5, fg: '#c8102e', bg: '#f4efe2', px: 512, font: '900 300px Arial Black, Arial' }); big.position.set(-0.55, 1.0, -1.0); scene.add(big);
  const lost = textPlane('SOLDIERS LOST', { w: 0.7, h: 0.1, fg: '#222', bg: '#f4efe2', px: 1024 }); lost.position.set(-0.55, 0.7, -0.995); scene.add(lost);
  const tears = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.05 })); scene.add(m); return m; });
  const c = camN(36);
  return { scene, camera: c, update(t) {
    P.wave(t); pr.update(t, { legs: 0.4, amp: 0.4, bob: 0.3 }); pr.lookAt(0.1, 0.88, 3); pr.talk(t < 2.3 ? 0.45 + 0.45 * Math.sin(t * 15) : 0); pr.mood(t > 1.4 ? 'sad' : 'scared');
    const hp = pr.head.getWorldPosition(W3()); tears.forEach((m, i) => { const k = (t * 1.1 + i * 0.5) % 1; m.position.set(hp.x + (i ? 0.035 : -0.035), hp.y + 0.005 - k * 0.12, hp.z + 0.05); });
    seg(c, t, [[0, u => ({ pos: [0.15, 0.93, 0.0 - 0.06 * u], look: [-0.05, 0.92, -0.62], fov: 36 })], [1.25, u => ({ pos: [-0.25, 0.95, 0.4], look: [-0.45, 0.9, -0.95], fov: 40 })]]);
    return {};
  } };
}
// ============ 15b: and the human didn't even wake up properly." ============
function s15b({ makeStage }) {
  const { scene } = room(makeStage, { on: true });
  const H = sleeper(scene, 8); const f = faceAt(H, 'Idle_Loop');
  const dead = [0, 1, 2, 3, 4].map(i => { const m = MQ(scene, 'soldier', [-0.35 + i * 0.17, 0.72, 0.1 + (i % 2) * 0.25], { scale: 0.25, seed: 190 + i }); m.rotation.set(PI, i, 0); m.update(0, { amp: 0, legs: 1, bob: 0 }); m.blink(1); return m; });
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: 'sleepy*1.1+shock*.5', look: 'away' }, { at: 0.7, do: 'stand', face: 'sleepy', look: 'away', armR: { to: { on: 'crown', off: [0, 0.03, 0] } } }, { at: 1.6, do: 'stand', face: SLEEP, look: 'away' }], { mood: 'tired', T });
    H.M.pose('Idle_Loop', t);
    follow(c, t, tt => ({ pos: [f[0] + 0.55, f[1] + 0.45, f[2] + 0.95 - 0.1 * tt], look: [f[0], f[1] - 0.05, f[2] + 0.15] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 16a: And after years of military research, ============
function s16a({ makeStage }) {
  const scene = studio(makeStage, 'teal');
  const B = labBench(); B.position.set(0, 0, -0.4); scene.add(B);
  const cal = ['YEAR 1', 'YEAR 3', 'YEAR 6', 'YEAR 9'].map(s => { const k = calendar(s); k.position.set(-0.45, 1.25, -0.9); scene.add(k); return k; });
  const S = [0, 1].map(i => MQ(scene, 'scientist', [-0.15 + i * 0.4, 0.72, -0.1], { seed: 200 + i, mood: 'sad' }));
  const c = camN(38);
  return { scene, camera: c, update(t) {
    const i = Math.min(3, Math.floor(t / 0.42)); cal.forEach((k, j) => k.visible = j === i);
    S.forEach((m, j) => { fly(m, t + j, m.position.toArray(), [0, 0.5, -0.3], { amp: 0.7 }); m.mood(t > 1 ? 'sad' : 'proud'); });
    follow(c, t, tt => ({ pos: [0.4, 1.05, 2.4 - 0.12 * tt], look: [-0.15, 0.9, -0.6] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 16b: billions in government spending, ============
function s16b({ makeStage }) {
  const scene = studio(makeStage, 'yellow');
  for (let i = 0; i < 26; i++) { const ms = moneyStack(4 + (i % 5) * 2, i); ms.scale.setScalar(2); const a = i * 2.4, r = 0.15 + (i % 7) * 0.1; ms.position.set(Math.cos(a) * r, 0, Math.sin(a) * r - 0.2); ms.rotation.y = a; scene.add(ms); }
  const cnt = ['$10 BILLION', '$90 BILLION', '$700 BILLION'].map(s => { const p = textPlane(s, { w: 1.3, h: 0.2, fg: '#1f6a3c', px: 1024 }); p.position.set(0, 1.1, -0.8); scene.add(p); return p; });
  const pr = MQ(scene, 'president', [0.3, 0.95, 0.2], { seed: 210, mood: 'worried' });
  const c = camN(40);
  return { scene, camera: c, update(t) {
    const i = t < 0.6 ? 0 : t < 1.2 ? 1 : 2; cnt.forEach((p, j) => p.visible = j === i); fly(pr, t, [0.3, 0.95, 0.2], [0, 0.4, -0.2]); pr.mood(t > 0.9 ? 'shock' : 'sad');
    follow(c, t, tt => ({ pos: [1.3, 0.35 + 0.45 * tt, 2.0], look: [0, 0.35 + 0.35 * tt, -0.2] }), { rig: 'heavy' });
    return {};
  } };
}
// ============ 16c: and countless failed missions... ============
function s16c({ makeStage }) {
  const scene = studio(makeStage, 'pink');
  const board = textPlane('MISSIONS', { w: 1.4, h: 1.0, fg: '#222', bg: '#f4efe2', px: 1024, lines: ['MISSIONS', 'NIGHT 1 ............ FAILED', 'NIGHT 2 ............ FAILED', 'NIGHT 3 ............ FAILED', 'NIGHT 4 ............ FAILED'], font: '900 80px Arial Black, Arial' }); board.position.set(0, 0.9, -0.8); scene.add(board);
  const X = [0, 1, 2, 3].map(i => { const x = textPlane('X', { w: 0.15, h: 0.15, fg: '#e01a1a', px: 256 }); x.position.set(0.55, 1.02 - i * 0.2 + 0.18, -0.79); scene.add(x); return x; });
  for (let i = 0; i < 14; i++) { const h = helmetProp(); h.scale.setScalar(1.3); h.position.set(Math.sin(i * 2.1) * 0.45, 0.03 + (i % 3) * 0.06, Math.cos(i * 1.3) * 0.25 + 0.1); h.rotation.set(i, i * 2, i * 0.5); h.scale.y = 1.3 * (0.5 + (i % 2) * 0.4); scene.add(h); }
  const sold = MQ(scene, 'soldier', [-0.45, 0.21, 0.35], { seed: 220, mood: 'sad' });
  const c = camN(38);
  return { scene, camera: c, update(t) {
    X.forEach((x, i) => x.scale.setScalar(0.001 + easeOut(range(t, 0.2 + i * 0.3, 0.35 + i * 0.3)))); stand(sold, t); sold.lookAt(0, 0.21, 3); sold.rotation.x = 0.2;
    follow(c, t, tt => ({ pos: [0.15, 0.65 + 0.1 * tt, 1.6 - 0.15 * tt], look: [0, 0.65, -0.5] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 17: Their greatest enemy would still be a five-dollar mosquito net. (loop: ends on the hook's close-up) ============
function s17({ makeStage }) {
  const { scene } = room(makeStage);
  const H = sleeper(scene, 1); const f = faceAt(H, 'Idle_Loop');
  const N = net({ w: 1.45, d: 2.25, h: 1.45 }); N.position.set(0, 0.35, 0); scene.add(N);
  const ml = new THREE.PointLight(0xb8ccff, 2.5, 4, 2); ml.position.set(0.9, 1.9, 1.8); scene.add(ml);
  const S = [0, 1, 2, 3, 4, 5].map(i => MQ(scene, i === 5 ? 'stupid' : 'soldier', [0, 0, 0], { scale: 0.3, seed: 230 + i, mood: 'angry' }));
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: SLEEP, look: 'away' }, { at: 2.0, do: 'stand', face: 'sleepy*1.4+smirk*.5', look: 'away' }], { mood: 'calm', T }); H.M.pose('Idle_Loop', t);
    S.forEach((m, i) => { const bump = Math.abs(Math.sin(t * 3 + i)) * 0.05; const p = [-0.5 + i * 0.22, 0.95 + (i % 3) * 0.2, 1.17 + bump]; fly(m, t, p, [p[0], p[1] - 0.1, 0]); m.mood(i === 5 ? 'derp' : t > 1.5 ? 'sad' : 'angry'); });
    const tg = N.userData.tag; tg.rotation.z = Math.sin(t * 2) * 0.15;
    seg(c, t, [[0, u => ({ pos: [0.75, 1.15, 2.35 - 0.12 * u], look: [0.2, 0.9, 0.9], fov: 40 })], [1.6, u => ({ pos: [0.8, 1.32, 1.95 - 0.06 * u], look: [0.58, 1.24, 1.12], fov: 36 })],
      [2.6, u => ({ pos: [f[0] + 0.08, f[1] + 0.72 - 0.07 * u, f[2] + 0.32], look: [f[0], f[1], f[2] + 0.07], fov: 38 })]]);
    return {};
  } };
}

export const SHOTS = [
  { start: 0.00, end: 4.44, build: lit(s1, 'nightRoom'), hook: true },
  { start: 4.44, end: 6.20, build: lit(s2a, 'night'), in: 'whip' },
  { start: 6.20, end: 7.88, build: lit(s2b, 'night') },
  { start: 7.88, end: 9.80, build: lit(s3, 'night') },
  { start: 9.80, end: 11.50, build: lit(s4a, 'sunny'), in: 'whip', qaIgnore: ['text'] },
  { start: 11.50, end: 13.80, build: lit(s4b, 'nightRoom'), qaIgnore: ['text'] },
  { start: 13.80, end: 15.70, build: lit(s5a, 'nightRoom') },
  { start: 15.70, end: 18.12, build: lit(s5b, 'purple') },
  { start: 18.12, end: 20.00, build: lit(s6a, 'mint') },
  { start: 20.00, end: 22.28, build: lit(s6b, 'orange'), qaIgnore: ['text'] },
  { start: 22.28, end: 24.90, build: lit(s7a, 'purple'), in: 'glitch', qaIgnore: ['text'] },
  { start: 24.90, end: 27.48, build: lit(s7b, 'warmRoom') },
  { start: 27.48, end: 30.00, build: lit(s8a, 'white'), in: 'whip', qaIgnore: ['text'] },
  { start: 30.00, end: 33.16, build: lit(s8b, 'white'), ramp: [[1.1, 0.8, 0.35]], impacts: [[31.75, 1]], qaIgnore: ['no'] },
  { start: 33.16, end: 35.20, build: lit(s9a, 'sunny'), qaIgnore: ['text'] },
  { start: 35.20, end: 37.56, build: lit(s9b, 'sunny'), qaIgnore: ['text'] },
  { start: 37.56, end: 39.90, build: lit(s10a, 'sunny') },
  { start: 39.90, end: 42.20, build: lit(s10b, 'sunny'), qaIgnore: ['text'] },
  { start: 42.20, end: 44.60, build: lit(s11a, 'nightRoom') },
  { start: 44.60, end: 47.60, build: lit(s11b, 'nightRoom'), qaIgnore: ['person1'] },
  { start: 47.60, end: 48.76, build: lit(s12, 'nightRoom'), shake: 1.5, qaIgnore: ['person1'] },
  { start: 48.76, end: 49.90, build: lit(s13a, 'nightRoom'), qaIgnore: ['frame', 'hand1'] },
  { start: 49.90, end: 52.12, build: lit(s13b, 'warmRoom'), ramp: [[0.7, 0.8, 0.45]] },
  { start: 52.12, end: 54.00, build: lit(s14a, 'sunny'), in: 'whip', qaIgnore: ['text'] },
  { start: 54.00, end: 56.04, build: lit(s14b, 'sunny'), qaIgnore: ['text'] },
  { start: 56.04, end: 58.60, build: lit(s15a, 'sunny'), qaIgnore: ['text'] },
  { start: 58.60, end: 60.84, build: lit(s15b, 'warmRoom') },
  { start: 60.84, end: 62.60, build: lit(s16a, 'teal') },
  { start: 62.60, end: 64.40, build: lit(s16b, 'yellow'), qaIgnore: ['text'] },
  { start: 64.40, end: 66.20, build: lit(s16c, 'pink'), qaIgnore: ['text'] },
  { start: 66.20, end: DURATION + 1, build: lit(s17, 'nightRoom'), loop: true, qaIgnore: ['person1'] },
];
