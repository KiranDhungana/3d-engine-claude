import * as THREE from 'three';
import { V, cam, place, shake, kf, range, easeOut, easeInOut, clamp, moves, move, frameOn, HOOK_ANGLES } from './anim.js';
import { LOOKS, lit, stage, studioFloor, hill } from './lib.js';
import { makeStick, POSES, walkPose } from './stick.js';
import { loadPeople, makePerson } from './person.js';
import { actor, ACTS } from './perform.js';
import { follow } from './operator.js';      // a camera that lags and settles like an operator: follow(c, t, tt => ({ pos, look }), { rig: 'handheld' })
import { loadWorld, useSky } from './world.js';      // real sky light and scanned surfaces (API.md "Real light and surfaces")
import { loadMotions, mocap } from './mocap.js';   // real recorded body motion: m = mocap(p, MO), then m.pose('Walk_Loop', t) after p.play (API.md "Motion capture")
import { take, TOOLS } from './grips.js';      // things held in a hand: take(s, 'r', 'mug'), then armR: { tip: V(...) } in a beat
import { depthSun, shaft } from './soft.js';
import { lampLight, windowLight, haze } from './light.js';      // film light on faces is automatic; looks: warmRoom coldRoom tense nightRoom candle office hospital sunny overcast snowDay storm2 sunset moon
import { makeHand } from './hands.js';
import { accessorize } from './accessories.js';
import { dressRoom, dressDesk, dressOutdoor, extras, dust, embers, smoke, birds } from './dressing.js';
import { WORDS } from './words.js';
import { ant, nest, specks, crumb, seedFood, riceGrain, ruler, sign, pipette, drop, puddle, textPlane } from './ant.js';

// the realistic cast (only the people this video uses): organizer anna maya ken joe walt kid
const CAST = await loadPeople('doc');
const W = await loadWorld({ skies: ['lebombo', 'kloofendal_48d_partly_cloudy_puresky'], surfaces: ['laminate_floor_02', 'painted_plaster_wall', 'plastered_wall_02'] });
const MO = await loadMotions();         // 45 mocap clips; every person's body moves with these
// In 2015, scientists fed ants red and blue dye, just to find out where they poop.
export const CAPTIONS = [
  [0.00, 'In 2015'],
  [1.04, 'scientists fed ants'],
  [2.32, 'red and blue'],
  [3.12, 'dye'],
  [3.68, 'just to find'],
  [4.16, 'out where they'],
  [4.72, 'poop'],
  [5.60, 'Well'],
  [6.00, 'they actually do'],
  [6.96, 'But what\'s even'],
  [7.92, 'crazier is that'],
  [8.88, 'some ants have'],
  [9.60, 'their own toilets'],
  [10.96, 'In 2015'],
  [12.08, 'scientists conducted'],
  [13.12, 'an unusual experiment'],
  [14.72, 'to discover where'],
  [15.68, 'ants poop'],
  [16.96, 'They fed different'],
  [17.68, 'ant colonies food'],
  [18.96, 'containing red and blue'],
  [19.92, 'dyes'],
  [20.72, 'After several weeks'],
  [21.60, 'they discovered something'],
  [22.40, 'surprising'],
  [23.20, 'Colored poop started'],
  [24.56, 'accumulating in specific'],
  [25.92, 'corners of the ants\''],
  [27.20, 'nests'],
  [28.08, 'Instead of pooping'],
  [28.96, 'wherever they wanted'],
  [29.84, 'the ants were'],
  [30.48, 'using designated bathroom'],
  [32.00, 'areas'],
  [32.72, 'They even kept'],
  [33.20, 'their poop separate'],
  [34.08, 'from garbage'],
  [34.72, 'leftover food'],
  [35.76, 'and dead ants'],
  [37.20, 'But here\'s where'],
  [37.76, 'it gets weird'],
  [38.72, 'While the ants'],
  [39.44, 'carried other garbage'],
  [40.40, 'outside their homes'],
  [41.60, 'they kept their'],
  [42.08, 'poop inside'],
  [43.52, 'Scientists still aren\'t'],
  [44.72, 'entirely sure why'],
  [46.00, 'Some researchers speculate'],
  [47.28, 'that the waste'],
  [47.84, 'might contain useful'],
  [48.80, 'nutrients or serve'],
  [50.24, 'another purpose within'],
  [51.28, 'the colony'],
  [52.40, 'So underneath your'],
  [53.20, 'garden'],
  [53.68, 'there could be'],
  [54.16, 'thousands of ants'],
  [55.28, 'living in an underground'],
  [56.56, 'civilization with their'],
  [57.92, 'own dedicated bathrooms'],
  [59.68, 'Which means an insect'],
  [60.80, 'smaller than a grain'],
  [61.68, 'of rice might'],
  [62.48, 'have better toilet'],
  [63.36, 'etiquette than some'],
  [64.24, 'humans', 65.38],
];
export const DURATION = 65.58;
export const FADES = [];

// ---------- helpers ----------
const W3 = () => new THREE.Vector3(), PI = Math.PI;
const add = (a, b) => a.map((x, i) => x + b[i]);
const camN = (f = 36) => { const c = cam(f); c.near = 0.004; c.updateProjectionMatrix(); return c; };
// a segmented camera: SEG = [[t0, (u, t) => ({ pos, look, fov })], ...]; each segment reads as a cut
function seg(c, t, SEG) { let i = SEG.length - 1; while (i > 0 && t < SEG[i][0]) i--; const f = SEG[i][1](t - SEG[i][0], t); if (f.fov && c.fov !== f.fov) { c.fov = f.fov; c.updateProjectionMatrix(); } place(c, f.pos, f.look); }
const give = (p, seed, o = {}) => { p.A = actor(p, { seed, ...o }); p.root.updateMatrixWorld(true); p.play = (t, b, op) => p.A.play(t, b, op); p.M = mocap(p, MO); return p; };
const faceAt = (p, clip, t = 0) => { p.play(0, [{ at: 0, do: 'stand', face: 'neutral' }], {}); p.M.pose(clip, t); p.root.updateMatrixWorld(true); return p.face.getWorldPosition(W3()).toArray(); };
const HD = a => { a.updateMatrixWorld(true); return a.face.getWorldPosition(W3()).toArray(); };
// an ant in the scene; bg ants are not measured by the frame check
function A(scene, kind, pos, o = {}) { const a = ant({ kind, scale: o.scale || 1, seed: o.seed || 1 }); a.position.set(...pos); a.rotation.order = 'YXZ'; a.rotation.y = o.yaw || 0;
  if (o.mood) a.mood(o.mood); if (o.dye) a.dye(...o.dye); if (o.bg) a.userData.tag = undefined; scene.add(a); return a; }
