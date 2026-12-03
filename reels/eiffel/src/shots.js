import * as THREE from 'three';
import { V, cam, place, kf, range, easeOut, easeInOut, clamp, moves, move } from './anim.js';
import { LOOKS, lit, stage } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor } from './perform.js';
import { follow } from './operator.js';
import { loadWorld, useSky } from './world.js';
import { loadMotions, mocap } from './mocap.js';
import { take } from './grips.js';
import { depthSun } from './soft.js';
import { stamp } from './things.js';
import { WORDS } from './words.js';
import { champDeMars, parisStreet, suite, deed, deedTex, letterTex, newspaper, briefcase, table, chair, cafeTable, bistroChair, policeDoor, bigText } from './paris.js';

const CAST = await loadPeople('lustig', 'poisson', 'dealer', 'walt');
const MO = await loadMotions();
const W = await loadWorld({ skies: ['kloofendal_48d_partly_cloudy_puresky', 'lebombo'], surfaces: ['asphalt_02', 'concrete_floor_02', 'plastered_wall_02', 'painted_plaster_wall', 'wood_floor_deck'] });
const SKY = () => W.sky.kloofendal_48d_partly_cloudy_puresky;
const W3 = () => new THREE.Vector3(), PI = Math.PI;
const TW = [0, 0, -320], TH = 200;      // the tower seen down the street
LOOKS.paris = { stage: { ...LOOKS.field.stage, sunDir: [-12, 10, 8], sun: 3.2, sunColor: 0xffe6c4, hemi: 0.5, hemiSky: 0xb4cbe8, hemiGround: 0x6a604e, fog: [0xd4dae2, 120, 900] },
  post: { grade: { tint: [1.05, 1.0, 0.92], sat: 0.94, contrast: 1.08, vignette: 0.45 }, ao: 1.0 } };
LOOKS.suite = { stage: { ...LOOKS.paris.stage, sun: 2.2, fog: null }, post: { grade: { tint: [1.08, 1.0, 0.88], sat: 0.95, contrast: 1.08, vignette: 0.55 }, ao: 1.0 } };
const camF = (f = 36) => { const c = cam(f); c.near = 0.03; c.far = 2000; c.updateProjectionMatrix(); return c; };
const give = (p, seed, o = {}) => { p.A = actor(p, { seed, ...o }); p.root.updateMatrixWorld(true); p.f0 = p.root.worldToLocal(p.face.getWorldPosition(W3())); p.play = (t, b, op) => p.A.play(t, b, op); p.M = mocap(p, MO); return p; };
const person = (scene, who, seed, pos, ry = 0, o) => { const p = give(makePerson(CAST[who]), seed, o); p.root.position.set(...pos); p.root.rotation.y = ry; scene.add(p.root); return p; };
// where the face is once the body takes a clip (measured at build time, so framings can be written from t alone)
const faceAt = (p, clip, t = 0, o) => { p.play(0, [{ at: 0, do: 'stand', face: 'neutral' }], {}); p.M.pose(clip, t, o); p.root.updateMatrixWorld(true); return p.face.getWorldPosition(W3()).toArray(); };
const add = (a, b) => a.map((x, i) => x + b[i]);
function champ(makeStage, o = {}) { const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 1, 0], size: 5 }); champDeMars(scene, W, { towerH: 72, at: [0, 0, -95] }); useSky(scene, SKY(), { sunAt: o.sunAt ?? 2.5, show: true, blur: 0.01 }); return scene; }
function street(makeStage, o = {}) { const scene = stage(makeStage, 10); depthSun(scene, { at: o.at || [0, 1, 0], size: o.size || 6 }); parisStreet(scene, W, { tower: TW, towerH: TH, z0: -130 }); useSky(scene, SKY(), { sunAt: o.sunAt ?? 2.4, show: true, blur: 0.01 }); return scene; }
function hotel(makeStage, o = {}) { const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 0.8, -0.8], size: 4 }); suite(scene, W, o); useSky(scene, W.sky.lebombo, { sunAt: o.sunAt ?? PI - 0.6, strength: 0.7 }); return scene; }
// the suite's furniture: a long table (z -0.5), chairs; returns seat spots
const SEAT = { P: [-1.45, 0, -0.5, PI / 2], D: [-0.45, 0, -1.45, 0], Wt: [0.45, 0, -1.45, 0], D2: [-0.25, 0, -1.45, 0], W2: [0.75, 0, -1.35, 0] };
function furnish(scene, who = ['P', 'D', 'Wt']) { const tb = table({ w: 2.2, d: 1.1 }); tb.position.set(0, 0, -0.5); scene.add(tb);
  for (const k of who) { const [x, , z, r] = SEAT[k], ch = chair(); ch.position.set(x - Math.sin(r) * 0.06, 0, z - Math.cos(r) * 0.06); ch.rotation.y = r; scene.add(ch); } return tb; }