// walk an ant along a path p(u) at speed (m/s) from t0; rev walks it back; at rest it turns to `face` (yaw)
function walkOn(a, p, t, { speed = 0.4, t0 = 0, rev = false, steps = 3.2, face = 0, scale = 1, off = [0, 0, 0] } = {}) {
  let u = clamp((t - t0) * speed / (p.len * scale), 0, 1); if (rev) u = 1 - u;
  const q = p(u), q2 = p(clamp(u + (rev ? -0.01 : 0.01), 0, 1)); a.position.set(q[0] * scale + off[0], q[1] * scale + off[1], q[2] * scale + off[2]);
  const dx = q2[0] - q[0], dy = q2[1] - q[1], moving = t > t0 && Math.hypot(dx, dy) > 1e-5;
  if (moving) { a.rotation.y = dx >= 0 ? PI / 2 : -PI / 2; a.rotation.x = Math.atan2(-dy, Math.abs(dx)); } else { a.rotation.y = face; a.rotation.x = 0; }
  a.update(t, { walk: moving ? steps : 0 }); return moving;
}
// ant-scale dish of white plaster (the hook's place): floor at y=0, a clear wall, the 2015 label
function arena(makeStage, { r = 3.2, label = true } = {}) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 0.2, 0], size: 4 });
  const fl = new THREE.Mesh(new THREE.CircleGeometry(r + 0.2, 64), W.surface('plastered_wall_02', { w: 2 * r, h: 2 * r, size: 1.6, tint: 0xf3efe6 })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; scene.add(fl);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.0, 72, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8f4ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); wall.position.y = 0.5; scene.add(wall);
  if (label) { const lab = textPlane('2015', { w: 0.9, h: 0.32, fg: '#d8281e', bg: '#fffaf0', px: 512 }); lab.position.set(-0.45, 0.4, -r + 0.03); scene.add(lab);
    const lab2 = textPlane('EXPERIMENT', { w: 0.9, h: 0.11, fg: '#3a3a3a', bg: '#fffaf0', px: 512 }); lab2.position.set(-0.45, 0.18, -r + 0.03); scene.add(lab2); }
  return { scene, r };
}
// the nest cutaway with tidy toilet corners: red in toiletA, blue in toiletB (grow 0..1)
function nestScene(makeStage, { red = 1, blue = 0, seed = 1, haze: hz = true } = {}) {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, -1.6, 0], size: 7 });
  const N = nest({ seed }); N.traverse(m => { if (m.isMesh) m.castShadow = false; }); scene.add(N);
  // plain fills (no bulbs or beams in the soil)
  [[0.2, 1.2, 2.6, 4.0, 9], [-2.0, -1.8, 1.2, 3.0, 5], [1.8, -2.3, 1.2, 2.6, 5], [-0.6, -2.8, 1.2, 2.2, 5], [0.0, -0.9, 1.3, 2.0, 5]].forEach(([x, y, z, i, d]) => { const L = new THREE.PointLight(0xffc890, i, d, 1.4); L.position.set(x, y, z); scene.add(L); });
  const C = N.C;
  const pr = specks({ color: 0xe0302a, n: 46, seed: 3, w: 0.36, h: 0.12 }); pr.position.set(C.toiletA.x - C.toiletA.rx * 0.5, C.toiletA.floor, 0); pr.grow(red); scene.add(pr);
  const pb = specks({ color: 0x2f6fe8, n: 46, seed: 4, w: 0.34, h: 0.12 }); pb.position.set(C.toiletB.x + C.toiletB.rx * 0.5, C.toiletB.floor, 0); pb.grow(blue); scene.add(pb);
  if (hz) haze(scene, { color: 0x3a2818, near: 6, far: 22 });
  return { scene, N, C, pr, pb };
}
// a little crowd of worker ants pacing the chamber floors
function chamberLife(scene, C, names, n = 2, seed = 20) {
  const L = []; let s = seed; for (const k of names) for (let i = 0; i < n; i++) { const c = C[k]; const a = A(scene, 'worker', [c.x, c.floor, 0], { seed: s++, bg: true }); L.push({ a, c, ph: s * 1.7, w: c.rx * 0.55 }); }
  return t => { for (const q of L) { const x = Math.sin(t * 0.5 + q.ph) * q.w, v = Math.cos(t * 0.5 + q.ph); q.a.position.set(q.c.x + x, q.c.floor, Math.sin(q.ph) * 0.12); q.a.rotation.y = v > 0 ? PI / 2 : -PI / 2; q.a.update(t, { walk: 2.5 }); } };
}
// the lab (human scale): bench, two clear nest boxes, dye vials, a 2015 wall calendar
function nestBox(color, label, seed) {
  const g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 512; c.height = 352; const x = c.getContext('2d'); x.fillStyle = '#efebe3'; x.fillRect(0, 0, 512, 352);
  x.fillStyle = '#b9b2a6'; [[120, 110, 70, 45], [330, 90, 80, 50], [240, 230, 95, 55], [80, 270, 55, 35], [430, 270, 55, 38]].forEach(([a, b, rx, ry]) => { x.beginPath(); x.ellipse(a, b, rx, ry, 0, 0, 7); x.fill(); });
  x.strokeStyle = '#b9b2a6'; x.lineWidth = 26; x.lineCap = 'round'; x.beginPath(); x.moveTo(120, 110); x.lineTo(330, 90); x.lineTo(240, 230); x.lineTo(80, 270); x.moveTo(240, 230); x.lineTo(430, 270); x.stroke();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const pl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.22), [std(0xeeeae2), std(0xeeeae2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), std(0xeeeae2), std(0xeeeae2), std(0xeeeae2)]); pl.position.y = 0.02; pl.receiveShadow = true; pl.castShadow = true; g.add(pl);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.335, 0.075, 0.235), new THREE.MeshStandardMaterial({ color: 0xeaf6ff, roughness: 0.04, transparent: true, opacity: 0.16, depthWrite: false })); lid.position.y = 0.0375; g.add(lid);
  const tag = textPlane(label, { w: 0.16, h: 0.035, fg: '#ffffff', bg: color === 0xe0302a ? '#c8281e' : '#2a5fd0', px: 256 }); tag.position.set(0, 0.022, 0.118); g.add(tag);
  const pile = specks({ color, n: 30, seed, w: 0.05, h: 0.012 }); pile.scale.setScalar(0.35); pile.position.set(0.13, 0.04, -0.085); pile.grow(0); g.add(pile);
  const ants = []; for (let i = 0; i < 7; i++) { const a = ant({ kind: 'worker', scale: 0.03, seed: seed + i }); a.userData.tag = undefined; a.position.y = 0.04; g.add(a); ants.push(a); }
  g.update = t => ants.forEach((a, i) => { const ph = i * 0.9, w = 0.6 + (i % 3) * 0.25; const u = t * w * 0.5 + ph; a.position.x = Math.cos(u) * (0.06 + (i % 2) * 0.04) - 0.02; a.position.z = Math.sin(u) * 0.05; a.rotation.y = -u; a.update(t, { walk: 4 }); });
  g.pile = pile; return g;
}
function calendarProp() {
  const g = new THREE.Group(); g.add(box3(0.46, 0.56, 0.02, 0xffffff, [0, 0, 0]));
  g.add(box3(0.46, 0.13, 0.025, 0xc8102e, [0, 0.215, 0.005]));
  const yr = textPlane('2015', { w: 0.36, h: 0.1, fg: '#ffffff', px: 512 }); yr.position.set(0, 0.215, 0.019); g.add(yr);
  const pages = ['WEEK 1', 'WEEK 2', 'WEEK 3', 'WEEK 4', 'WEEK 5'].map((s, i) => { const p = textPlane(s, { w: 0.42, h: 0.36, fg: '#1a1a1a', bg: '#fbfaf6', px: 512, font: '900 96px Arial Black, Arial' }); p.position.set(0, -0.07, 0.013 + i * 0.0005); p.visible = i === 0; g.add(p); return p; });
  const flip = new THREE.Group(); flip.position.set(0, 0.11, 0.02); g.add(flip);
  const fp = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.36), new THREE.MeshStandardMaterial({ color: 0xfbfaf6, side: THREE.DoubleSide })); fp.position.y = -0.18; flip.add(fp);
  g.show = k => { const n = pages.length - 1, x = clamp(k, 0, 1) * n, i = Math.floor(x), f = x - i; pages.forEach((p, j) => p.visible = j === Math.min(n, i + (f > 0.5 ? 1 : 0))); flip.rotation.x = -f * PI; flip.visible = f > 0.02 && f < 0.98; };
  g.castShadow = true; return g;
}
const std = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
function box3(w, h, d, color, p, r = 0.6) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(color, r)); m.position.set(...p); m.castShadow = m.receiveShadow = true; return m; }
function lab(makeStage) {
  const scene = stage(makeStage, 6);
  useSky(scene, W.sky.lebombo, { sunAt: -1.0, strength: 0.7 });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), W.surface('laminate_floor_02', { w: 10, h: 10, size: 1.2 })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; scene.add(fl);
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), W.surface('painted_plaster_wall', { w: 10, h: 4, size: 1.2, tint: 0xdfe8ea })); wl.position.set(0, 2, -1.6); wl.receiveShadow = true; scene.add(wl);
  scene.add(box3(2.0, 0.05, 0.75, 0x2a2e34, [0, 0.9, 0.12], 0.3), box3(1.9, 0.86, 0.7, 0xe8ecef, [0, 0.43, 0.12], 0.5));
  const bA = nestBox(0xe0302a, 'COLONY 1', 11), bB = nestBox(0x2f6fe8, 'COLONY 2', 31); bA.position.set(-0.27, 0.925, 0.02); bB.position.set(0.27, 0.925, 0.02); scene.add(bA, bB);
  [[0xe0302a, 0.72], [0x2f6fe8, 0.8]].forEach(([c, x]) => { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.11, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.05 })); v.position.set(x, 0.98, 0.1); scene.add(v);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.07, 16), std(c, 0.2, { emissive: c, emissiveIntensity: 0.4 })); l.position.set(x, 0.96, 0.1); scene.add(l); });
  scene.add(box3(0.3, 0.02, 0.22, 0xffffff, [-0.75, 0.935, 0.2], 0.4));   // notebook
  const cal = calendarProp(); cal.position.set(-0.7, 1.72, -1.58); scene.add(cal);
  scene.add(box3(0.9, 0.03, 0.25, 0xd8d8d0, [0.7, 1.55, -1.47]));
  [0x9ad0c0, 0xd0c08a, 0xc0a0d0, 0xa0c0e0].forEach((c, i) => { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.18, 16), std(c, 0.15, { transparent: true, opacity: 0.8 })); j.position.set(0.4 + i * 0.2, 1.66, -1.47); j.castShadow = true; scene.add(j); });
  lampLight(scene, { at: [0.1, 2.4, 0.5], color: 0xfff2dc, power: 0.9 });
  return { scene, bA, bB, cal };
}
function scientist(scene, seed = 3, pos = [0, 0, -0.52]) { const H = give(makePerson(CAST.doc), seed); H.root.position.set(...pos); scene.add(H.root); return H; }
function tintSyringe(s, color) { s.traverse(m => { if (m.isMesh && m.material && m.material.color && m.material.color.getHex() === 0xcfe6ea) { m.material = m.material.clone(); m.material.color.set(color); m.material.opacity = 0.95; m.material.emissive = new THREE.Color(color).multiplyScalar(0.3); } }); }
// the garden (human scale): lawn, fence, flowers, a house wall, real open sky
function garden(makeStage) {
  const scene = stage(makeStage, 10); depthSun(scene, { at: [0, 0, -1], size: 6 });
  useSky(scene, W.sky.kloofendal_48d_partly_cloudy_puresky, { sunAt: -1.2, strength: 0.9, show: true, blur: 0.02 });
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#4f8a32'; x.fillRect(0, 0, 512, 512); const r = (s => () => ((s = (s * 16807) % 2147483647) / 2147483647))(7);
  for (let i = 0; i < 14000; i++) { x.fillStyle = `hsl(${88 + r() * 25},${40 + r() * 25}%,${22 + r() * 25}%)`; x.fillRect(r() * 512, r() * 512, 2, 5 + r() * 5); }
  const gt = new THREE.CanvasTexture(c); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(30, 15); gt.colorSpace = THREE.SRGBColorSpace;
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshStandardMaterial({ map: gt, roughness: 0.95 })); lawn.rotation.x = -PI / 2; lawn.position.z = -10; lawn.receiveShadow = true; scene.add(lawn);
  const gm = [std(0x4a8a2e, 0.9), std(0x6aa63a, 0.9), std(0x3c7428, 0.9)];
  const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.006, 0.07, 3), gm[0], 2600); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  for (let i = 0; i < 2600; i++) { const rr = 0.09 + Math.pow(r(), 1.6) * 3.2, a = r() * PI * 2; E.set((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5); Q.setFromEuler(E); M.compose(new THREE.Vector3(Math.cos(a) * rr, 0.03, -Math.abs(Math.sin(a)) * rr - 0.02), Q, new THREE.Vector3(1, 0.6 + r(), 1)); tufts.setMatrixAt(i, M); }
  tufts.castShadow = true; scene.add(tufts);
  for (let i = 0; i < 26; i++) { const p = box3(0.09, 1.1, 0.03, 0xe8e2d4, [-6 + i * 0.48, 0.55, -6], 0.7); scene.add(p); } scene.add(box3(12.5, 0.06, 0.03, 0xe8e2d4, [0, 0.85, -5.97]), box3(12.5, 0.06, 0.03, 0xe8e2d4, [0, 0.35, -5.97]));
  [[0xe84a5f, -2.2], [0xffd04a, -1.6], [0xf08ad0, 1.8], [0xffffff, 2.4], [0xe84a5f, 3.0]].forEach(([col, xx], i) => { for (let k = 0; k < 5; k++) { const st = box3(0.012, 0.35, 0.012, 0x3c7428, [xx + k * 0.12, 0.175, -4.6 - (k % 2) * 0.2]); const fl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), std(col, 0.6)); fl.position.set(xx + k * 0.12, 0.37, -4.6 - (k % 2) * 0.2); scene.add(st, fl); } });
  scene.add(box3(6, 3.2, 0.3, 0xd9c6a8, [-5.5, 1.6, -8]), box3(1.0, 1.2, 0.05, 0x7aa8c8, [-5.0, 1.8, -7.84], 0.1));
  return { scene };
}
// a soil block cut open under the lawn, showing the colony (nest scaled down)
const RED = 0xe0302a, BLUE = 0x2f6fe8;

// ============ 1: HOOK. In 2015, scientists fed ants red and blue dye, just to find out where they poop. ============
function s1({ makeStage }) {
  const { scene } = arena(makeStage);
  const H = A(scene, 'hero', [0, 0, -0.35], { seed: 1, mood: 'happy' });
  const w2 = A(scene, 'worker', [0.75, 0, -0.55], { seed: 5, yaw: -0.5 }), w3 = A(scene, 'worker', [-0.8, 0, -0.9], { seed: 6, yaw: 0.6, bg: true });
  const pip = pipette(RED); scene.add(pip); const pipB = pipette(BLUE); scene.add(pipB);
  const dR = drop(RED), dB = drop(BLUE); scene.add(dR, dB); const pR = puddle(RED, 0.2), pB = puddle(BLUE, 0.2); pR.position.set(0, 0.002, -0.05); pB.position.set(0.72, 0.002, -0.3); scene.add(pR, pB);
  const c = camN(36);
  return { scene, camera: c, update(t) {
    const fall = (t0, y0) => Math.max(0.03, y0 - 4.9 * Math.max(0, t - t0) ** 2);
    // the hero walks in, a red drop splashes down in front of it; it drinks and its belly glows red
    const hz = t < 0.45 ? -0.35 + t * 0.32 : -0.206 + easeOut(range(t, 0.9, 1.4)) * 0.03;
    H.position.set(0, 0, hz); H.rotation.x = t > 1.1 && t < 3.3 ? 0.28 * Math.sin(range(t, 1.1, 3.3) * PI) : 0;
    H.rotation.y = t < 3.6 ? 0 : t < 4.5 ? Math.sin((t - 3.6) * 7) * 0.5 : 0;
    H.mood(t < 0.42 ? 'happy' : t < 1.0 ? 'shock' : t < 3.4 ? 'happy' : t < 4.5 ? 'derp' : 'scared');
    H.look(t > 4.5 ? 0 : 0, t > 4.5 ? -0.6 : 0); H.dye(RED, easeInOut(range(t, 1.2, 2.4)));
    H.update(t, { walk: t < 0.45 ? 3.2 : 0, jawOpen: t > 1.1 && t < 3.3 ? 0.6 : 0 });
    dR.position.set(0, fall(0.08, 0.75), -0.05); dR.visible = t < 0.43; pR.scale.set(easeOut(range(t, 0.4, 0.7)) + 0.001, 0.22, easeOut(range(t, 0.4, 0.7)) + 0.001);
    pip.position.set(0, 0.78 + easeInOut(range(t, 0.6, 1.4)) * 2, -0.05);
    pipB.position.set(0.72, 2.8 - easeInOut(range(t, 1.2, 1.9)) * 2.05 + easeInOut(range(t, 2.6, 3.4)) * 2.2, -0.3);
    dB.position.set(0.72, fall(1.95, 0.72), -0.3); dB.visible = t > 1.9 && t < 2.32; pB.scale.set(easeOut(range(t, 2.3, 2.6)) + 0.001, 0.22, easeOut(range(t, 2.3, 2.6)) + 0.001);
    const wz = -0.55 + easeOut(range(t, 2.4, 2.9)) * 0.18; w2.position.set(0.75 - easeOut(range(t, 2.4, 2.9)) * 0.03, 0, wz); w2.rotation.x = t > 2.9 ? 0.25 : 0; w2.dye(BLUE, easeInOut(range(t, 3.0, 4.2))); w2.update(t, { walk: t > 2.4 && t < 2.9 ? 3 : 0 });
    w3.update(t, { walk: 0 });
    const h = HD(H), g = H.gaster.getWorldPosition(W3()).toArray(), w = HD(w2);
    seg(c, t, [[0, u => ({ pos: add(h, [0.1 - u * 0.05, 0.05, 0.5 - u * 0.06]), look: add(h, [0, -0.02, -0.1]), fov: 38 })],
      [0.9, u => ({ pos: [0.55 + u * 0.05, 0.85 - u * 0.05, 1.05], look: [0, 0.2, -0.15], fov: 38 })],
      [1.8, u => ({ pos: add(g, [0.48, 0.1, 0.22 - u * 0.08]), look: add(g, [0, 0, 0.08]), fov: 36 })],
      [2.7, u => ({ pos: add(w, [-0.3, 0.1, 0.55 - u * 0.05]), look: add(w, [0, -0.04, 0]), fov: 36 })],
      [3.6, u => ({ pos: [0.25 - u * 0.1, 0.32, 1.25], look: [-0.15, 0.25, -1.5], fov: 38 })],
      [4.5, u => ({ pos: add(h, [0.04, 0.04, 0.42 - u * 0.06]), look: add(h, [0, -0.03, 0]), fov: 38 })]]);
    return {};
  } };
}
// ============ 2: Well, they actually do. (the hero glances back: one tiny red speck) ============
function s2({ makeStage }) {
  const { scene } = arena(makeStage, { label: false });
  const H = A(scene, 'hero', [0, 0, 0], { seed: 1, yaw: 0.5, mood: 'smug' }); H.dye(RED, 1);
  const sp = specks({ color: RED, n: 1, seed: 2 }); sp.position.set(-0.08, 0, -0.32); sp.grow(0); scene.add(sp);
  const c = camN(36);
  return { scene, camera: c, update(t) {
    H.update(t, {}); H.head.rotation.y = -0.35 * easeInOut(range(t, 0.2, 0.6)); H.look(-0.8 * easeInOut(range(t, 0.2, 0.6)) + 1.2 * easeInOut(range(t, 0.9, 1.1)), -0.2);
    H.mood(t < 0.9 ? 'shock' : 'smug'); sp.grow(easeOut(range(t, 0.45, 0.6))); sp.position.y = Math.max(0, 0.06 - 0.06 * range(t, 0.45, 0.6));
    follow(c, t, tt => ({ pos: [0.45 - 0.06 * tt, 0.17, 0.62 - 0.05 * tt], look: [0.03, 0.08, -0.05] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 3a: But what's even crazier ... (the nest cutaway: an ant city in the soil) ============
function s3a({ makeStage }) {
  const { scene, C } = nestScene(makeStage, { red: 1 });
  const life = chamberLife(scene, C, ['pantry', 'nursery', 'hall', 'dump'], 2, 40);
  const N = nest; const walkers = [0, 1, 2].map(i => A(scene, 'worker', [0, 0, 0], { seed: 60 + i, bg: true }));
  const P = scene.children.find(o => o.C).path('hall');
  const c = camN(40);
  return { scene, camera: c, update(t) {
    life(t); walkers.forEach((a, i) => walkOn(a, P, t + i * 1.3, { speed: 0.5 }));
    follow(c, t, tt => ({ pos: [0.3 - 0.6 * tt, -1.1 - 0.15 * tt, 6.2 - 0.9 * tt], look: [-0.3 - 0.4 * tt, -1.6 - 0.1 * tt, 0] }), { rig: 'heavy' });
    return {};
  } };
}
// ============ 3b: ... some ants have their own toilets. (push into the corner chamber; a WC sign pops up) ============
function s3b({ makeStage }) {
  const { scene, C } = nestScene(makeStage, { red: 1 });
  const T = C.toiletA, H = A(scene, 'hero', [T.x + 0.25, T.floor, 0.05], { seed: 1, yaw: -0.4, mood: 'proud' }); H.dye(RED, 0.6);
  const wc = sign('WC', { w: 0.22, h: 0.13, post: 0.16 }); wc.position.set(T.x - 0.1, T.floor, -0.1); scene.add(wc);
  const c = camN(36);
  return { scene, camera: c, update(t) {
    H.update(t, {}); H.mood(t > 0.8 ? 'proud' : 'happy'); H.look(-0.6, 0);
    const k = easeOut(range(t, 0.75, 1.05)); wc.scale.set(1, Math.max(0.001, k * (1 + Math.sin(range(t, 0.75, 1.3) * PI) * 0.15)), 1);
    follow(c, t, tt => ({ pos: [T.x + 0.35 - 0.1 * tt, T.y + 0.05, 2.1 - 0.4 * tt], look: [T.x + 0.06, T.floor + 0.12, 0] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 4a: In 2015, scientists conducted an unusual experiment (the lab; the scientist walks to the bench) ============
function s4a({ makeStage }) {
  const { scene, bA, bB, cal } = lab(makeStage);
  const H = scientist(scene, 3, [1.3, 0, -0.52]); const f = faceAt(H, 'Idle_Loop');
  const c = camN(36); cal.show(0);
  return { scene, camera: c, update(t, T) {
    const wx = 1.3 - 1.45 * easeOut(range(t, 0, 1.4)) * 0.9;   // ~1.3 m walk, settling
    H.root.position.x = Math.max(0.0, wx); H.root.rotation.y = t < 1.2 ? -PI / 2 + 0.2 : -PI / 2 * (1 - easeInOut(range(t, 1.2, 1.7)));
    H.play(t, [{ at: 0, do: 'stand', face: 'determined', look: 'away' }, { at: 1.3, do: 'stand', face: 'grin', look: bA }], { mood: 'joy', T });
    if (t < 1.35) H.M.pose('Walk_Loop', t); else H.M.pose('Idle_Loop', t);
    bA.update(t); bB.update(t);
    follow(c, t, tt => ({ pos: [0.15 + 0.15 * tt, 1.55, 2.5 - 0.15 * tt], look: [0.05 + 0.08 * tt, 1.12, -0.6] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 4b: ... an unusual experiment (close: he leans over the nest boxes) ============
function s4b({ makeStage }) {
  const { scene, bA, bB } = lab(makeStage);
  const H = scientist(scene, 4); const f = faceAt(H, 'Idle_Loop');
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'think', face: 'awe', look: bA }, { at: 1.0, do: 'pointAt', opt: { to: bB }, face: 'grin', look: bB }], { mood: 'joy', T });
    H.M.pose('Idle_Loop', t); bA.update(t); bB.update(t);
    follow(c, t, tt => ({ pos: [0.55 - 0.1 * tt, 1.32, 1.25 - 0.12 * tt], look: [f[0] - 0.05, f[1] - 0.2, f[2]] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 4c: ... to discover where ants poop. (through the box: tiny ants, his eye huge behind the glass) ============
function s4c({ makeStage }) {
  const { scene, bA, bB } = lab(makeStage);
  const H = scientist(scene, 5, [-0.27, 0, -0.42]); const f = faceAt(H, 'Idle_Loop');
  const c = camN(34);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: 'surprised', look: bA, e: 1.2 }, { at: 0.9, do: 'stand', face: 'confused', look: bA }], { mood: 'awe', T });
    H.M.pose('Crouch_Idle_Loop', t, { k: 0.35 }); bA.update(t); bB.update(t);
    follow(c, t, tt => ({ pos: [-0.27 + 0.03 * tt, 1.02, 0.36 - 0.05 * tt], look: [-0.27, 1.05, -0.3] }), { rig: 'tripod' });
    return {};
  } };
}
// ============ 5a: They fed different ant colonies food containing red and blue dyes. (he drips red sugar water in) ============
function s5a({ makeStage }) {
  const { scene, bA, bB } = lab(makeStage);
  const H = scientist(scene, 6); const syr = take(H, 'r', 'syringe'); tintSyringe(syr, RED); const f = faceAt(H, 'Idle_Loop');
  const dr = drop(RED, 0.006); scene.add(dr);
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'relaxed', face: 'determined', look: bA, armR: { tip: V(-0.25, 1.06, 0.0), dir: [0, -1, 0] } }, { at: 1.2, do: 'relaxed', face: 'grin', look: bA, armR: { tip: V(-0.25, 1.04, 0.0), dir: [0, -1, 0] } }], { mood: 'joy', T });
    H.M.pose('Idle_Loop', t); bA.update(t); bB.update(t);
    const k = (t * 1.6) % 1; dr.position.set(-0.25, 1.03 - k * 0.07, 0.0); dr.visible = t > 0.4;
    follow(c, t, tt => ({ pos: [f[0] + 0.5 - 0.1 * tt, f[1] - 0.1, f[2] + 1.9 - 0.1 * tt], look: [f[0] - 0.12, f[1] - 0.22, f[2] + 0.25] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 5b: ... red and blue dyes. (ant scale: two colonies, a red puddle and a blue one) ============
function s5b({ makeStage }) {
  const { scene } = arena(makeStage);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, 0.06), new THREE.MeshStandardMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.25, roughness: 0.05, depthWrite: false })); wall.position.set(0, 0.25, -0.25); scene.add(wall);
  const pR = puddle(RED, 0.3), pB = puddle(BLUE, 0.3); pR.position.set(0, 0.002, 0.3); pB.position.set(0, 0.002, -0.85); scene.add(pR, pB);
  const H = A(scene, 'hero', [0.05, 0, -0.04], { seed: 1, yaw: 0 }); H.dye(RED, 1);
  const L = []; for (let i = 0; i < 10; i++) { const s = i < 5 ? -1 : 1, a = (i % 5) / 5 * PI * 2 + 0.6; const w = A(scene, 'worker', [Math.cos(a) * 0.38, 0, (s < 0 ? 0.3 : -0.85) + Math.sin(a) * 0.38], { seed: 70 + i, yaw: -a - PI / 2, bg: true }); w.dye(s < 0 ? RED : BLUE, 0.4 + (i % 3) * 0.25); L.push(w); }
  const c = camN(38);
  return { scene, camera: c, update(t) {
    H.update(t, { jawOpen: 0.6 }); H.rotation.x = 0.25; L.forEach((w, i) => { w.rotation.x = 0.25; w.update(t, { jawOpen: 0.5 }); });
    follow(c, t, tt => ({ pos: [0.25 - 0.15 * tt, 2.1 + 0.1 * tt, 2.0], look: [0, 0, -0.2] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 6a: After several weeks, (the 2015 calendar flips week after week) ============
function s6a({ makeStage }) {
  const { scene, bA, bB, cal } = lab(makeStage);
  const c = camN(36);
  return { scene, camera: c, update(t) {
    cal.show(easeInOut(range(t, 0.1, 1.1))); bA.update(t); bB.update(t);
    follow(c, t, tt => ({ pos: [-0.66, 1.68, -0.2 - 0.1 * tt], look: [-0.7, 1.68, -1.6] }), { rig: 'tripod' });
    return {};
  } };
}
// ============ 6b: ... they discovered something surprising. (he looks into box 1 and recoils) ============
function s6b({ makeStage }) {
  const { scene, bA, bB } = lab(makeStage); bA.pile.grow(1); bB.pile.grow(1);
  const H = scientist(scene, 7); const f = faceAt(H, 'Idle_Loop');
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'stand', face: 'confused', look: bA }, { at: 0.4, do: 'startle', face: 'surprised', look: bA, e: 1.3 }], { mood: 'awe', T });
    H.M.pose(t < 0.4 ? 'Idle_Loop' : 'Hit_Chest', t < 0.4 ? t : (t - 0.4) * 0.8); bA.update(t); bB.update(t);
    follow(c, t, tt => ({ pos: [f[0] + 0.25, f[1] - 0.02, f[2] + 1.05 - 0.25 * easeOut(range(tt, 0.3, 0.8))], look: [f[0], f[1] - 0.06, f[2]] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 7a: Colored poop started accumulating ... (colony 1: a tidy red pile grows in one corner) ============
function s7a({ makeStage }) {
  const { scene, C, pr } = nestScene(makeStage, { red: 0 });
  const tag = textPlane('COLONY 1', { w: 0.6, h: 0.13, fg: '#ffffff', bg: '#c8281e', px: 512 }); tag.scale.setScalar(0.45); tag.position.set(C.toiletA.x - 0.1, C.toiletA.y + 0.3, 0.3); scene.add(tag);
  const wk = A(scene, 'worker', [0, 0, 0], { seed: 80, bg: true }); wk.dye(RED, 0.8); const P = scene.children.find(o => o.C).path(['pantry', [-2.0, -1.6], 'toiletA']);
  const c = camN(38);
  return { scene, camera: c, update(t) {
    pr.grow(easeOut(range(t, 0.2, 2.4))); walkOn(wk, P, t, { speed: 0.55, face: -0.5 });
    follow(c, t, tt => ({ pos: [C.toiletA.x + 0.2 - 0.1 * tt, C.toiletA.y + 0.2, 2.3 - 0.35 * tt], look: [C.toiletA.x - 0.1, C.toiletA.floor + 0.05, 0] }), { rig: 'heavy' });
    return {};
  } };
}
// ============ 7b: ... in specific corners of the ants' nests. (colony 2: blue) ============
function s7b({ makeStage }) {
  const { scene, C, pb } = nestScene(makeStage, { red: 0, blue: 0, seed: 2 });
  const tag = textPlane('COLONY 2', { w: 0.6, h: 0.13, fg: '#ffffff', bg: '#2a5fd0', px: 512 }); tag.scale.setScalar(0.45); tag.position.set(C.toiletB.x, C.toiletB.y + 0.3, 0.3); scene.add(tag);
  const wk = A(scene, 'worker', [C.toiletB.x - 0.15, C.toiletB.floor, 0.08], { seed: 81, yaw: 0.35 }); wk.dye(BLUE, 0.8);
  const c = camN(38);
  return { scene, camera: c, update(t) {
    pb.grow(easeOut(range(t, 0, 2.2))); wk.update(t, {}); wk.mood(t < 1.2 ? 'shock' : 'proud'); wk.look(0.6, 0);
    follow(c, t, tt => ({ pos: [C.toiletB.x - 0.3 + 0.12 * tt, C.toiletB.y + 0.2, 2.2 - 0.3 * tt], look: [C.toiletB.x + 0.08, C.toiletB.floor + 0.05, 0] }), { rig: 'heavy' });
    return {};
  } };
}
// ============ 8a: Instead of pooping wherever they wanted, (the hero walks past clean tunnels, on a mission) ============
function s8a({ makeStage }) {
  const { scene, C } = nestScene(makeStage, { red: 1 });
  const P = scene.children.find(o => o.C).path('toiletA');
  const H = A(scene, 'hero', [0, 0, 0], { seed: 1, mood: 'determined' }); H.dye(RED, 0.8); H.mood('angry');
  const life = chamberLife(scene, C, ['pantry'], 2, 90);
  const pos = tt => { const q = P(clamp((tt + 1.0) * 0.4 / P.len, 0, 1)); return q; };
  const c = camN(36);
  return { scene, camera: c, update(t) {
    walkOn(H, P, t + 1.0, { speed: 0.4 }); H.mood('proud'); life(t);
    follow(c, t, tt => { const q = pos(tt); return { pos: [q[0] - 0.35, q[1] + 0.2, 1.15], look: [q[0] - 0.12, q[1] - 0.02, 0] }; }, { rig: 'handheld' });
    return {};
  } };
}
// ============ 8b: ... the ants were using designated bathroom areas. (it reaches the corner: BATHROOM) ============
function s8b({ makeStage }) {
  const { scene, C } = nestScene(makeStage, { red: 0.85 });
  const T = C.toiletA, H = A(scene, 'hero', [T.x + 0.5, T.floor, 0.05], { seed: 1, yaw: -PI / 2 }); H.dye(RED, 0.8);
  const lbl = textPlane('BATHROOM', { w: 0.3, h: 0.068, fg: '#1f6fd0', bg: '#f4efe2', px: 512 }); lbl.position.set(T.x - 0.02, T.floor + 0.34, -0.2); scene.add(lbl);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.23, 48), new THREE.MeshBasicMaterial({ color: 0x5ad0ff, transparent: true, opacity: 0.8, toneMapped: false })); ring.rotation.x = -PI / 2; ring.position.set(T.x - T.rx * 0.5, T.floor + 0.005, 0); scene.add(ring);
  const c = camN(36);
  return { scene, camera: c, update(t) {
    const k = easeOut(range(t, 0, 0.9)); H.position.x = T.x + 0.5 - k * 0.3; H.rotation.y = t < 1.0 ? -PI / 2 : -PI / 2 + easeInOut(range(t, 1.0, 1.4)) * PI / 2; H.update(t, { walk: t < 0.9 ? 3 : 0 }); H.mood(t > 1.2 ? 'smug' : 'happy');
    lbl.scale.setScalar(Math.max(0.001, easeOut(range(t, 0.7, 1.0)))); ring.scale.setScalar(1 + 0.1 * Math.sin(t * 5));
    follow(c, t, tt => ({ pos: [T.x + 0.12, T.y + 0.1, 1.75 - 0.25 * tt], look: [T.x + 0.04, T.floor + 0.2, 0] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 9a: They even kept their poop separate from garbage, leftover food, and dead ants. (the dump chamber: labelled piles) ============
function s9a({ makeStage }) {
  const { scene, C } = nestScene(makeStage, { red: 1 });
  const D = C.dump, g = new THREE.Group(); scene.add(g);
  for (let i = 0; i < 14; i++) { const m = crumb(i + 3, 1.1); m.position.set(D.x - 0.55 + (i % 5) * 0.05, D.floor + 0.02 + Math.floor(i / 5) * 0.03, -0.05 + (i % 3) * 0.05); g.add(m); }
  const sd = seedFood(); sd.position.set(D.x, D.floor, 0); g.add(sd);
  const dead = A(scene, 'dead', [D.x + 0.45, D.floor, 0], { seed: 9, yaw: 0.8, bg: true });
  const L = [['GARBAGE', -0.45], ['FOOD', 0], ['DEAD ANTS', 0.45]].map(([s, dx], i) => { const p = textPlane(s, { w: 0.19, h: 0.048, fg: '#1a1a1a', bg: '#f4efe2', px: 512 }); p.position.set(D.x + dx, D.floor + 0.24, -0.1); scene.add(p); return p; });
  const c = camN(36);
  return { scene, camera: c, update(t) {
    dead.update(t, {}); L.forEach((p, i) => p.scale.setScalar(Math.max(0.001, easeOut(range(t, [0.0, 0.62, 1.66][i], [0.0, 0.62, 1.66][i] + 0.25)))));
    const lx = tt => kf(tt, [[0, -0.45], [0.35, -0.45], [0.7, 0], [1.3, 0], [1.7, 0.45], [3.2, 0.45]]);
    follow(c, t, tt => ({ pos: [D.x + lx(tt) * 0.85, D.y + 0.1, 1.2], look: [D.x + lx(tt), D.floor + 0.13, 0] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 9b: (the toilet corner, kept apart: a dashed line between) ============
function s9b({ makeStage }) {
  const { scene, C } = nestScene(makeStage, { red: 1 });
  const T = C.toiletA, H = A(scene, 'hero', [T.x + 0.2, T.floor, 0.06], { seed: 1, yaw: -0.3 }); H.dye(RED, 0.7);
  const dash = new THREE.Group(); for (let i = 0; i < 7; i++) dash.add(box3(0.012, 0.05, 0.012, 0xffffff, [0, 0.03 + i * 0.075, 0], 0.4)); dash.position.set(T.x - 0.02, T.floor, 0.12); scene.add(dash);
  const c = camN(36);
  return { scene, camera: c, update(t) {
    H.update(t, {}); H.mood('proud'); H.look(-0.4, 0); dash.children.forEach((d, i) => d.visible = t > 0.2 + i * 0.08);
    follow(c, t, tt => ({ pos: [T.x + 0.08 + 0.06 * tt, T.y + 0.3 - 0.05 * tt, 1.45 - 0.15 * tt], look: [T.x + 0.06, T.floor + 0.14, 0] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 10: But here's where it gets weird. (the hero, close, raises a brow at the camera) ============
function s10({ makeStage }) {
  const { scene, C } = nestScene(makeStage, { red: 1 });
  const T = C.hall, H = A(scene, 'hero', [T.x, T.floor, 0.1], { seed: 1, yaw: 0 }); H.dye(RED, 0.5);
  const c = camN(36);
  return { scene, camera: c, update(t) {
    H.update(t, {}); H.mood(t < 0.6 ? 'smug' : 'shock'); H.talk(Math.max(0, Math.sin(t * 14)) * (t < 1.3 ? 0.6 : 0)); const h = HD(H);
    follow(c, t, tt => ({ pos: [h[0] + 0.05, h[1] + 0.02, h[2] + 0.5 - 0.12 * easeOut(range(tt, 0.5, 0.9))], look: [h[0], h[1] - 0.03, h[2]] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 11a: While the ants carried other garbage outside their homes, (a convoy up the tunnel: crumbs, a dead ant) ============
function s11a({ makeStage }) {
  const { scene, C } = nestScene(makeStage, { red: 1 });
  const P = scene.children.find(o => o.C).path('dump');
  const cv = [0, 1, 2, 3].map(i => { const a = A(scene, 'worker', [0, 0, 0], { seed: 100 + i, bg: i > 0 }); const load = i === 2 ? (() => { const d = ant({ kind: 'dead', scale: 0.8, seed: 7 }); d.userData.tag = undefined; d.position.set(0, 0.03, 0.18); return d; })() : crumb(i + 9, 1.4); if (i !== 2) load.position.set(0, 0.0, 0.08); a.jaw.add(load); return a; });
  const c = camN(38);
  return { scene, camera: c, update(t) {
    cv.forEach((a, i) => walkOn(a, P, t + 2.4 - i * 0.55, { speed: 0.45, rev: true }));
    const q = P(clamp(1 - (t + 2.2) * 0.45 / P.len, 0, 1));
    follow(c, t, tt => { const q = P(clamp(1 - (tt + 2.2) * 0.45 / P.len, 0, 1)); return { pos: [q[0] + 0.35, q[1] + 0.2, 1.35], look: [q[0], q[1] + 0.08, 0] }; }, { rig: 'handheld' });
    return {};
  } };
}
// ============ 11b: ... they kept their poop inside. (wide: garbage goes out of the entrance, the red corner stays, glowing) ============
function s11b({ makeStage }) {
  const { scene, C, pr } = nestScene(makeStage, { red: 1, haze: false });
  const P = scene.children.find(o => o.C).path('hall');
  const out = [0, 1].map(i => { const a = A(scene, 'worker', [0, 0, 0], { seed: 120 + i, bg: true }); const l = crumb(i + 20, 1.5); l.position.set(0, 0, 0.08); a.jaw.add(l); return a; });
  const pile = new THREE.Group(); for (let i = 0; i < 12; i++) { const m = crumb(i + 40, 1.2); m.position.set(1.4 + (i % 4) * 0.06, 0.17 + Math.floor(i / 4) * 0.03, 0.1 + (i % 3) * 0.04); pile.add(m); } scene.add(pile);
  const tag = textPlane('STAYS INSIDE', { w: 0.8, h: 0.15, fg: '#ffffff', bg: '#c8281e', px: 512 }); tag.scale.setScalar(0.34); tag.position.set(C.toiletA.x - 0.27, C.toiletA.y + 0.26, 0.32); scene.add(tag);
  const glow = new THREE.PointLight(0xff5040, 0.6, 1.2); glow.position.set(C.toiletA.x - 0.2, C.toiletA.floor + 0.15, 0.2); scene.add(glow);
  const c = camN(40);
  return { scene, camera: c, update(t) {
    out.forEach((a, i) => { const u = clamp(1 - (t + 0.6 - i * 0.7) * 0.5 / P.len, 0, 1); walkOn(a, P, t + 0.6 - i * 0.7, { speed: 0.5, rev: true }); if (u <= 0.0) { a.position.set(1.0 + (t - 1.5) * 0.3, 0.15, 0.1); a.rotation.set(0, PI / 2, 0); a.update(t, { walk: 3 }); } });
    pr.mat.emissiveIntensity = 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(t * 5)); glow.intensity = 0.5 + 0.4 * Math.sin(t * 5);
    tag.scale.setScalar(0.55 * Math.max(0.001, easeOut(range(t, 1.1, 1.4))));
    follow(c, t, tt => { const k = easeInOut(range(tt, 0.3, 1.3)); return { pos: [0.6 - 2.85 * k, 0.0 - 1.85 * k, 3.2 - 1.2 * k], look: [0.7 - 3.25 * k, -0.1 - 2.05 * k, 0] }; }, { rig: 'heavy' });
    return {};
  } };
}
// ============ 12: Scientists still aren't entirely sure why. (he shrugs over the boxes; a big ?) ============
function s12({ makeStage }) {
  const { scene, bA, bB } = lab(makeStage); bA.pile.grow(1); bB.pile.grow(1);
  const H = scientist(scene, 8); const f = faceAt(H, 'Idle_Loop');
  const q = textPlane('?', { w: 0.3, h: 0.36, fg: '#ffd23a', px: 256, font: '900 300px Arial Black, Arial' }); q.position.set(f[0] + 0.32, f[1] + 0.15, f[2] + 0.1); scene.add(q);
  const c = camN(36);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'rubNeck', face: 'confused', look: bA }, { at: 1.2, do: 'disbelief', face: 'worried', look: 'away' }], { mood: 'tense', T });
    H.M.pose('Idle_Talking_Loop', t); bA.update(t); bB.update(t);
    q.scale.setScalar(Math.max(0.001, easeOut(range(t, 0.3, 0.6)))); q.rotation.z = Math.sin(t * 3) * 0.12;
    follow(c, t, tt => ({ pos: [f[0] - 0.2 + 0.06 * tt, f[1] - 0.02, f[2] + 1.45 - 0.1 * tt], look: [f[0] + 0.02, f[1] - 0.12, f[2]] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 13a: Some researchers speculate that the waste might contain useful nutrients (x-ray: the pile glows, sparkles rise) ============
function s13a({ makeStage }) {
  const { scene, C, pr } = nestScene(makeStage, { red: 1 });
  const T = C.toiletA, px = T.x - T.rx * 0.5;
  const sp = []; for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.012, 0), new THREE.MeshBasicMaterial({ color: [0x7dff9a, 0xffe27a, 0x8ad8ff][i % 3], toneMapped: false })); scene.add(m); sp.push(m); }
  const lbl = textPlane('NUTRIENTS?', { w: 0.5, h: 0.11, fg: '#7dff9a', px: 512 }); lbl.scale.setScalar(0.62); lbl.position.set(px + 0.06, T.floor + 0.36, 0.05); scene.add(lbl);
  const wk = A(scene, 'worker', [px + 0.3, T.floor, 0.05], { seed: 130, yaw: -PI / 2, bg: true });
  const c = camN(34);
  return { scene, camera: c, update(t) {
    pr.mat.emissiveIntensity = 0.7; wk.update(t, { jawOpen: 0.5 }); wk.rotation.x = 0.2;
    sp.forEach((m, i) => { const k = (t * 0.5 + i / 24) % 1; m.position.set(px + Math.sin(i * 2.3 + t) * 0.12, T.floor + 0.05 + k * 0.35, Math.cos(i * 1.7) * 0.1); m.scale.setScalar(Math.sin(k * PI)); m.rotation.y = t * 3 + i; });
    lbl.scale.setScalar(0.62 * Math.max(0.001, easeOut(range(t, 1.6, 1.9))));
    follow(c, t, tt => ({ pos: [px + 0.2 - 0.08 * tt, T.floor + 0.22, 1.25 - 0.12 * tt], look: [px + 0.05, T.floor + 0.14, 0] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 13b: ... or serve another purpose within the colony. (the hero by its corner, the colony busy around) ============
function s13b({ makeStage }) {
  const { scene, C } = nestScene(makeStage, { red: 1 });
  const T = C.toiletA, H = A(scene, 'hero', [T.x + 0.15, T.floor, 0.08], { seed: 1, yaw: 0.2 }); H.dye(RED, 0.5);
  const life = chamberLife(scene, C, ['pantry', 'hall', 'nursery'], 2, 140);
  const q = textPlane('?', { w: 0.14, h: 0.18, fg: '#ffd23a', px: 256, font: '900 300px Arial Black, Arial' }); scene.add(q);
  const c = camN(38);
  return { scene, camera: c, update(t) {
    H.update(t, {}); H.mood(t < 1.4 ? 'derp' : 'happy'); H.look(Math.sin(t * 1.5) * 0.7, 0.3); life(t); const h = HD(H);
    q.position.set(h[0] + 0.1, h[1] + 0.16, h[2]); q.scale.setScalar(Math.max(0.001, easeOut(range(t, 0.2, 0.5)) * (t < 1.4 ? 1 : 1 - range(t, 1.4, 1.6))));
    follow(c, t, tt => ({ pos: [T.x + 0.35 + 0.9 * easeInOut(range(tt, 0.8, 3)), T.y + 0.05 + 0.5 * easeInOut(range(tt, 0.8, 3)), 1.0 + 1.6 * easeInOut(range(tt, 0.8, 3))], look: [T.x + 0.1 + 0.45 * easeInOut(range(tt, 0.8, 3)), T.floor + 0.12 + 0.3 * easeInOut(range(tt, 0.8, 3)), 0] }), { rig: 'heavy' });
    return {};
  } };
}
// ============ 14a: So underneath your garden, (macro at an ant hole in the lawn, then up to the whole garden) ============
function s14a({ makeStage }) {
  const { scene } = garden(makeStage);
  const mound = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 12, 0, PI * 2, 0, PI / 2), std(0x7a5434, 1)); mound.scale.y = 0.25; mound.position.set(0, 0.0, -0.05); mound.receiveShadow = true; scene.add(mound);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.008, 16), new THREE.MeshBasicMaterial({ color: 0x140a04 })); hole.rotation.x = -PI / 2; hole.position.set(0, 0.0152, -0.05); scene.add(hole);
  const L = []; for (let i = 0; i < 6; i++) { const a = A(scene, 'worker', [0, 0, 0], { scale: 0.013, seed: 150 + i, bg: i > 0 }); L.push(a); }
  const c = camN(36);
  return { scene, camera: c, update(t) {
    L.forEach((a, i) => { const k = ((t * 0.12 + i / 6) % 1), ang = i * 1.1; const r = 0.01 + k * 0.08; a.position.set(Math.cos(ang) * r, 0.0, -0.05 + Math.sin(ang) * r); a.rotation.set(0, PI / 2 - ang, 0); a.update(t, { walk: 5 }); });
    const k = easeInOut(range(t, 0.1, 2.7)), d = 0.12 * Math.pow(30, k);
    move(c, { pos: [0.02 + d * 0.1, 0.01 + d * (0.9 - 0.45 * k), -0.05 + d * (0.35 + 0.5 * k)], look: [0, 0.0 + d * 0.12 * k, -0.05 - d * 0.7 * k] });
    return {};
  } };
}
// ============ 14b: ... thousands of ants living in an underground civilization with their own dedicated bathrooms. (the lawn splits: the colony below) ============
function s14b({ makeStage }) {
  const { scene } = garden(makeStage);
  const s = 0.35, N = nest({ seed: 3 }); N.scale.setScalar(s); N.position.set(0, -0.15 * s + 0.0, 0); N.traverse(m => { if (m.isMesh) m.castShadow = false; }); scene.add(N);
  const soil = std(0x6a4a2e, 1); [[-4.5, 1], [4.5, 1]].forEach(([x]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.4, 0.2), soil); b.position.set(x, -0.7 + 0.02, 0.0); scene.add(b); });
  const under = new THREE.Mesh(new THREE.BoxGeometry(16, 0.4, 0.2), soil); under.position.set(0, -1.5, 0); scene.add(under);
  const slab = new THREE.Group(); const sb = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 1.2), soil); sb.position.set(0, -0.7, 0.7); slab.add(sb);
  const top = new THREE.Mesh(new THREE.BoxGeometry(16, 0.02, 1.2), std(0x4f8a32, 0.95)); top.position.set(0, 0.0, 0.7); slab.add(top); scene.add(slab);
  const piles = []; for (const k of ['toiletA', 'toiletB']) { const p = specks({ color: k === 'toiletA' ? RED : BLUE, n: 30, seed: k.length, w: 0.36, h: 0.12 }); const c = N.C[k]; p.position.set((c.x + (k === 'toiletA' ? -1 : 1) * c.rx * 0.5) * s, (c.floor - 0.15) * s, 0); p.scale.setScalar(s); p.mat.emissiveIntensity = 0.9; scene.add(p); piles.push(p); }
  const P = ['pantry', 'hall', 'toiletA', 'toiletB', 'nursery', 'dump'].map(k => N.path(k));
  const ants = []; for (let i = 0; i < 14; i++) ants.push(A(scene, 'worker', [0, 0, 0], { scale: s, seed: 170 + i, bg: true }));
  const cnt = textPlane('1,000s OF ANTS', { w: 0.9, h: 0.16, fg: '#ffffff', bg: '#c8281e', px: 512 }); cnt.position.set(0.0, 0.32, -0.4); scene.add(cnt);
  const c = camN(38);
  return { scene, camera: c, update(t) {
    const k = easeInOut(range(t, 0.5, 1.6)); slab.position.set(0, -2.4 * k * k, 1.6 * k); slab.rotation.x = 0.6 * k; slab.visible = k < 0.99;
    ants.forEach((a, i) => walkOn(a, P[i % P.length], (t * 1.0 + i * 0.9) % 6, { speed: 0.35, scale: s, off: [0, -0.15 * s, 0] }));
    piles.forEach(p => p.mat.emissiveIntensity = 0.7 + 0.4 * Math.sin(t * 4));
    cnt.scale.setScalar(Math.max(0.001, easeOut(range(t, 1.8, 2.2))));
    follow(c, t, tt => ({ pos: [0.15, 0.6 - 0.75 * easeInOut(range(tt, 0, 2.2)), 3.0 + 1.2 * easeInOut(range(tt, 0, 2.2)) + 0.4 * easeInOut(range(tt, 2.5, 4.5))], look: [0, -0.05 - 0.6 * easeInOut(range(tt, 0, 2.2)), -0.2] }), { rig: 'heavy' });
    return {};
  } };
}
// ============ 15a: Which means an insect smaller than a grain of rice (in the dish: the hero beside a rice grain and a ruler) ============
function s15a({ makeStage }) {
  const { scene } = arena(makeStage, { label: false });
  const H = A(scene, 'hero', [0.0, 0, 0.2], { seed: 1, yaw: -PI / 2 + 0.35 }); H.dye(RED, 0.3);
  const rice = riceGrain(0.52); rice.position.set(0.0, 0, -0.3); rice.rotation.y = PI / 2; scene.add(rice);
  const ru = ruler(7, 0.08); ru.position.set(-0.28, 0, 0.68); scene.add(ru);
  const la = textPlane('ANT ~4 mm', { w: 0.42, h: 0.08, fg: '#1a1a1a', bg: '#fffaf0', px: 512 }), lr = textPlane('RICE ~6 mm', { w: 0.42, h: 0.08, fg: '#1a1a1a', bg: '#fffaf0', px: 512 });
  la.scale.setScalar(0.62); lr.scale.setScalar(0.62); la.scale.setScalar(0.45); la.position.set(0.04, 0.03, 0.4); la.rotation.x = -0.75; lr.position.set(0.0, 0.3, -0.32); scene.add(la, lr);
  const c = camN(36);
  return { scene, camera: c, update(t) {
    H.update(t, {}); H.mood(t < 1.3 ? 'shock' : 'smug'); H.look(0.8, 0.2);
    la.scale.setScalar(0.45 * Math.max(0.001, easeOut(range(t, 0.5, 0.8)))); lr.scale.setScalar(0.62 * Math.max(0.001, easeOut(range(t, 1.1, 1.4))));
    follow(c, t, tt => ({ pos: [0.06 + 0.04 * tt, 1.05 - 0.05 * tt, 1.35 - 0.08 * tt], look: [0.0, 0.08, -0.05] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 15b: ... might have better toilet etiquette than some humans. (it tidily uses its corner; a new red drop falls: loop) ============
function s15b({ makeStage }) {
  const { scene } = arena(makeStage, { label: false });
  const H = A(scene, 'hero', [0.25, 0, -0.25], { seed: 1, yaw: -PI / 2 }); H.dye(RED, 0.3);
  const wc = sign('WC', { w: 0.2, h: 0.12, post: 0.15 }); wc.position.set(-0.36, 0, -0.55); scene.add(wc);
  const sp = specks({ color: RED, n: 12, seed: 5, w: 0.16, h: 0.04 }); sp.position.set(-0.3, 0, -0.44); sp.grow(0.75); scene.add(sp);
  const pip = pipette(RED); scene.add(pip); const dR = drop(RED); scene.add(dR);
  const c = camN(38);
  return { scene, camera: c, update(t, T) {
    const k = easeInOut(range(t, 0, 0.9)); H.position.set(0.25 - 0.38 * k, 0, -0.25 - 0.1 * k); H.rotation.y = t < 1.0 ? -PI / 2 - 0.2 : -PI / 2 + easeInOut(range(t, 1.0, 1.4)) * (PI / 2);
    H.update(t, { walk: t < 0.9 ? 3 : 0 }); H.mood(t < 1.0 ? 'happy' : t < 2.2 ? 'proud' : 'smug'); sp.grow(0.75 + 0.25 * range(t, 0.95, 1.1));
    // the loop: walking toward the camera again as the next red drop falls (the hook's first framing)
    const w = easeInOut(range(t, 2.2, 2.6)); if (t > 2.2) { H.position.z = -0.35 + (t - 2.2) * 0.32 * w; H.update(t, { walk: 3.2 * w }); H.mood('happy'); }
    pip.position.set(H.position.x, 2.8 - 2.0 * easeOut(range(t, 2.3, 2.9)), H.position.z + 0.15); dR.visible = t > 2.85; dR.position.set(H.position.x, Math.max(0.03, 0.75 - 4.9 * Math.max(0, t - 2.9) ** 2), H.position.z + 0.15);
    const h = HD(H);
    if (t < 2.2) follow(c, t, tt => ({ pos: [0.15 - 0.2 * tt, 0.32 - 0.05 * tt, 1.05 - 0.1 * tt], look: [-0.08 - 0.08 * tt, 0.08, -0.38] }), { rig: 'steadicam' });
    else place(c, add(h, [0.1, 0.05, 0.5]), add(h, [0, -0.02, -0.1]));
    return {};
  } };
}

export const SHOTS = [
  { start: 0.00, end: 5.48, build: lit(s1, 'white'), hook: true, qaIgnore: ['person1 face too', 'person2 face too'] },
  { start: 5.48, end: 6.84, build: lit(s2, 'white') },
  { start: 6.84, end: 8.84, build: lit(s3a, 'warmRoom'), in: 'zoom' },
  { start: 8.84, end: 10.84, build: lit(s3b, 'warmRoom'), qaIgnore: ['person1 face too'] },
  { start: 10.84, end: 13.0, build: lit(s4a, 'office'), qaIgnore: ['person1', 'text'], in: 'whip' },
  { start: 13.0, end: 15.0, build: lit(s4b, 'office') },
  { start: 15.0, end: 16.84, build: lit(s4c, 'office'), qaIgnore: ['no', 'text'] },
  { start: 16.84, end: 18.8, build: lit(s5a, 'office'), qaIgnore: ['text'] },
  { start: 18.8, end: 20.6, build: lit(s5b, 'white'), in: 'zoom' },
  { start: 20.6, end: 21.8, build: lit(s6a, 'office'), qaIgnore: ['text'] },
  { start: 21.8, end: 23.08, build: lit(s6b, 'office'), qaIgnore: ['text'] },
  { start: 23.08, end: 25.6, build: lit(s7a, 'warmRoom'), in: 'zoom' },
  { start: 25.6, end: 27.96, build: lit(s7b, 'warmRoom'), qaIgnore: ['person1 face too'] },
  { start: 27.96, end: 30.4, build: lit(s8a, 'warmRoom') },
  { start: 30.4, end: 32.6, build: lit(s8b, 'warmRoom') },
  { start: 32.6, end: 34.0, build: lit(s9b, 'warmRoom'), qaIgnore: ['person1 face too'] },
  { start: 34.0, end: 37.08, build: lit(s9a, 'warmRoom') },
  { start: 37.08, end: 38.6, build: lit(s10, 'warmRoom'), in: 'glitch' },
  { start: 38.6, end: 41.0, build: lit(s11a, 'warmRoom') },
  { start: 41.0, end: 43.4, build: lit(s11b, 'warmRoom'), qaIgnore: ['text'] },
  { start: 43.4, end: 45.88, build: lit(s12, 'office'), qaIgnore: ['text'], in: 'whip' },
  { start: 45.88, end: 49.2, build: lit(s13a, 'warmRoom'), qaIgnore: ['text'] },
  { start: 49.2, end: 52.28, build: lit(s13b, 'warmRoom'), qaIgnore: ['person1 face too', 'text'] },
  { start: 52.28, end: 55.0, build: lit(s14a, 'sunny'), in: 'whip' },
  { start: 55.0, end: 59.56, build: lit(s14b, 'sunny'), impacts: [[56.0, 0.6]] },
  { start: 59.56, end: 62.4, build: lit(s15a, 'white'), in: 'whip', qaIgnore: ['text'] },
  { start: 62.4, end: DURATION + 1, build: lit(s15b, 'white'), loop: true, qaIgnore: ['text'] },
];