// the café spot on the left pavement: Lustig's chair and table
const CAFE = [-4.3, 0.14, 0];
function cafeSpot(scene) { const tb = cafeTable(); tb.position.set(CAFE[0] - 0.12, 0.14, CAFE[2] + 0.5); scene.add(tb); const ch = bistroChair(); ch.position.set(CAFE[0], 0.14, CAFE[2] - 0.08); scene.add(ch); return tb; }
const capText = (c, scene, text, { y = 0.5, h = 0.16, d = 2.2, font } = {}) => { const m = bigText(text, { h, top: true, ...(font ? { font } : {}) }); m.position.set(0, y, -d); c.add(m); scene.add(c); return m; };
// A man once sold the Eiffel Tower… even though he didn't OWN it.
export const CAPTIONS = [
  [0.00, 'A man once'],
  [0.72, 'sold the Eiffel'],
  [1.76, 'Tower… even though'],
  [3.20, 'he didn\'t OWN'],
  [4.24, 'it'],
  [4.80, 'And somehow'],
  [5.44, 'he got away'],
  [6.32, 'with it'],
  [7.20, 'In 1925'],
  [8.24, 'a con artist'],
  [9.04, 'named Victor Lustig'],
  [10.32, 'arrived in Paris'],
  [11.44, 'He discovered that'],
  [12.16, 'maintaining the Eiffel'],
  [13.12, 'Tower was extremely'],
  [14.24, 'expensive'],
  [15.28, 'So he came'],
  [15.92, 'up with an unbelievable'],
  [17.28, 'plan'],
  [18.00, 'He pretended to be'],
  [18.88, 'a French government'],
  [19.76, 'official'],
  [20.64, 'Then he secretly'],
  [21.76, 'invited several wealthy'],
  [23.04, 'scrap-metal dealers'],
  [24.00, 'to a luxury'],
  [24.80, 'hotel'],
  [25.68, 'He told them'],
  [26.32, 'the government had'],
  [26.96, 'decided to tear'],
  [27.76, 'down the Eiffel'],
  [28.64, 'Tower'],
  [29.12, 'And was secretly'],
  [30.00, 'selling it for scrap'],
  [31.12, 'metal'],
  [32.08, 'One businessman believed'],
  [33.60, 'him'],
  [34.08, 'He handed over'],
  [34.80, 'a large amount'],
  [35.44, 'of money to buy'],
  [36.16, 'the tower'],
  [37.12, 'But there was'],
  [37.68, 'one terrifying problem'],
  [39.60, 'The entire deal'],
  [40.48, 'was FAKE'],
  [41.52, 'Lustig took the money'],
  [42.72, 'and disappeared'],
  [44.00, 'And the businessman'],
  [44.88, 'was reportedly too'],
  [45.84, 'embarrassed to report'],
  [46.88, 'the scam'],
  [48.24, 'But here\'s the craziest'],
  [49.44, 'part'],
  [49.92, 'Lustig was so confident'],
  [51.44, 'that he returned'],
  [52.24, 'to Paris and tried'],
  [53.52, 'to sell the Eiffel'],
  [54.48, 'Tower AGAIN'],
  [56.00, 'And yes'],
  [56.64, 'this is a real'],
  [57.36, 'historical story', 58.93],
];
export const DURATION = 59.13;
export const FADES = [];

// ============ 1 (hook) and 18 (loop): Lustig hands the forged deed to Poisson under the tower ============
function deal(end) {
  return ({ makeStage }) => {
    const scene = champ(makeStage);
    const L = person(scene, 'lustig', end ? 11 : 1, [-0.3, 0, 0.1], 0.85), P = person(scene, 'poisson', end ? 17 : 7, [0.34, 0, 0.05], -0.95, { mirror: true });
    const D = take(L, 'r', 'paper', 0.21, 0.29, deedTex()); D.children.forEach(m => { m.rotation.set(0, PI / 2, PI); });   // the page faces the buyer and the camera, not the side
    const fL = faceAt(L, 'Idle_Talking_Loop', 0), fP = faceAt(P, 'Idle_Loop', 0);
    const mid = V((fL[0] + fP[0]) / 2 - 0.02, fL[1] - 0.4, 0.34), two = [(fL[0] + fP[0]) / 2, fL[1] - 0.12, 0.1];
    const c = camF(34);
    return { scene, camera: c, update(t, T) {
      const k = easeOut(range(t, 0, 0.7)), tip = mid.clone().add(V(-0.26 * (1 - k), 0.1 * (1 - k), -0.08 * (1 - k)));
      if (!end) {
        L.play(t, [{ at: 0, do: 'explain', face: 'smirk', look: P.face, armR: { tip, palm: [-0.35, 0, 1] } }, { at: 1.0, do: 'showman', face: 'grin', look: P.face, armR: { tip: mid, palm: [-0.35, 0, 1] } }, { at: 2.5, do: 'stand', face: 'mischief', look: c, armR: { tip: mid, palm: [-0.35, 0, 1] } }], { mood: 'joy', T, words: WORDS });
        P.play(t, [{ at: 0, do: 'awe', face: 'glee', look: D }, { at: 0.9, do: 'stand', face: 'happy', look: D, armL: { to: mid.clone().add(V(0.07, -0.02, 0)) } }, { at: 3.4, do: 'clap', face: 'laugh', look: D }], { mood: 'joy', T });
      } else {
        L.play(t, [{ at: 0, do: 'stand', face: 'grin', look: P.face, armR: { tip: mid, palm: [-0.35, 0, 1] } }, { at: 1.2, do: 'stand', face: 'smug', look: c, armR: { tip: mid, palm: [-0.35, 0, 1] } }, { at: 2.4, do: 'stand', face: 'mischief', look: c, armR: { tip: mid, palm: [-0.35, 0, 1] } }], { mood: 'joy', T, words: WORDS });
        P.play(t, [{ at: 0, do: 'clap', face: 'glee', look: D }, { at: 1.6, do: 'stand', face: 'laugh', look: L.face, armL: { to: mid.clone().add(V(0.07, -0.02, 0)) } }], { mood: 'joy', T });
      }
      L.M.pose('Idle_Talking_Loop', t); P.M.pose('Idle_Loop', t + 1.3);
      // the hook: five moving angles, a new picture every 0.85 s; the tower stands behind Lustig in all but the deed insert
      const d = D.getWorldPosition(W3()), up = (p, deg, z = 5) => [p[0], p[1] + Math.tan(deg * PI / 180) * z, p[2] - z];
      const A = u => { const p = [0.03, 1.0, 3.0 - 0.45 * easeOut(u / 0.85)]; return { pos: p, look: up(p, 17), fov: 40 }; };
      const SEG = end ? [[0, u => { const p = [0.03, 1.0, 3.25 - 0.25 * u / 3.3]; return { pos: p, look: up(p, 17), fov: 40 }; }]] : [[0, A],
        [0.85, u => ({ pos: [0.1 - 0.04 * u, fL[1] - 0.3, fL[2] + 1.35 - 0.16 * u], look: [fL[0] + 0.07, fL[1] + 0.17, fL[2]], fov: 38 })],
        [1.7, u => ({ pos: [d.x + 0.32 - 0.06 * u, d.y - 0.08, d.z + 0.56 - 0.1 * u], look: [d.x, d.y + 0.03, d.z], fov: 36 })],
        [2.55, u => ({ pos: [fL[0] + 0.06, fL[1] - 0.24, fL[2] + 0.74 - 0.12 * u], look: [fL[0], fL[1] + 0.01, fL[2]], fov: 38 })],
        [3.4, u => { const p = [0.1, 0.55 + 0.1 * u, 3.4 + 0.3 * u]; return { pos: p, look: up(p, 13), fov: 46 }; }]];
      let i = SEG.length - 1; while (i > 0 && t < SEG[i][0]) i--;
      const f = SEG[i][1](t - SEG[i][0]); if (c.fov !== f.fov) { c.fov = f.fov; c.updateProjectionMatrix(); } place(c, f.pos, f.look);
      return {};
    } };
  };
}
// ============ 2: And somehow, he got away with it. (café, coffee, the tower down the street) ============
function s2({ makeStage }) {
  const scene = street(makeStage, { at: CAFE }); cafeSpot(scene);
  const L = person(scene, 'lustig', 2, CAFE, 0.15); take(L, 'r', 'mug');
  const f = faceAt(L, 'Sitting_Idle_Loop', 0), c = camF(36);
  return { scene, camera: c, update(t, T) {
    L.play(t, [{ at: 0, do: 'relaxed', face: 'dreamy', look: 'away', armR: { tip: { on: 'mouth', off: [0, -0.005, 0.012] } } },
      { at: 0.9, do: 'relaxed', face: 'smug', look: c, armR: { to: V(f[0] - 0.22, f[1] - 0.48, f[2] + 0.3) } }, { at: 1.7, do: 'relaxed', face: 'laugh', look: c, armR: { to: V(f[0] - 0.22, f[1] - 0.5, f[2] + 0.3) } }], { mood: 'joy', T });
    L.M.pose('Sitting_Idle_Loop', t);
    follow(c, t, tt => moves.dolly(tt, { from: add(f, [0.55, 0.08, 1.7]), to: add(f, [0.32, 0.02, 1.15]), look: add(f, [0, -0.12, 0]), T: 2.4 }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 3a: In 1925, a con artist... (the street, the year in the sky) ============
const walkZ = (z0, v) => t => z0 + v * t;
function s3a({ makeStage }) {
  const scene = street(makeStage, { at: [-1.6, 1, -8], size: 8 });
  const z = walkZ(-17, 1.4), L = person(scene, 'lustig', 3, [-1.6, 0, z(0)], 0.05);
  const yr = bigText('1925', { h: 3.2 }); yr.position.set(0.4, 11, -40); scene.add(yr);
  const c = camF(36);
  return { scene, camera: c, update(t, T) {
    L.root.position.z = z(t); L.play(t, [{ at: 0, do: 'stand', face: 'smirk', look: 'away' }, { at: 1.1, do: 'stand', face: 'smug', look: c }], { T }); L.M.pose('Walk_Formal_Loop', t);
    follow(c, t, tt => ({ pos: [0.2, 4.6 - tt * 1.3, 6 - tt * 0.6], look: [-0.6, 3.2 + tt * 0.8, -30] }), { rig: 'heavy' });
    yr.lookAt(c.position); return {};
  } };
}
// ============ 3b: ...named Victor Lustig arrived in Paris. (walking toward us, name card) ============
function s3b({ makeStage }) {
  const scene = street(makeStage, { at: [-1.4, 1, -3] });
  const z = walkZ(-4.2, 1.3), L = person(scene, 'lustig', 4, [-1.4, 0, z(0)], 0);
  const f = faceAt(L, 'Walk_Formal_Loop'), c = camF(36);
  capText(c, scene, 'VICTOR LUSTIG', { y: 0.52, h: 0.15, font: '900 120px Arial Black, Arial' });
  return { scene, camera: c, update(t, T) {
    L.root.position.z = z(t);
    L.play(t, [{ at: 0, do: 'stand', face: 'smug', look: 'away' }, { at: 0.9, do: 'stand', face: 'grin', look: [-6, 4, z(t) - 2] }, { at: 1.7, do: 'stand', face: 'smirk', look: c }], { T });
    L.M.pose('Walk_Formal_Loop', t + 0.3);
    follow(c, t, tt => ({ pos: [-1.0, f[1] - 0.05, z(tt) + 1.9 - tt * 0.25], look: [-1.4, f[1] - 0.18, z(tt)] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 4a / 4b: He discovered that maintaining the Eiffel Tower was extremely expensive. (the morning paper) ============
function reading(insert) {
  return ({ makeStage }) => {
    const scene = street(makeStage, { at: CAFE }); const tb = cafeSpot(scene);
    const np = newspaper({ w: 0.32, h: 0.43 }); np.position.set(CAFE[0] + 0.06, 0.14 + 0.76, CAFE[2] + 0.4); np.rotation.y = 0.1; scene.add(np);
    const L = person(scene, 'lustig', insert ? 6 : 5, CAFE, 0);
    const f = faceAt(L, 'Sitting_Idle_Loop', 0), pp = np.position.toArray(), c = camF(insert ? 34 : 36);
    return { scene, camera: c, update(t, T) {
      const tap = V(pp[0] + 0.02, pp[1] + 0.02, pp[2] - 0.2 + Math.sin(t * 9) * 0.004);
      L.play(t, [{ at: 0, do: 'stand', face: 'confused', look: np, e: 0.6 }, { at: insert ? 0.6 : 1.0, do: 'stand', face: 'surprised', look: np, armL: { to: tap }, hands: 'point' }], { mood: 'calm', T });
      L.M.pose('Sitting_Idle_Loop', t + 2);
      if (insert) follow(c, t, tt => ({ pos: [pp[0] + 0.02, pp[1] + 1.2 - tt * 0.1, pp[2] + 0.22], look: [pp[0], pp[1], pp[2] - 0.02] }), { rig: 'tripod' });
      else follow(c, t, tt => moves.dolly(tt, { from: add(f, [0.5, 0.25, 1.35]), to: add(f, [0.4, 0.2, 1.15]), look: [f[0] + 0.03, f[1] - 0.2, f[2] + 0.15], T: 1.8 }), { rig: 'steadicam' });
      return {};
    } };
  };
}
// ============ 5: So he came up with an unbelievable plan. (to camera) ============
function s5({ makeStage }) {
  const scene = street(makeStage, { at: CAFE }); cafeSpot(scene);
  const L = person(scene, 'lustig', 8, CAFE, 0.1);
  const f = faceAt(L, 'Sitting_Talking_Loop'), c = camF(36);
  return { scene, camera: c, update(t, T) {
    L.play(t, [{ at: 0, do: 'think', face: 'mischief', look: 'away' }, { at: 0.8, do: 'eureka', face: 'eureka', look: c, speak: true }, { at: 1.9, do: 'explain', face: 'grin', look: c, speak: true }], { mood: 'joy', T, words: WORDS });
    L.M.pose('Sitting_Talking_Loop', t, t < 0.8 ? { k: 0.6 } : undefined);
    follow(c, t, tt => moves.dolly(tt, { from: add(f, [0.25, 0.02, 1.25]), to: add(f, [0.12, 0, 0.85]), look: add(f, [0, -0.1, 0]), T: 2.7 }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 6: He pretended to be a French government official. (the fake letterhead, in the suite) ============
function s6({ makeStage }) {
  const scene = hotel(makeStage); furnish(scene, []);
  const L = person(scene, 'lustig', 9, [1.2, 0, 0.6], -0.35); take(L, 'r', 'paper', 0.21, 0.29, letterTex());
  const f = faceAt(L, 'Idle_Talking_Loop', 0), c = camF(36);
  const show = V(f[0] - 0.12, f[1] - 0.22, f[2] + 0.38);
  return { scene, camera: c, update(t, T) {
    L.play(t, [{ at: 0, do: 'hipsProud', face: 'proud', look: 'away', armR: { tip: show.clone().add(V(0, -0.25, -0.1)), palm: [0, 0, 1] } }, { at: 0.9, do: 'stand', face: 'smug', look: c, armR: { tip: show, palm: [0, 0, 1] } }, { at: 1.9, do: 'stand', face: 'smirk', look: c, armR: { tip: show, palm: [0, 0, 1] } }], { mood: 'joy', T });
    L.M.pose('Idle_Talking_Loop', t);
    follow(c, t, tt => moves.dolly(tt, { from: add(f, [-0.55, -0.05, 1.6]), to: add(f, [-0.38, -0.1, 1.05]), look: add(f, [-0.05, -0.18, 0]), T: 2.6 }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 7a: Then he secretly invited several wealthy... (Poisson reads the invitation) ============
function s7a({ makeStage }) {
  const scene = street(makeStage, { at: [4.6, 1, 0], sunAt: 2.0 });
  const P = person(scene, 'poisson', 3, [4.6, 0.14, 0], -0.4); take(P, 'r', 'paper', 0.21, 0.29, letterTex());
  const f = faceAt(P, 'Idle_Loop', 0), c = camF(36), hold = V(f[0] - 0.24, f[1] - 0.2, f[2] + 0.3);
  return { scene, camera: c, update(t, T) {
    P.play(t, [{ at: 0, do: 'stand', face: 'surprised', look: 'down', armR: { tip: hold, dir: [0, 1, 0.3] } }, { at: 1.0, do: 'stand', face: 'worried', look: [f[0] + 3, f[1], f[2] - 2], armR: { tip: hold, dir: [0, 1, 0.3] } }, { at: 1.7, do: 'stand', face: 'glee', look: 'down', armR: { tip: hold, dir: [0, 1, 0.3] } }], { mood: 'tense', T });
    P.M.pose('Idle_Loop', t);
    follow(c, t, tt => moves.dolly(tt, { from: add(f, [-0.7, 0.0, 1.3]), to: add(f, [-0.5, -0.04, 1.0]), look: add(f, [0.05, -0.16, 0]), T: 2.5 }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 7b: ...scrap-metal dealers to a luxury hotel. (the suite, the dealers around the table) ============
function dealers(scene, seeds = [21, 22, 23]) {
  const P = person(scene, 'poisson', seeds[0], SEAT.P.slice(0, 3), SEAT.P[3]), D = person(scene, 'dealer', seeds[1], SEAT.D.slice(0, 3), SEAT.D[3]), Wt = person(scene, 'walt', seeds[2], SEAT.Wt.slice(0, 3), SEAT.Wt[3], { mirror: true });
  return { P, D, Wt };
}
function s7b({ makeStage }) {
  const scene = hotel(makeStage); furnish(scene);
  const { P, D, Wt } = dealers(scene), L = person(scene, 'lustig', 12, [1.42, 0, -0.55], -PI / 2 - 0.2);
  const c = camF(42); capText(c, scene, 'HÔTEL DE CRILLON', { y: 0.55, h: 0.11, font: '900 70px Georgia' });
  return { scene, camera: c, update(t, T) {
    P.play(t, [{ at: 0, do: 'relaxed', face: 'happy', look: L.face }, { at: 1.3, do: 'relaxed', face: 'awe', look: [0, 3.5, -3.8] }], { T });
    D.play(t, [{ at: 0, do: 'relaxed', face: 'confused', look: L.face }, { at: 1.6, do: 'relaxed', face: 'smirk', look: Wt.face }], { T });
    Wt.play(t, [{ at: 0, do: 'relaxed', face: 'neutral', look: [0, 1.6, -3.8] }, { at: 1.0, do: 'relaxed', face: 'annoyed', look: D.face }], { T });
    L.play(t, [{ at: 0, do: 'beckon', face: 'grin', look: P.face }, { at: 1.4, do: 'showman', face: 'smug', look: D.face }], { mood: 'joy', T });
    P.M.pose('Sitting_Idle_Loop', t); D.M.pose('Sitting_Idle_Loop', t + 1); Wt.M.pose('Sitting_Idle_Loop', t + 2); L.M.pose('Idle_Loop', t);
    follow(c, t, tt => ({ pos: [-3.4 + tt * 0.1, 2.7 - tt * 0.12, 4.2 - tt * 0.15], look: [0.1, 1.0, -0.8] }), { rig: 'heavy' });
    return {};
  } };
}
// ============ 8: He told them the government had decided to tear down the Eiffel Tower. ============
function s8({ makeStage }) {
  const scene = hotel(makeStage); furnish(scene);
  const { P, D, Wt } = dealers(scene, [24, 25, 26]), L = person(scene, 'lustig', 13, [1.55, 0, -0.5], -PI / 2);
  const f = faceAt(L, 'Idle_Talking_Loop'), c = camF(36);
  return { scene, camera: c, update(t, T) {
    L.play(t, [{ at: 0, do: 'explain', face: 'determined', look: D.face, speak: true }, { at: 1.6, do: 'pointAt', opt: { to: P.face }, face: 'tense', look: P.face, speak: true }], { mood: 'tense', T, words: WORDS });
    P.play(t, [{ at: 0, do: 'relaxed', face: 'neutral', look: L.face }, { at: 1.5, do: 'awe', face: 'dreamy', look: L.face }], { T });
    D.play(t, [{ at: 0, do: 'relaxed', face: 'neutral', look: L.face }, { at: 1.1, do: 'gasp', face: 'shock', look: L.face, e: 1.2 }], { T });
    Wt.play(t, [{ at: 0, do: 'relaxed', face: 'confused', look: L.face }, { at: 1.8, do: 'disbelief', face: 'disbelief', look: D.face }], { T });
    L.M.pose('Idle_Talking_Loop', t); P.M.pose('Sitting_Idle_Loop', t); D.M.pose('Sitting_Idle_Loop', t + 1); Wt.M.pose('Sitting_Idle_Loop', t + 2);
    follow(c, t, tt => moves.dolly(tt, { from: [-0.6, f[1] + 0.1, 0.9], to: [-0.35, f[1] + 0.02, 0.55], look: [f[0], f[1] - 0.1, f[2]], T: 3.4 }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 9: And was secretly selling it for scrap metal. (the tower, 7,000 tonnes) ============
function s9({ makeStage }) {
  const scene = champ(makeStage, { sunAt: 2.2 });
  const L = person(scene, 'lustig', 14, [-0.32, 0, 0.6], 0.25), f = faceAt(L, 'Idle_Loop', 0);
  const num = bigText('0 TONNES', { h: 5, font: '900 120px Arial Black, Arial' }); num.position.set(0.6, 25, -70); scene.add(num);
  const sub = bigText('SCRAP METAL', { h: 3, font: '900 120px Arial Black, Arial', color: '#ffd060' }); sub.position.set(0.6, 20.5, -70); scene.add(sub);
  const c = camF(36);
  return { scene, camera: c, update(t, T) {
    const k = easeOut(range(t, 0.2, 2.0)); num.userData.set(`${(Math.round(k * 70) * 100).toLocaleString('en-US')} TONNES`); sub.visible = t > 1.2;
    L.play(t, [{ at: 0, do: 'showman', face: 'grin', look: [0, 30, -95] }, { at: 1.4, do: 'pointUp', face: 'mischief', look: c }], { mood: 'joy', T });
    L.M.pose('Idle_Loop', t);
    follow(c, t, tt => ({ pos: [0.35 - tt * 0.08, 0.8 + tt * 0.05, 3.8 - tt * 0.1], look: [-0.1, f[1] + 0.35 + tt * 0.12, -6] }), { rig: 'heavy' });
    num.lookAt(c.position); sub.lookAt(c.position); return {};
  } };
}
// ============ 10: One businessman believed him. ============
function s10({ makeStage }) {
  const scene = hotel(makeStage); furnish(scene);
  const { P, D, Wt } = dealers(scene, [27, 28, 29]);
  const f = faceAt(P, 'Sitting_Idle_Loop', 0), c = camF(36);
  return { scene, camera: c, update(t, T) {
    P.play(t, [{ at: 0, do: 'relaxed', face: 'awe', look: [1.6, 1.55, -0.5] }, { at: 0.8, do: 'handToHeart', face: 'glee', look: [1.6, 1.55, -0.5] }], { mood: 'joy', T });
    D.play(t, [{ at: 0, do: 'relaxed', face: 'annoyed', look: P.face }], { T }); Wt.play(t, [{ at: 0, do: 'relaxed', face: 'confused', look: [1.6, 1.55, -0.5] }], { T });
    P.M.pose('Sitting_Idle_Loop', t); D.M.pose('Sitting_Idle_Loop', t + 1); Wt.M.pose('Sitting_Idle_Loop', t + 2);
    follow(c, t, tt => moves.dolly(tt, { from: add(f, [0.95, 0.05, 0.55]), to: add(f, [1.0, 0.05, 0.6]), look: add(f, [0, 0.0, 0]), T: 2 }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 11a / 11b: He handed over a large amount of money to buy the tower. (the briefcase of francs) ============
const CASEY = 0.787;
function s11a({ makeStage }) {
  const scene = hotel(makeStage); furnish(scene, ['P']);
  const P = person(scene, 'poisson', 31, SEAT.P.slice(0, 3), SEAT.P[3]);
  const B = briefcase(); B.position.set(-0.9, CASEY, -0.5); B.rotation.y = PI / 2; scene.add(B);
  const c = camF(34);
  return { scene, camera: c, update(t, T) {
    const x = -0.9 + 0.15 * range(t, 0.1, 0.55) + 1.1 * easeOut(range(t, 0.55, 1.4)); B.position.x = x; B.open(easeInOut(range(t, 0, 0.5)));
    const hL = { obj: B, off: [-0.13, 0.07, -0.18] }, hR = { obj: B, off: [0.13, 0.07, -0.18] };
    P.play(t, [{ at: 0, do: 'stand', face: 'determined', look: B, armL: { to: hL }, armR: { to: hR }, hands: 'flat' }, { at: 0.55, do: 'relaxed', face: 'glee', look: [1.6, 1.55, -0.5] }], { T });
    P.M.pose('Sitting_Idle_Loop', t);
    follow(c, t, tt => ({ pos: [-0.75 + tt * 0.35, 1.22, 0.8], look: [-1.0 + tt * 0.5, 0.95, -0.5] }), { rig: 'handheld' });
    return {};
  } };
}
function s11b({ makeStage }) {
  const scene = hotel(makeStage); furnish(scene, []);
  const L = person(scene, 'lustig', 15, [0.98, 0, -0.5], -PI / 2);
  const B = briefcase(); B.position.set(0.45, CASEY, -0.5); B.rotation.y = PI / 2; B.open(1); scene.add(B);
  const f = faceAt(L, 'Idle_Loop', 0), c = camF(36);
  return { scene, camera: c, update(t, T) {
    L.play(t, [{ at: 0, do: 'stand', face: 'surprised', look: B, armR: { to: { obj: B, off: [0.05, 0.08, 0.2] } }, hands: 'flat' }, { at: 0.7, do: 'stand', face: 'laugh', look: B, armR: { to: { obj: B, off: [0.05, 0.08, 0.2] } } }, { at: 1.2, do: 'stand', face: 'mischief', look: c }], { mood: 'joy', T });
    L.M.pose('Idle_Loop', t);
    follow(c, t, tt => moves.dolly(tt, { from: [f[0] - 1.5, f[1] - 0.05, f[2] + 0.35], to: [f[0] - 1.2, f[1] - 0.05, f[2] + 0.25], look: [f[0] - 0.15, f[1] - 0.17, f[2]], T: 1.6 }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 12: But there was one terrifying problem. (Lustig at the window turns to us) ============
function s12({ makeStage }) {
  const scene = hotel(makeStage, { sunAt: 0.3 }); furnish(scene, []);
  const L = person(scene, 'lustig', 16, [2.55, 0, -3.0], PI);
  const f = faceAt(L, 'Idle_Loop'), c = camF(36);
  return { scene, camera: c, update(t, T) {
    L.root.rotation.y = PI - (PI - 0.25) * easeInOut(range(t, 0.7, 1.5));
    L.play(t, [{ at: 0, do: 'stand', face: 'neutral', look: 'away' }, { at: 1.2, do: 'stand', face: 'mischief', look: c }, { at: 1.9, do: 'stand', face: 'smirk', look: c }], { mood: 'tense', T });
    L.M.pose('Idle_Loop', t + 0.5);
    follow(c, t, tt => moves.dolly(tt, { from: [f[0] - 0.35, f[1] - 0.05, f[2] + 2.2], to: [f[0] - 0.2, f[1] - 0.05, f[2] + 1.3], look: [f[0], f[1] - 0.12, f[2]], T: 2.5 }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 13: The entire deal was FAKE. (the stamp on the deed) ============
function s13({ makeStage }) {
  const scene = hotel(makeStage); furnish(scene, []);
  const d = deed({ w: 0.3, h: 0.41 }); d.position.set(0.3, 0.79, -0.4); d.rotation.y = 0.08; scene.add(d);
  const s = stamp('FAKE', { w: 0.28 }); s.position.set(0.3, 0.792, -0.38); s.rotation.y = 0.12; scene.add(s);
  const c = camF(34);
  return { scene, camera: c, update(t) {
    s.press(clamp(range(t, 0.2, 1.3)));
    follow(c, t, tt => ({ pos: [0.32, 1.86 - tt * 0.08, -0.12], look: [0.3, 0.79, -0.4] }), { rig: 'tripod' });
    return {};
  } };
}
// ============ 14: Lustig took the money and disappeared. (walking away down the street) ============
function s14({ makeStage }) {
  const scene = street(makeStage, { at: [-1.2, 1, -2], sunAt: 2.8 });
  const z = walkZ(0.8, -1.6), L = person(scene, 'lustig', 18, [-1.2, 0, z(0)], PI);
  take(L, 'r', 'briefcase');
  const c = camF(36);
  return { scene, camera: c, update(t, T) {
    L.root.position.z = z(t);
    L.play(t, [{ at: 0, do: 'stand', face: 'smirk', look: [-1.2, 1.5, -40] }, { at: 0.7, do: 'stand', face: 'mischief', look: c }, { at: 1.5, do: 'stand', face: 'smug', look: [-1.2, 1.5, -40] }], { T });
    L.M.pose('Walk_Loop', t);
    follow(c, t, tt => ({ pos: [-0.6, 1.5, 3.0], look: [-1.2, 1.1, z(tt)] }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 15a / 15b: And the businessman was reportedly too embarrassed to report the scam. (the police door) ============
const DOOR = [-6.96, 0.14, -6];
function police(makeStage) { const scene = street(makeStage, { at: [-6, 1, -6], sunAt: 2.0 }); const d = policeDoor(); d.position.set(...DOOR); d.rotation.y = PI / 2; scene.add(d); return scene; }
function s15a({ makeStage }) {
  const scene = police(makeStage);
  const P = person(scene, 'poisson', 33, [-6.55, 0.14, -6.05], -PI / 2 + 0.55);
  const f = faceAt(P, 'Idle_Loop', 0), c = camF(36), knock = V(-6.86, 1.42, -6.2);
  return { scene, camera: c, update(t, T) {
    P.play(t, [{ at: 0, do: 'stand', face: 'worried', look: [-6.9, 3.1, -6], armL: { to: knock }, hands: 'fist' }, { at: 1.1, do: 'wring', face: 'wince', look: 'down' }, { at: 1.7, do: 'rubNeck', face: 'regret', look: c }], { mood: 'sad', T });
    P.M.pose('Idle_Loop', t);
    follow(c, t, tt => moves.dolly(tt, { from: [f[0] + 0.15, f[1] + 0.05, f[2] + 1.6], to: [f[0] + 0.12, f[1] + 0.02, f[2] + 1.15], look: [f[0] + 0.02, f[1] - 0.05, f[2] - 0.1], T: 2.1 }), { rig: 'handheld' });
    return {};
  } };
}
function s15b({ makeStage }) {
  const scene = police(makeStage);
  const P = person(scene, 'poisson', 34, [-5.6, 0.14, -5.2], 0.5);
  const f = faceAt(P, 'Idle_Loop', 0), c = camF(36);
  return { scene, camera: c, update(t, T) {
    P.play(t, [{ at: 0, do: 'faceRub', face: 'regret', look: 'down' }, { at: 1.2, do: 'deflate', face: 'sad', look: 'down', e: 0.6 }], { mood: 'sad', T });
    P.M.pose('Idle_Loop', t + 1);
    follow(c, t, tt => moves.dolly(tt, { from: add(f, [0.35, 0.0, 0.9]), to: add(f, [0.25, -0.02, 0.95]), look: add(f, [0, -0.2, 0]), T: 2.1 }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 16: But here's the craziest part. (Lustig to camera, under the tower) ============
function s16({ makeStage }) {
  const scene = champ(makeStage, { sunAt: 2.8 });
  const L = person(scene, 'lustig', 19, [0, 0, 0], 0.1), f = faceAt(L, 'Idle_Talking_Loop'), c = camF(36);
  return { scene, camera: c, update(t, T) {
    L.play(t, [{ at: 0, do: 'coverMouth', face: 'mischief', look: c, speak: true }, { at: 0.8, do: 'nudge', face: 'glee', look: c, speak: true }], { mood: 'joy', T, words: WORDS });
    L.M.pose('Idle_Talking_Loop', t + 0.4);
    follow(c, t, tt => moves.dolly(tt, { from: add(f, [0.15, -0.1, 1.15]), to: add(f, [0.1, -0.08, 0.85]), look: add(f, [0, -0.08, 0]), T: 1.7 }), { rig: 'handheld' });
    return {};
  } };
}
// ============ 17a: Lustig was so confident that he returned to Paris... (striding back, low angle) ============
function s17a({ makeStage }) {
  const scene = street(makeStage, { at: [-1.0, 1, -3], sunAt: 2.2 });
  const z = walkZ(-3.6, 1.35), L = person(scene, 'lustig', 20, [-1.0, 0, z(0)], 0);
  const f = faceAt(L, 'Walk_Formal_Loop'), c = camF(36);
  return { scene, camera: c, update(t, T) {
    L.root.position.z = z(t);
    L.play(t, [{ at: 0, do: 'stand', face: 'proud', look: 'away' }, { at: 1.2, do: 'stand', face: 'smug', look: c }, { at: 2.0, do: 'stand', face: 'grin', look: c }], { mood: 'joy', T });
    L.M.pose('Walk_Formal_Loop', t + 0.6);
    follow(c, t, tt => ({ pos: [-0.55, 0.75, z(tt) + 2.3], look: [-1.0, f[1] + 0.35, z(tt) - 1] }), { rig: 'steadicam' });
    return {};
  } };
}
// ============ 17b: ...and tried to sell the Eiffel Tower AGAIN. (new dealers, one suspicious) ============
function s17b({ makeStage }) {
  const scene = hotel(makeStage); furnish(scene, ['D2', 'W2']);
  const D = person(scene, 'dealer', 41, SEAT.D2.slice(0, 3), 0.25), Wt = person(scene, 'walt', 42, SEAT.W2.slice(0, 3), 0.15, { mirror: true });
  const L = person(scene, 'lustig', 21, [1.4, 0, -0.4], -PI / 2 + 0.55); take(L, 'r', 'paper', 0.21, 0.29, deedTex());
  const f = faceAt(L, 'Idle_Talking_Loop', 0), c = camF(40), show = V(f[0] - 0.35, f[1] - 0.25, f[2] + 0.1);
  const ag = capText(c, scene, 'AGAIN!', { y: 0.5, h: 0.2 });
  return { scene, camera: c, update(t, T) {
    ag.visible = t > 2.4; ag.scale.setScalar(1 + 0.25 * Math.max(0, 1 - (t - 2.4) / 0.25));
    L.play(t, [{ at: 0, do: 'showman', face: 'grin', look: D.face, armR: { tip: show, palm: [0, 0, 1] } }, { at: 1.5, do: 'stand', face: 'smug', look: Wt.face, armR: { tip: show, palm: [0, 0, 1] } }], { mood: 'joy', T });
    D.play(t, [{ at: 0, do: 'relaxed', face: 'happy', look: L.face }, { at: 1.8, do: 'relaxed', face: 'glee', look: show }], { T });
    Wt.play(t, [{ at: 0, do: 'think', face: 'confused', look: L.face }, { at: 1.4, do: 'think', face: 'annoyed', look: c }, { at: 2.4, do: 'rubNeck', face: 'tense', look: 'away' }], { mood: 'tense', T });
    L.M.pose('Idle_Talking_Loop', t); D.M.pose('Sitting_Idle_Loop', t); Wt.M.pose('Sitting_Idle_Loop', t + 1.5);
    follow(c, t, tt => ({ pos: [0.35 + tt * 0.05, 1.75, 2.0 - tt * 0.15], look: [1.15, 1.3, -0.85] }), { rig: 'heavy' });
    return {};
  } };
}

export const SHOTS = [
  { start: 0.00, end: 4.68, build: lit(deal(false), 'paris'), hook: true },
  { start: 4.68, end: 7.08, build: lit(s2, 'paris') },
  { start: 7.08, end: 9.04, build: lit(s3a, 'paris'), in: 'whip' },
  { start: 9.04, end: 11.32, build: lit(s3b, 'paris') },
  { start: 11.32, end: 13.12, build: lit(reading(false), 'paris'), qaIgnore: ['text'] },
  { start: 13.12, end: 15.16, build: lit(reading(true), 'paris'), in: 'zoom', qaIgnore: ['faces', 'person1', 'text'] },
  { start: 15.16, end: 17.88, build: lit(s5, 'paris') },
  { start: 17.88, end: 20.52, build: lit(s6, 'suite') },
  { start: 20.52, end: 23.04, build: lit(s7a, 'paris') },
  { start: 23.04, end: 25.56, build: lit(s7b, 'suite'), in: 'whip' },
  { start: 25.56, end: 29.00, build: lit(s8, 'suite') },
  { start: 29.00, end: 31.96, build: lit(s9, 'paris') },
  { start: 31.96, end: 33.96, build: lit(s10, 'suite') },
  { start: 33.96, end: 35.40, build: lit(s11a, 'suite'), qaIgnore: ['person1'], ramp: [[0.2, 0.7, 0.45]] },
  { start: 35.40, end: 37.00, build: lit(s11b, 'suite') },
  { start: 37.00, end: 39.48, build: lit(s12, 'suite') },
  { start: 39.48, end: 41.40, build: lit(s13, 'suite'), in: 'glitch', impacts: [[0.65, 0.7]], qaIgnore: ['faces', 'text'] },
  { start: 41.40, end: 43.88, build: lit(s14, 'paris'), qaIgnore: ['faces'] },
  { start: 43.88, end: 46.00, build: lit(s15a, 'paris') },
  { start: 46.00, end: 48.12, build: lit(s15b, 'paris') },
  { start: 48.12, end: 49.80, build: lit(s16, 'paris') },
  { start: 49.80, end: 52.40, build: lit(s17a, 'paris'), in: 'whip' },
  { start: 52.40, end: 55.88, build: lit(s17b, 'suite') },
  { start: 55.88, end: DURATION + 1, build: lit(deal(true), 'paris'), loop: true },
];
