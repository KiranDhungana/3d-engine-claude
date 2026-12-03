import * as THREE from 'three';
import { V, cam, kf, range, easeOut, easeInOut, clamp, moves, move } from './anim.js';
import { LOOKS, lit, stage, studioFloor } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor } from './perform.js';
import { follow } from './operator.js';
import { loadWorld, useSky } from './world.js';
import { loadMotions, mocap } from './mocap.js';
import { loadModels } from './models.js';
import { take } from './grips.js';
import { depthSun } from './soft.js';
import { lampLight, haze } from './light.js';
import { dust, birds } from './dressing.js';
import { stamp, cage } from './things.js';
import { bigText } from './yama.js';
import { suite, newspaper } from './paris.js';
import { beach } from './beach.js';
import { rain, lake } from './cleveland.js';
import { WORDS } from './words.js';
import { LS, PARTS } from './lines.js';
import { bigWord, hall, bondOffice, brig, ride, pier, deckSet, jungle, shelter, rowboat, paradise, palm, chapterCard, mapSheet, noteStack, banknote, bond, book, coinStack, quill, inkwell, writingTable } from './poyais.js';

const CAST = await loadPeople('macgregor', 'settler', 'wife', 'kid', 'poisson', 'dealer', 'walt', 'lustig');
const MO = await loadMotions();
await loadModels(['painted_wooden_bench', 'dining_table', 'GothicCabinet_01', 'vintage_grandfather_clock_01', 'wooden_bookshelf_worn', 'ClassicConsole_01', 'vintage_oil_lamp', 'ornate_mirror_01', 'brass_candleholders', 'ArmChair_01', 'Chandelier_01', 'book_encyclopedia_set_01', 'treasure_chest', 'mantel_clock_01', 'WoodenChair_01', 'fancy_picture_frame_01']);
const W = await loadWorld({ skies: ['kloofendal_48d_partly_cloudy_puresky', 'potsdamer_platz', 'venice_sunset', 'lebombo'], surfaces: ['aerial_beach_01', 'wood_floor_deck', 'painted_plaster_wall', 'plastered_wall_02', 'red_brick_03', 'concrete_floor_02'] });
const PI = Math.PI, W3 = () => new THREE.Vector3(), add = (a, b) => a.map((x, i) => x + b[i]);
const camF = (f = 36) => { const c = cam(f); c.near = 0.03; c.far = 2500; c.updateProjectionMatrix(); return c; };
const give = (p, seed, o = {}) => { p.A = actor(p, { seed, ...o }); p.root.updateMatrixWorld(true); p.f0 = p.root.worldToLocal(p.face.getWorldPosition(W3())); p.play = (t, b, op) => p.A.play(t, b, op); p.M = mocap(p, MO); return p; };
const person = (scene, who, seed, pos, ry = 0, o) => { const p = give(makePerson(CAST[who]), seed, o); p.root.position.set(...pos); p.root.rotation.y = ry; scene.add(p.root); return p; };
const faceAt = (p, clip, t = 0, o) => { p.play(0, [{ at: 0, do: 'stand', face: 'neutral' }], {}); p.M.pose(clip, t, o); p.root.updateMatrixWorld(true); return p.face.getWorldPosition(W3()).toArray(); };
// a person's acting for a whole shot: beats + one mocap clip (or clip(t) -> [name, time])
const act = (p, t, T, beats, clip = 'Idle_Loop', mood) => { p.play(t, beats.length ? beats : [{ at: 0, do: 'relaxed', face: 'happy', look: 'away' }], { T, mood }); const k = typeof clip === 'function' ? clip(t) : [clip, t]; p.M.pose(k[0], k[1]); };
// camera: a dolly from `from` to `to` (both relative to the target point f), looking at f + lk; operator lag on top
const dolly = (c, t, T, f, from, to, lk = [0, -0.05, 0], rig = 'steadicam') => follow(c, t, tt => moves.dolly(tt, { from: add(f, from), to: add(f, to), look: add(f, lk), T: Math.max(2, T) }), { rig });

// ---------- looks for this story ----------
LOOKS.london = { stage: { ...LOOKS.field.stage, sunDir: [-10, 8, 4], sun: 1.8, sunColor: 0xffe0b8, hemi: 0.45, hemiSky: 0xd8c8b0, hemiGround: 0x5a4030, fog: null }, post: { grade: { tint: [1.08, 1.0, 0.88], sat: 0.92, contrast: 1.08, vignette: 0.55 }, ao: 1.0 } };
LOOKS.docks = { stage: { ...LOOKS.field.stage, sunDir: [-8, 9, 6], sun: 1.6, sunColor: 0xe8e4dc, hemi: 0.6, hemiSky: 0xb8c4cc, hemiGround: 0x5a5650, fog: [0xb8c0c4, 60, 400] }, post: { grade: { tint: [0.98, 1.0, 1.03], sat: 0.85, contrast: 1.06, vignette: 0.45 }, ao: 1.0 } };
LOOKS.tropic = { stage: { ...LOOKS.field.stage, sunDir: [-6, 12, 5], sun: 2.4, sunColor: 0xfff0d0, hemi: 0.6, hemiSky: 0xb4d0ec, hemiGround: 0x8a7a50, fog: [0xd8e4e8, 150, 900] }, post: { grade: { tint: [1.03, 1.0, 0.94], sat: 1.0, contrast: 1.06, vignette: 0.4 }, ao: 1.0 } };
LOOKS.dream = { stage: { ...LOOKS.field.stage, sunDir: [-10, 5, 6], sun: 3.2, sunColor: 0xffd890, hemi: 0.7, hemiSky: 0xffd8a8, hemiGround: 0x8a6a40, fog: [0xf0d8b0, 120, 700] }, post: { grade: { tint: [1.12, 1.02, 0.84], sat: 1.12, contrast: 1.04, vignette: 0.4 }, ao: 1.0, bloom: 0.5 } };
LOOKS.grim = { stage: { ...LOOKS.field.stage, sunDir: [-4, 10, 3], sun: 0.8, sunColor: 0xc8ccd0, hemi: 0.5, hemiSky: 0x8a949c, hemiGround: 0x3a3a34, fog: [0x7a848a, 30, 220] }, post: { grade: { tint: [0.92, 0.98, 1.02], sat: 0.6, contrast: 1.1, vignette: 0.6 }, ao: 1.0 } };
LOOKS.dusk = { stage: { ...LOOKS.field.stage, sunDir: [-12, 2.5, -8], sun: 1.8, sunColor: 0xff9a5a, hemi: 0.4, hemiSky: 0x6a6a8a, hemiGround: 0x3a2a24, fog: [0x8a6a6a, 80, 500] }, post: { grade: { tint: [1.06, 0.94, 0.9], sat: 0.85, contrast: 1.1, vignette: 0.6 }, ao: 1.0 } };
LOOKS.card = { stage: { ...LOOKS.field.stage, sunDir: [-2, 6, 8], sun: 1.6, sunColor: 0xffe4c0, hemi: 0.3, hemiSky: 0x40342a, hemiGround: 0x100c08, fog: null }, post: { grade: { tint: [1.05, 1.0, 0.9], sat: 0.95, contrast: 1.1, vignette: 0.8 }, ao: 0.6 } };

// ================= SETS (each builds a whole place; shots pick people and cameras) =================
// ----- the London hall: MacGregor at the map (M), investors on the front benches facing -z -----
const MPOS = [0.35, 0, -4.55], TABLE = [-1.2, 0, -4.3], TOP = 0.788;
const SEATS = { poisson: [-1.5, 0, -1.95], dealer: [-2.6, 0, -1.95], walt: [1.6, 0, -1.95], lustig: [2.7, 0, -0.6] };
function hallSet(makeStage, o = {}) {
  const scene = stage(makeStage, 10); depthSun(scene, { at: [0, 1, -3], size: 6 }); const H = hall(scene, W);
  useSky(scene, W.sky.lebombo, { sunAt: PI / 2 + 0.6, strength: 0.6 }); dust(scene, { box: [-5, 0.3, -6, 5, 4.5, 4], n: 260 });
  if (o.paris) for (const x of [-4.8, 4.8]) { const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 3.2), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: (() => { const c = document.createElement('canvas'); c.width = 96; c.height = 256; const x2 = c.getContext('2d'); ['#22398a', '#f4f0e8', '#c41e2a'].forEach((k, i) => { x2.fillStyle = k; x2.fillRect(i * 32, 0, 32, 256); }); const t2 = new THREE.CanvasTexture(c); t2.colorSpace = THREE.SRGBColorSpace; return t2; })() })); fl.position.set(x, 3.1, -5.6); scene.add(fl); }
  // the table's papers
  const P = {};
  P.map = mapSheet({ w: 0.86, h: 0.59 }); P.map.rotation.set(-PI / 2, 0, 0.05); P.map.position.set(TABLE[0] - 0.25, TOP + 0.006, TABLE[2] + 0.05); scene.add(P.map);
  P.notes = noteStack(14); P.notes.position.set(TABLE[0] + 0.55, TOP, TABLE[2] + 0.22); P.notes.rotation.y = -0.3; scene.add(P.notes);
  P.bond = bond({ w: 0.2 }); P.bond.rotation.set(-PI / 2, 0, -0.18); P.bond.position.set(TABLE[0] + 0.5, TOP + 0.004, TABLE[2] - 0.2); scene.add(P.bond);
  P.book = book({ open: o.bookOpen ? 1 : 0 }); P.book.position.set(TABLE[0] - 0.8, TOP, TABLE[2] - 0.12); P.book.rotation.y = 0.25; scene.add(P.book);
  P.coins = new THREE.Group(); [[0, 0, 12], [0.035, 0.02, 8], [-0.03, 0.03, 15]].forEach(([x, z, n], i) => { const s = coinStack(n, { seed: i + 2 }); s.position.set(x, 0, z); P.coins.add(s); }); P.coins.position.set(TABLE[0] + 0.25, TOP, TABLE[2] + 0.3); scene.add(P.coins);
  P.ink = inkwell(); P.ink.position.set(TABLE[0] - 0.75, TOP, TABLE[2] + 0.28); scene.add(P.ink); const q = quill(); q.position.set(TABLE[0] - 0.74, TOP + 0.04, TABLE[2] + 0.28); q.rotation.z = 0.4; scene.add(q);
  P.stamp = stamp('POYAIS', { w: 0.14 }); P.stamp.position.set(TABLE[0] + 0.5, TOP + 0.004, TABLE[2] - 0.2); scene.add(P.stamp);
  return { scene, H, P };
}
// ----- the bond office: counter along x at z 0 (customers at z > 0.6 facing -z, the clerk behind at z -0.8) -----
function officeSet(makeStage) { const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 1, 0.5], size: 5 }); bondOffice(scene, W); useSky(scene, W.sky.lebombo, { sunAt: PI / 2, strength: 0.6 }); dust(scene, { box: [-4, 0.3, -3, 4, 3.2, 3], n: 180 });
  const P = {}; P.bonds = new THREE.Group(); for (let i = 0; i < 6; i++) { const b = bond({ w: 0.2 }); b.rotation.set(-PI / 2, 0, (i - 3) * 0.08); b.position.set(i * 0.006, i * 0.0015, 0); P.bonds.add(b); } P.bonds.position.set(-0.3, 1.105, 0.15); scene.add(P.bonds);
  P.notes = noteStack(10, { seed: 9 }); P.notes.position.set(0.35, 1.1, 0.12); scene.add(P.notes);
  P.coins = coinStack(14); P.coins.position.set(0.15, 1.1, 0.25); scene.add(P.coins); P.coins2 = coinStack(9, { seed: 4 }); P.coins2.position.set(0.19, 1.1, 0.27); scene.add(P.coins2);
  return { scene, P };
}
// ----- the docks (grey London morning): pier top y 1.2 along x, the brig moored at z -8 -----
function dockSet(makeStage, o = {}) { const scene = stage(makeStage, 10); depthSun(scene, { at: [0, 1.2, 1.5], size: 8 }); pier(scene, W); useSky(scene, W.sky.potsdamer_platz, { sunAt: 2.2, show: true, blur: 0.02, strength: 0.9 });
  const ship = brig({ name: o.name || 'HONDURAS PACKET' }); ship.position.set(-2, 0, -6.4); scene.add(ship); (scene.userData.ticks ||= []).push(t => ride(ship, t, { at: [-2 + (o.leave ? Math.max(0, t - 1) * (o.leave) : 0), 0, -6.4], amp: 0.12, roll: 0.02 }));
  birds(scene, { n: 6, area: [-30, 14, -40, 30, -10] }); return { scene, ship };
}
// ----- on deck (bow +x; rails at z ±2.7; the family at the starboard rail z +2.3 looking out over +z) -----
function deckScene(makeStage, o = {}) { const scene = stage(makeStage, 10); depthSun(scene, { at: [0, 0.8, 1.6], size: 6 }); const D = deckSet(scene, W, { storm: o.storm });
  useSky(scene, W.sky.kloofendal_48d_partly_cloudy_puresky, { sunAt: o.sunAt ?? (o.sunset ? 3.0 : 2.0), show: true, blur: o.storm ? 0.04 : 0.02, strength: o.storm ? 0.55 : o.sunset ? 0.75 : 1 });
  if (o.coast) { const land = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12), new THREE.MeshStandardMaterial({ color: 0x3a5a2a, roughness: 1 })); land.scale.set(260, 9, 30); land.position.set(0, -4, 330); scene.add(land); const sand = new THREE.Mesh(new THREE.PlaneGeometry(520, 14), new THREE.MeshStandardMaterial({ color: 0xd8c8a0 })); sand.rotation.x = -PI / 2; sand.position.set(0, -2.2, 296); scene.add(sand); }
  if (o.storm) rain(scene, { n: 700, box: [-10, -2, -8, 10, 10, 10], v: 18, slant: -0.4, opacity: 0.35 });
  return { scene, D };
}
// ----- the brig at sea, seen from outside -----
function seaScene(makeStage, o = {}) { const scene = stage(makeStage, 12); depthSun(scene, { at: [0, 4, 0], size: 30 }); lake(scene, { at: [0, 0, 0], size: 900, amp: o.storm ? 1.0 : 0.45, color: o.storm ? 0x34464e : 0x2f5d72, seg: 160 });
  useSky(scene, W.sky.kloofendal_48d_partly_cloudy_puresky, { sunAt: o.sunAt ?? (o.sunset ? 3.0 : 2.2), show: true, blur: o.storm ? 0.04 : 0.01, strength: o.storm ? 0.55 : o.sunset ? 0.75 : 1 });
  const ship = brig({ name: o.name || 'HONDURAS PACKET' }); scene.add(ship); const v = o.speed ?? 2.2; (scene.userData.ticks ||= []).push(t => ride(ship, t, { at: [t * v, 0, 0], amp: o.storm ? 1.0 : 0.45, roll: o.storm ? 0.12 : 0.05 }));
  if (o.coast) { const land = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 12), new THREE.MeshStandardMaterial({ color: 0x3a5a2a, roughness: 1 })); land.scale.set(300, 14, 40); land.position.set(60, -5, -260); scene.add(land); }
  if (o.storm) rain(scene, { n: 900, box: [-30, 0, -20, 40, 30, 20], v: 20, slant: -0.4, opacity: 0.35 });
  birds(scene, { n: 5, area: [-30, 20, -40, 30, -10] }); return { scene, ship, v };
}
// ----- the Mosquito Coast: sand, sea toward -z (water line z -9), jungle from z 6 -----
function shoreSet(makeStage, o = {}) { const scene = stage(makeStage, 10); depthSun(scene, { at: o.at || [0, 1, 0], size: 7 }); const sand = beach(scene, { dunes: false, headland: true }); sand.material = W.surface('aerial_beach_01', { w: 500, h: 500, size: 5, tint: 0xc8b898 }); jungle(scene, { z: 6, seed: o.seed || 4 });
  useSky(scene, W.sky.kloofendal_48d_partly_cloudy_puresky, { sunAt: o.sunAt ?? (o.mood === 'dusk' ? 3.0 : 2.3), show: true, blur: o.mood === 'grim' ? 0.04 : 0.01, strength: o.mood === 'grim' ? 0.55 : o.mood === 'dusk' ? 0.7 : 1 });
  if (o.rain) rain(scene, { n: 900, box: [-10, 0, -10, 10, 10, 8], v: 18, slant: -0.3, opacity: 0.3 });
  if (o.camp) { [[-3.5, 3.2, 0.2], [0.8, 3.8, -0.15], [4.6, 3.0, 0.3]].forEach(([x, z, r], i) => { const s = shelter({ seed: i + 1 }); s.position.set(x, 0, z); s.rotation.y = r; scene.add(s); }); }
  if (o.crates) { const m = new THREE.MeshStandardMaterial({ color: 0x8a6a44, roughness: 0.85 }); [[-3.6, -1.2, 0.6], [-2.9, -1.6, 0.5], [-3.3, -1.4, 0.45, 0.6]].forEach(([x, z, s, y = 0]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), m); b.position.set(x, s / 2 + y, z); b.castShadow = b.receiveShadow = true; scene.add(b); }); }
  if (o.seats) { const m = new THREE.MeshStandardMaterial({ color: 0x8a6a44, roughness: 0.85 }); for (const [x, z] of o.seats) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.45), m); b.position.set(x, 0.21, z); b.castShadow = b.receiveShadow = true; scene.add(b); } }
  if (o.boat) { const b = rowboat(); b.position.set(o.boat[0], 0.05, o.boat[1]); b.rotation.y = o.boat[2] ?? 0.4; scene.add(b); }
  let ship = null; if (o.ship) { ship = brig({ name: o.ship }); scene.add(ship); (scene.userData.ticks ||= []).push(t => ride(ship, t, { at: [o.shipX ?? 10, 0, o.shipZ ?? -70], amp: 0.3 })); }
  birds(scene, { n: 6, area: [-30, 14, -40, 30, -10] }); return { scene, ship };
}
// ----- the dream: Poyais as MacGregor sold it (golden city on a hill above a harbour, ships) -----
function dreamSet(makeStage) { const scene = stage(makeStage, 12); depthSun(scene, { at: [0, 4, -10], size: 40 }); const city = paradise(); city.position.set(0, 0, -40); scene.add(city);
  lake(scene, { at: [0, 0, 0], size: 600, amp: 0.25, color: 0x3a8a9a, seg: 120 }); useSky(scene, W.sky.venice_sunset, { sunAt: 2.6, show: true, blur: 0.01 });
  [[-14, -22], [12, -26]].forEach(([x, z], i) => { const s = brig({ name: 'POYAIS', seed: i }); s.scale.setScalar(0.6); scene.add(s); (scene.userData.ticks ||= []).push(t => ride(s, t, { at: [x + t * 0.4, 0, z], amp: 0.2 })); });
  for (let i = 0; i < 8; i++) { const p = palm({ h: 7 + (i % 3) * 2, seed: i + 30 }); p.position.set(-30 + i * 8.5, 1.5, -30 + (i % 2) * 3); scene.add(p); }
  birds(scene, { n: 9, area: [-40, 20, -60, 40, -20] }); return { scene };
}
// ----- the teal studio (explainers, numbers) -----
function studioSet(makeStage, o = {}) { const scene = stage(makeStage, 8); studioFloor(scene, o.color || 'teal'); depthSun(scene, { at: [0, 1, 0], size: 4 }); return { scene }; }
const num = (scene, text, pos, h = 0.8, o = {}) => { const m = bigWord(text, { h: h * 0.75, ...o }); m.position.set(...pos); scene.add(m); return m; };

// ================= SHOT TEMPLATES =================
// o.mac: MacGregor's beats [[at, do, face, look?]], o.clip, o.cam (see each), o.T (passed by the runner)
const beatsOf = (list, look) => list.map(([at, d, face, lk, x = {}]) => ({ at, do: d, face, look: lk ?? look, ...x }));

function hallShot(o = {}) { return ({ makeStage }) => {
  const { scene, H, P } = hallSet(makeStage, o);
  const M = person(scene, 'macgregor', 1, o.mpos || MPOS, o.mry ?? 0); const mf = faceAt(M, o.clip || 'Idle_Talking_Loop', 0);
  const inv = {}; for (const [k, s] of Object.entries(SEATS)) { if (o.noInv) break; inv[k] = person(scene, k, 3 + k.length, s, PI); }
  const fF = Object.fromEntries(Object.entries(inv).map(([k, p]) => [k, faceAt(p, 'Sitting_Idle_Loop', 0)]));
  const c = camF(o.fov || 34);
  return { scene, camera: c, update(t, T) {
    act(M, t, T, beatsOf(o.mac || [[0, 'explain', 'smug']], c), o.clip || 'Idle_Talking_Loop', o.mood || 'joy');
    const IB = o.inv || { poisson: [[0, 'relaxed', 'awe', M.face]], dealer: [[0, 'think', 'confused', M.face]], walt: [[0, 'relaxed', 'happy', M.face]], lustig: [[0, 'relaxed', 'surprised', M.face]] };
    for (const [k, p] of Object.entries(inv)) act(p, t, T, beatsOf(IB[k] || [[0, 'relaxed', 'neutral', M.face]]), (o.invClip || {})[k] || 'Sitting_Idle_Loop');
    const v = o.cam || 'mac', tgt = o.tgt ? fF[o.tgt] : mf;
    if (v === 'hook') { const m = moves.reframe(t, { target: mf, every: 1.0, angles: [{ dir: [0.35, 0.05, 1], dist: 1.0 }, { dir: [-0.6, -0.25, 1], dist: 2.6, target: add(mf, [0, -0.2, 0]) }, { dir: [0.9, 0.1, 0.6], dist: 1.3 }, { dir: [0.1, 0.4, 1], dist: 3.6, target: [0.2, 2.4, -5] }, { dir: [-0.3, 0, 1], dist: 0.85 }] }); move(c, m); return { dof: m.dof }; }
    if (v === 'wide') dolly(c, t, T, [0, 2.2, -4.5], [0.6, 0.6, 9.8], [0.2, 0.3, 8.2], [0, -0.1, 0], 'heavy');
    else if (v === 'mac') dolly(c, t, T, mf, [0.55, 0.06, 1.5], [0.3, 0.02, 1.05]);
    else if (v === 'macL') dolly(c, t, T, mf, [-0.7, 0.0, 1.3], [-0.45, -0.02, 1.0]);
    else if (v === 'low') dolly(c, t, T, mf, [0.7, -0.75, 1.9], [0.45, -0.7, 1.45], [0, 0.15, 0], 'heavy');
    else if (v === 'crowd') dolly(c, t, T, tgt || fF.poisson, [-0.5, 0.05, -1.4], [-0.3, 0.02, -1.0]);
    else if (v === 'crowdW') dolly(c, t, T, [0, 1.2, -1.6], [0.8, 0.4, -3.2], [0.4, 0.3, -2.6], [0, -0.1, 0], 'heavy');
    else if (v === 'ots') dolly(c, t, T, fF.poisson, [-0.25, 0.22, 0.75], [-0.18, 0.18, 0.55], add([mf[0] - fF.poisson[0], mf[1] - fF.poisson[1], mf[2] - fF.poisson[2]], [0, -0.2, 0]));
    else if (v === 'map') follow(c, t, tt => moves.dolly(tt, { from: [0.1, 2.7, -1.2], to: o.mapTo || [0.32, 2.85, -4.0], look: o.mapLook || [0.32, 2.85, -5.84], T: Math.max(2, T) }), { rig: 'heavy' });
    return {};
  } };
}; }
// a close look at the table's papers. o.focus: map notes bond book coins stamp all; MacGregor's hand reaches the focus when o.hand
const FOC = { map: [TABLE[0] - 0.25, TOP, TABLE[2] + 0.05], notes: [TABLE[0] + 0.55, TOP, TABLE[2] + 0.22], bond: [TABLE[0] + 0.5, TOP, TABLE[2] - 0.2], book: [TABLE[0] - 0.8, TOP, TABLE[2] - 0.12], coins: [TABLE[0] + 0.25, TOP, TABLE[2] + 0.3], all: [TABLE[0], TOP, TABLE[2]] };
function deskShot(o = {}) { return ({ makeStage }) => {
  const { scene, P } = hallSet(makeStage, { bookOpen: o.focus === 'book' });
  const M = person(scene, 'macgregor', 2, [TABLE[0] + (o.mx ?? 0.1), 0, TABLE[2] - 0.72], 0); const f = FOC[o.focus || 'all'], c = camF(o.fov || 32);
  if (o.stamp) { P.stamp.visible = true; } else P.stamp.visible = false;
  return { scene, camera: c, update(t, T) {
    const reach = o.hand ? { armR: { to: V(f[0], f[1] + 0.06, f[2]) } } : {};
    act(M, t, T, [{ at: 0, do: 'relaxed', face: o.face || 'smug', look: V(...f), ...reach }, ...(o.beats || [])], o.clip || 'Idle_Loop');
    if (o.stamp) P.stamp.press(clamp((t - o.stamp) / 0.9));
    if (o.focus === 'all') follow(c, t, tt => ({ pos: [f[0] + 0.15 - tt * 0.04, f[1] + 1.6 - tt * 0.08, f[2] + 0.5], look: [f[0], f[1], f[2] - 0.05] }), { rig: 'tripod' });
    else { const d = o.dir || [0.25, 0.75, 0.7], m = moves.macro(t, { target: f, dir: d, dist: o.dist || 0.6, push: 0.05, fov: o.fov || 30 }); follow(c, t, tt => moves.macro(tt, { target: f, dir: d, dist: o.dist || 0.6, push: 0.05, fov: o.fov || 30 }), { rig: 'tripod' }); return { dof: m.dof }; }
    return {};
  } };
}; }
// the bond office: o.who at the counter (customers), the clerk behind; o.queue shows the line behind
function officeShot(o = {}) { return ({ makeStage }) => {
  const { scene, P } = officeSet(makeStage);
  const K = person(scene, 'lustig', 5, [0.1, 0, -0.75], 0);
  const front = o.front || ['settler', 'wife'], Q = front.map((k, i) => person(scene, k, 11 + i, [-0.35 + i * 0.7, 0, 0.95], PI + (i ? -0.15 : 0.15)));
  const back = o.queue ? (o.queue === true ? ['walt', 'poisson', 'dealer', 'kid'] : o.queue).map((k, i) => person(scene, k, 21 + i, [-1.6 + (i % 2) * 0.5, 0, 2.0 + i * 0.75], PI + 0.3)) : [];
  const kf0 = faceAt(K, 'Idle_Talking_Loop', 0), qf = Q.map(p => faceAt(p, 'Idle_Loop', 0)), c = camF(34);
  return { scene, camera: c, update(t, T) {
    act(K, t, T, beatsOf(o.clerk || [[0, 'explain', 'smug', Q[0].face]]), o.clip || 'Idle_Talking_Loop');
    Q.forEach((p, i) => act(p, t, T, beatsOf((o.q || [])[i] || [[0, 'relaxed', i ? 'happy' : 'dreamy', K.face]]), 'Idle_Loop'));
    back.forEach((p, i) => act(p, t, T, beatsOf([[0, 'relaxed', ['happy', 'awe', 'smug', 'surprised'][i % 4], K.face]]), 'Idle_Loop'));
    const v = o.cam || 'side';
    if (v === 'side') dolly(c, t, T, [0, 1.45, 0.1], [2.6, 0.15, 1.8], [2.0, 0.1, 1.4], [0, -0.1, 0]);
    else if (v === 'clerk') dolly(c, t, T, kf0, [0.45, 0.04, 1.25], [0.25, 0.02, 0.95]);
    else if (v === 'cust') { const f = qf[o.i || 0]; dolly(c, t, T, f, [-0.35, 0.04, -1.2], [-0.2, 0.02, -0.9]); }
    else if (v === 'queue') dolly(c, t, T, [-0.8, 1.4, 1.8], [3.4, 0.5, 3.2], [2.6, 0.3, 2.4], [0, -0.1, 0], 'heavy');
    else if (v === 'counter') { const m = moves.macro(t, { target: [0.2, 1.1, 0.2], dir: [0.2, 0.8, 0.8], dist: 0.75, push: 0.06 }); follow(c, t, tt => moves.macro(tt, { target: [0.2, 1.1, 0.2], dir: [0.2, 0.8, 0.8], dist: 0.75, push: 0.06 }), { rig: 'tripod' }); return { dof: m.dof }; }
    return {};
  } };
}; }
// the docks: the family (or MacGregor) walking along the pier toward the ship; o.who list, o.walk speed (m/s), o.x0
function dockShot(o = {}) { return ({ makeStage }) => {
  const { scene } = dockSet(makeStage, o); const who = o.who || ['settler', 'wife', 'kid'], x0 = o.x0 ?? -7, v = o.walk ?? 1.1, y = 1.2;
  const P = who.map((k, i) => person(scene, k, 31 + i, [x0 - i * 0.9, y, 1.4 + (i % 2) * 0.55], PI / 2));
  const fy = faceAt(P[0], 'Walk_Loop', 0)[1], c = camF(o.fov || 36), X = tt => x0 + tt * v;
  return { scene, camera: c, update(t, T) {
    P.forEach((p, i) => { p.root.position.x = X(t) - i * 0.9; act(p, t, T, beatsOf((o.beats || [])[i] || [[0, 'stand', i === 2 ? 'happy' : 'dreamy', 'away']]), v ? (i === 2 ? 'Jog_Fwd_Loop' : 'Walk_Loop') : 'Idle_Loop'); });
    const v2 = o.cam || 'side';
    if (v2 === 'side') follow(c, t, tt => ({ pos: [X(tt) + 1.2, fy + 0.2, 1.4 + 4.6], look: [X(tt) - 0.3, fy - 0.15, 1.4] }), { rig: 'steadicam' });
    else if (v2 === 'wide') follow(c, t, tt => ({ pos: [12 - tt * 0.4, 5.5, 9.5], look: [-1, 4, -5] }), { rig: 'heavy' });
    else if (v2 === 'front') follow(c, t, tt => ({ pos: [X(tt) + 2.6, fy + 0.05, 1.8], look: [X(tt), fy - 0.05, 1.6] }), { rig: 'handheld' });
    else if (v2 === 'ship') follow(c, t, tt => ({ pos: [9 - tt * 0.3, 2.2 + tt * 0.25, 7], look: [-2, 7 + tt * 0.4, -6.4] }), { rig: 'heavy' });
    return {};
  } };
}; }
// on deck: the family at the starboard rail; o.cam: rail (behind them, the sea) | faces (from outboard) | wide | kid | pov (over them to the coast)
function deckShot(o = {}) { return ({ makeStage }) => {
  const { scene } = deckScene(makeStage, o); const who = o.who || ['settler', 'wife', 'kid'];
  const pos = [[-0.3, 0, 2.15], [0.4, 0, 2.15], [1.05, 0, 2.2]], P = who.map((k, i) => person(scene, k, 41 + i, pos[i], o.facing ?? 0));
  const ff = P.map(p => faceAt(p, 'Idle_Loop', 0)), c = camF(o.fov || 34), big = o.text ? num(scene, o.text, [2, 7.5, 12], 3) : null;
  return { scene, camera: c, update(t, T) {
    if (big) big.lookAt(c.position);
    P.forEach((p, i) => act(p, t, T, beatsOf((o.beats || [])[i] || [[0, 'relaxed', ['dreamy', 'happy', 'glee'][i], 'away']]), (o.clips || [])[i] || 'Idle_Loop', o.mood));
    const v = o.cam || 'rail', roll = Math.sin(t * 0.55 + 1) * (o.storm ? 0.05 : 0.018), mid = add(ff[0], [0.6, 0, 0]);
    if (v === 'rail') follow(c, t, tt => ({ pos: [mid[0] - 0.3, mid[1] + 0.25 + Math.sin(tt * 0.8) * 0.06, mid[2] - 2.6 + tt * 0.08], look: [mid[0] + 0.2, mid[1] - 0.1, mid[2] + 4] }), { rig: 'handheld' });
    else if (v === 'faces') follow(c, t, tt => ({ pos: [mid[0] + 0.7 - tt * 0.05, mid[1] + 0.05 + Math.sin(tt * 0.8) * 0.05, mid[2] + 1.9], look: [mid[0] + 0.05, mid[1] - 0.08, mid[2]] }), { rig: 'handheld' });
    else if (v === 'wide') follow(c, t, tt => ({ pos: [-6.5 + tt * 0.15, 3.2 + Math.sin(tt * 0.8) * 0.1, -1.5], look: [1, 1.2, 1.6] }), { rig: 'heavy' });
    else if (v === 'one') { const f = ff[o.i ?? 2]; follow(c, t, tt => ({ pos: [f[0] + 0.35, f[1] + 0.02 + Math.sin(tt * 0.8) * 0.04, f[2] + 0.95 - tt * 0.03], look: [f[0], f[1] - 0.03, f[2]] }), { rig: 'handheld' }); }
    else if (v === 'pov') follow(c, t, tt => ({ pos: [mid[0] - 0.1, mid[1] + 0.35, mid[2] - 1.3 + tt * 0.12], look: [mid[0] + 2, mid[1] - 1.5, 300] }), { rig: 'steadicam' });
    c.rotateZ(roll); return {};
  } };
}; }
// the ship at sea from outside. o.cam: side | aerial | stern | low | chase
function seaShot(o = {}) { return ({ makeStage }) => {
  const { scene, v } = seaScene(makeStage, o); const c = camF(o.fov || 38); const extra = o.text ? num(scene, o.text, [0, 15, -6], o.textH || 3.5) : null;
  return { scene, camera: c, update(t, T) {
    const X = tt => tt * v, w = o.cam || 'side';
    if (w === 'side') follow(c, t, tt => ({ pos: [X(tt) + 8, 4, 32], look: [X(tt) + 1, 7, 0] }), { rig: 'heavy' });
    else if (w === 'aerial') follow(c, t, tt => moves.orbit(tt, { target: [X(tt), 6, 0], r: 60, h: 30, a0: 0.6, a1: 0.9, T: Math.max(2, T) }), { rig: 'heavy' });
    else if (w === 'stern') follow(c, t, tt => ({ pos: [X(tt) - 19, 2.6, 4.5 - tt * 0.15], look: [X(tt) - 12.3, 1.4, 0] }), { rig: 'steadicam' });
    else if (w === 'low') follow(c, t, tt => ({ pos: [X(tt) + 34, 0.9, -12], look: [X(tt), 5, 0] }), { rig: 'handheld' });
    else if (w === 'chase') follow(c, t, tt => ({ pos: [X(tt) - 45, 12, 28], look: [X(tt) + 10, 6, -10] }), { rig: 'heavy' });
    if (extra) extra.position.set(X(t) + 2, 15, -6), extra.lookAt(c.position);
    return {};
  } };
}; }
// the coast. o.who people at o.pos (default a group near the origin), o.clips, o.beats; o.cam: wide | group | one | sea | jungle | aerial | low
function shoreShot(o = {}) { return ({ makeStage }) => {
  const { scene, ship } = shoreSet(makeStage, o); const who = o.who || [];
  const pos = o.pos || [[-0.5, 0, 0], [0.3, 0, 0.3], [1.0, 0, -0.1]], ry = o.ry || [PI, PI + 0.3, PI - 0.2];
  const P = who.map((k, i) => person(scene, k, 51 + i, pos[i], ry[i] ?? PI)); const ff = P.map((p, i) => faceAt(p, (o.clips || [])[i] || 'Idle_Loop', 0));
  const c = camF(o.fov || 36), big = o.text ? num(scene, o.text, o.textAt || [0, 7, -30], o.textH || 3, o.textStyle || {}) : null;
  return { scene, camera: c, update(t, T) {
    P.forEach((p, i) => { if (o.walk && o.walk[i]) { const [vx, vz] = o.walk[i]; p.root.position.set(pos[i][0] + vx * t, 0, pos[i][2] + vz * t); } act(p, t, T, beatsOf((o.beats || [])[i] || [[0, 'relaxed', 'worried', 'away']]), (o.clips || [])[i] || 'Idle_Loop', o.mood === 'grim' ? 'sad' : o.mood === 'dusk' ? 'sad' : 'tense'); });
    const w = o.cam || 'wide', g = ff.length ? [0, 1, 2].map(k => ff.reduce((a, f) => a + f[k], 0) / ff.length) : [0, 1.5, 0], i0 = ff[o.i ?? 0] || g;
    if (w === 'wide') follow(c, t, tt => ({ pos: [4 - tt * 0.25, 2.2, -7.5], look: [-1, 1.8, 8] }), { rig: 'heavy' });
    else if (w === 'group') dolly(c, t, T, g, [0.9, 0.05, -2.8], [0.6, 0.0, -2.1]);
    else if (w === 'one') dolly(c, t, T, i0, o.from || [0.35, 0.03, -1.1], o.to || [0.22, 0.01, -0.8]);
    else if (w === 'back') dolly(c, t, T, g, [0.4, 0.25, 2.6], [0.3, 0.2, 2.0], [0, -0.4, -6]);
    else if (w === 'sea') follow(c, t, tt => ({ pos: [-2 + tt * 0.3, 1.7, 3.5], look: [6, 1.2, -60] }), { rig: 'steadicam' });
    else if (w === 'jungle') follow(c, t, tt => ({ pos: [-5 + tt * 0.6, 1.6, -4], look: [-3 + tt * 0.6, 2.4, 10] }), { rig: 'steadicam' });
    else if (w === 'aerial') follow(c, t, tt => moves.orbit(tt, { target: [0, 2, 5], r: 34, h: 13, a0: PI - 0.55, a1: PI - 0.25, T: Math.max(2, T) }), { rig: 'heavy' });
    else if (w === 'low') follow(c, t, tt => ({ pos: [-3 + tt * 0.2, 0.35, -5.5], look: [1, 1.3, 2] }), { rig: 'handheld' });
    else if (w === 'camp') follow(c, t, tt => ({ pos: [2.5 - tt * 0.3, 1.7, -3.2], look: [0, 1.0, 3.4] }), { rig: 'steadicam' });
    if (big) big.lookAt(c.position);
    return {};
  } };
}; }
// the dream city; o.cam: harbour | rise | over (over MacGregor's shoulder, when o.mac)
function dreamShot(o = {}) { return ({ makeStage }) => {
  const { scene } = dreamSet(makeStage); const c = camF(o.fov || 38);
  const fam = o.family ? ['settler', 'wife', 'kid'].map((k, i) => person(scene, k, 61 + i, [-0.6 + i * 0.6, 0.2, 6], PI)) : [];
  if (fam.length) { const deck = new THREE.Mesh(new THREE.BoxGeometry(6, 0.4, 3), new THREE.MeshStandardMaterial({ color: 0xc8b48a, roughness: 0.9 })); deck.position.set(0, 0, 6.3); scene.add(deck); }
  return { scene, camera: c, update(t, T) {
    fam.forEach((p, i) => act(p, t, T, beatsOf([[0, i === 2 ? 'pointUp' : 'awe', ['awe', 'happy', 'glee'][i], V(0, 12, -50)]]), 'Idle_Loop', 'awe'));
    const w = o.cam || 'harbour';
    if (w === 'harbour') follow(c, t, tt => ({ pos: [-8 + tt * 0.6, 3.5, 22 - tt * 0.5], look: [0, 9, -40] }), { rig: 'heavy' });
    else if (w === 'rise') follow(c, t, tt => moves.crane(tt, { target: [0, 10, -40], from: [6, -6, 50], to: [-4, 10, 36], T: Math.max(2, T) }), { rig: 'heavy' });
    else if (w === 'family') follow(c, t, tt => ({ pos: [1.8 - tt * 0.1, 1.9, 9.4], look: [0, 1.6, 0] }), { rig: 'steadicam' });
    return {};
  } };
}; }
// the studio: big words or numbers, optional prop or person. o.text [[text, pos, h]], o.prop: 'map' | 'notes' | 'house' | 'cage' | 'coins' | 'bond', o.who
function studioShot(o = {}) { return ({ makeStage }) => {
  const { scene } = studioSet(makeStage, o); const c = camF(o.fov || 34);
  const T0 = (o.text || []).map(([s, p, h = 0.5, st = {}]) => { const m = num(scene, s, p, h, st); return m; });
  let prop = null;
  if (o.prop === 'map') { prop = mapSheet({ w: 1.6, h: 1.1 }); prop.position.set(0, 1.25, -0.4); scene.add(prop); const e = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.5, 0.06), new THREE.MeshStandardMaterial({ color: 0x5a3a24 })); e.position.set(0, 0.75, -0.5); scene.add(e); }
  if (o.prop === 'notes') { prop = new THREE.Group(); for (let i = 0; i < 9; i++) { const n = banknote(1 + (i % 3) * 4, { w: 0.5 }); n.position.set((i % 3 - 1) * 0.55, 0.7 + Math.floor(i / 3) * 0.3, -0.2 - i * 0.01); n.rotation.z = (i % 2 - 0.5) * 0.2; prop.add(n); } scene.add(prop); }
  if (o.prop === 'bond') { prop = bond({ w: 0.8 }); prop.position.set(0, 1.0, -0.3); scene.add(prop); }
  if (o.prop === 'coins') { prop = new THREE.Group(); for (let i = 0; i < 7; i++) { const s = coinStack(20 + i * 6, { seed: i }); s.scale.setScalar(4); s.position.set((i - 3) * 0.16, 0, 0.1 + (i % 2) * 0.12); prop.add(s); } scene.add(prop); }
  if (o.prop === 'cage') { prop = cage({ w: 1.2, h: 2.2, d: 1.0 }); scene.add(prop); }
  if (o.prop === 'house') { prop = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0xf0e4d0, roughness: 0.7 }), r = new THREE.MeshStandardMaterial({ color: 0xa04a34 }); const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.7), m); b.position.y = 0.3; const roof = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.45, 4), r); roof.position.y = 0.82; roof.rotation.y = PI / 4; prop.add(b, roof); prop.traverse(x => { x.castShadow = x.receiveShadow = true; }); prop.position.set(0.9, 0.8, -0.2); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 0.8, 24), new THREE.MeshStandardMaterial({ color: 0xe8e0d0 })); st.position.set(0.9, 0.4, -0.2); scene.add(st); scene.add(prop); }
  const who = o.who || [], P = who.map((k, i) => person(scene, k, 71 + i, (o.pos || [[-0.5, 0, 0], [0.2, 0, 0.1], [0.8, 0, 0]])[i], (o.ry || [0.3, 0, -0.2])[i] ?? 0));
  const ff = P.map((p, i) => faceAt(p, (o.clips || [])[i] || 'Idle_Loop', 0));
  return { scene, camera: c, update(t, T) {
    P.forEach((p, i) => act(p, t, T, beatsOf((o.beats || [])[i] || [[0, 'relaxed', 'neutral', c]]), (o.clips || [])[i] || 'Idle_Loop'));
    T0.forEach((m, i) => { const s = o.textGrow ? easeOut(clamp(t / 0.5)) : 1; m.scale.setScalar(0.2 + 0.8 * s); });
    if (o.count) T0[o.count[0]].userData.set(o.count[1](t));
    if (o.prop === 'cage' && prop) prop.position.y = o.cageUp ? easeInOut(clamp((t - o.cageUp) / 1.2)) * 3 : 0;
    if (o.prop === 'house' && prop) prop.rotation.y = t * 0.4;
    if (o.prop === 'coins' && prop) prop.children.forEach((s, i) => s.scale.set(4, 4 * easeOut(clamp(t * 0.8 - i * 0.08)) + 0.01, 4));
    const w = o.cam || 'front', f = o.at || (ff[0] ? add(ff[0], [0.35, -0.25, 0]) : [0, 1.2, 0]);
    if (w === 'front') follow(c, t, tt => ({ pos: [f[0] + 0.5 - tt * 0.06, f[1] + 0.2, f[2] + (o.dist || 3.4) - tt * 0.15], look: f }), { rig: 'steadicam' });
    else if (w === 'orbit') follow(c, t, tt => moves.orbit(tt, { target: f, r: o.dist || 3.2, h: 0.4, a0: -0.35, a1: 0.25, T: Math.max(2, T) }), { rig: 'steadicam' });
    return {};
  } };
}; }
// a newspaper on the hall's table, the headline toward the lens
function newsShot(o = {}) { return ({ makeStage }) => {
  const { scene } = studioSet(makeStage, { color: 'orange' }); const tex = (() => { const c = document.createElement('canvas'); c.width = 900; c.height = 1200; const x = c.getContext('2d');
    x.fillStyle = '#e8e0cc'; x.fillRect(0, 0, 900, 1200); x.fillStyle = '#1a1a1a'; x.textAlign = 'center'; x.font = 'bold 64px Georgia, serif'; x.fillText('THE LONDON COURIER', 450, 105); x.fillRect(40, 140, 820, 6);
    x.font = 'bold 100px Georgia, serif'; ['POYAIS', 'SETTLERS', 'PERISH'].forEach((l, i) => x.fillText(l, 450, 290 + i * 110)); x.font = 'italic 40px Georgia, serif'; x.fillText('Survivors brought to Belize. No city found.', 450, 660);
    for (let i = 0; i < 12; i++) { x.fillStyle = '#7a7468'; for (const cx of [60, 470]) x.fillRect(cx, 720 + i * 36, 370, 12); }
    const t2 = new THREE.CanvasTexture(c); t2.colorSpace = THREE.SRGBColorSpace; return t2; })();
  const np = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, color: 0xcfcfcf, side: THREE.DoubleSide })); np.position.set(0, 1.0, 0); np.castShadow = true; scene.add(np);
  const c = camF(32);
  return { scene, camera: c, update(t) { np.rotation.set(-0.15 + Math.sin(t * 0.6) * 0.02, 0.2 - t * 0.04, 0.04); follow(c, t, tt => ({ pos: [0.1, 1.05, 2.6 - tt * 0.18], look: [0, 1.05, 0] }), { rig: 'tripod' }); return {}; } };
}; }
// MacGregor's last years: a warm room in Caracas, the year in the window light
function caracasShot(o = {}) { return ({ makeStage }) => {
  const scene = stage(makeStage, 8); depthSun(scene, { at: [0, 0.8, -0.8], size: 4 }); suite(scene, W, { tower: false }); useSky(scene, W.sky.venice_sunset, { sunAt: PI - 0.6, strength: 0.7 });
  const M = person(scene, 'macgregor', 9, [0.2, 0, -1.2], 0.3); const f = faceAt(M, 'Sitting_Idle_Loop', 0); const yr = num(scene, '1845', [-0.7, 2.1, -3.6], 0.45);
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.5), new THREE.MeshStandardMaterial({ color: 0x5a2a1a })); ch.position.set(0.2, 0.22, -1.25); scene.add(ch);
  const c = camF(34);
  return { scene, camera: c, update(t, T) { act(M, t, T, beatsOf([[0, 'relaxed', 'regret', 'away'], [2.4, 'relaxed', 'sad', 'down']]), 'Sitting_Idle_Loop'); dolly(c, t, T, f, [0.9, 0.2, 2.6], [0.6, 0.1, 1.8], [-0.3, -0.1, 0]); return {}; } };
}; }
// chapter card: parchment over a dark table, slow push
function cardShot(n, title) { return ({ makeStage }) => {
  const { scene } = studioSet(makeStage, { color: 'orange' }); const card = chapterCard(n, title); card.position.set(0, 1.3, 0); scene.add(card);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 1 })); back.position.set(0, 1.3, -0.6); scene.add(back);
  dust(scene, { box: [-1.6, 0.4, -0.4, 1.6, 2.2, 1.6], n: 120 }); const c = camF(30);
  return { scene, camera: c, update(t) { card.rotation.y = 0.08 - t * 0.03; follow(c, t, tt => ({ pos: [0.15 - tt * 0.04, 1.32, 3.4 - tt * 0.16], look: [0, 1.3, 0] }), { rig: 'tripod' }); return {}; } };
}; }

// ================= THE EDIT =================
// [first sentence, template, options, edit]  (a shot runs from its sentence's start to the next shot's)
const MAPC = [0.32, 2.85, -5.84], MAPV = V(...MAPC);
const HOOKMAC = [[0, 'showman', 'smug'], [1.0, 'pointAt', 'grin', null, { opt: { to: V(-1.1, 2.55, -4.35) } }], [2.0, 'explain', 'mischief'], [3.0, 'beckon', 'smug'], [4.0, 'showman', 'proud']];
const B = [
  // ---------------- INTRO ----------------
  [0, hallShot, { cam: 'hook', mac: HOOKMAC }, { hook: true }],
  [1, deskShot, { focus: 'map', hand: true, face: 'smug' }, { qaIgnore: ['no', 'faces', 'person1', 'person2', 'person3', 'person4', 'person5', 'person6', 'person7', 'person8'] }],
  [2, deskShot, { focus: 'notes', dir: [-0.3, 0.8, 0.6], dist: 0.5 }, { qaIgnore: ['no', 'faces', 'person1', 'person2', 'person3', 'person4', 'person5', 'person6', 'person7', 'person8'] }],
  [3, officeShot, { cam: 'clerk', clip: 'Yes', clerk: [[0, 'stand', 'smug']] }, { qaIgnore: ['person2', 'person3'] }],
  [4, hallShot, { cam: 'crowd', tgt: 'dealer', invClip: { poisson: 'Sitting_Talking_Loop', walt: 'Sitting_Talking_Loop' }, mac: [[0, 'showman', 'grin']], inv: { poisson: [[0, 'relaxed', 'awe']], dealer: [[0, 'clap', 'happy']], walt: [[0, 'relaxed', 'glee']], lustig: [[0, 'clap', 'grin']] } }, { qaIgnore: ['person2', 'person3', 'person4', 'person5'] }],
  [5, studioShot, { prop: 'map', cam: 'front', at: [0, 1.25, -0.4], dist: 2.6 }],
  [6, shoreShot, { cam: 'aerial' }, { in: 'glitch' }],
  [7, hallShot, { cam: 'crowd', tgt: 'poisson', inv: { poisson: [[0, 'awe', 'awe']], dealer: [[0, 'relaxed', 'happy']], walt: [[0, 'relaxed', 'dreamy']], lustig: [[0, 'relaxed', 'smug']] } }, { qaIgnore: ['person1', 'person3', 'person4', 'person5'] }],
  [8, dockShot, { cam: 'side' }, { in: 'whip' }],
  [9, seaShot, { cam: 'low', coast: true }],
  [10, shoreShot, { who: ['settler', 'wife', 'kid'], cam: 'group', boat: [-1, -9.5, 0.3], beats: [[[0, 'relaxed', 'confused', 'away'], [1.2, 'disbelief', 'shock']], [[0, 'relaxed', 'worried', 'away'], [1.0, 'handToHeart', 'scared']], [[0, 'relaxed', 'surprised', 'away']]] }],
  [11, shoreShot, { cam: 'jungle' }],
  [12, shoreShot, { cam: 'sea', who: ['settler'], pos: [[2, 0, -1]], ry: [PI + 0.6] }, { qaIgnore: ['person1'] }],
  [13, shoreShot, { cam: 'low' }],
  [14, shoreShot, { cam: 'aerial', who: ['settler', 'wife', 'kid'], boat: [-1, -9.5, 0.3] }],
  [15, shoreShot, { who: ['settler'], cam: 'one', mood: 'grim', rain: true, beats: [[[0, 'relaxed', 'grief', 'down'], [2.0, 'deflate', 'sad', 'down']]] }],
  [16, hallShot, { cam: 'mac', clip: 'Idle_FoldArms_Loop', mac: [[0, 'stand', 'smug'], [1.6, 'stand', 'smirk']] }],
  [17, hallShot, { cam: 'map', mapTo: [0.0, 2.2, -3.6], mapLook: [0, 2.1, -5.84], mac: [[0, 'showman', 'proud']] }],
  // ---------------- 1 ----------------
  [18, dockShot, { who: ['macgregor'], x0: -6, walk: 1.2, cam: 'side', beats: [[[0, 'stand', 'smug', 'away']]] }],
  [19, dockShot, { who: ['macgregor'], x0: -2, walk: 0.9, cam: 'front', beats: [[[0, 'stand', 'smirk', 'away'], [1.2, 'stand', 'smug', null]]] }],
  [20, studioShot, { who: ['macgregor'], pos: [[-0.9, 0, 0]], ry: [0.4], text: [['SOLDIER', [0.6, 1.85, -1], 0.45], ['SOUTH AMERICA', [0.6, 1.35, -1], 0.3]], beats: [[[0, 'showman', 'proud'], [2.0, 'hipsProud', 'smug']]], at: [0, 1.4, -0.3], dist: 3.6 }],
  [21, hallShot, { cam: 'wide', mac: [[0, 'pointAt', 'proud', null, { opt: { to: MAPV } }], [2.4, 'showman', 'smug']] }],
  [22, hallShot, { cam: 'map', mapTo: [0.0, 1.9, -4.4], mapLook: [0, 1.85, -5.84], noInv: true }],
  [23, dreamShot, { cam: 'rise' }, { in: 'zoom' }],
  [24, dreamShot, { cam: 'harbour' }],
  [26, shoreShot, { cam: 'jungle', look: 'dream' }],
  [27, dreamShot, { cam: 'family', family: true }, { qaIgnore: ['faces'] }],
  [28, hallShot, { cam: 'macL', mac: [[0, 'think', 'mischief'], [1.4, 'explain', 'smug']] }],
  [30, hallShot, { cam: 'low', mac: [[0, 'hipsProud', 'proud'], [2.0, 'showman', 'smug']] }],
  [31, hallShot, { cam: 'mac', mac: [[0, 'showman', 'proud'], [1.5, 'pointUp', 'grin']] }],
  [32, studioShot, { color: 'purple', who: ['macgregor'], pos: [[0, 0, 0]], ry: [0], text: [['HIS HIGHNESS', [0, 2.35, -0.8], 0.42], ['THE CACIQUE OF POYAIS', [0, 2.0, -0.8], 0.28]], beats: [[[0, 'showman', 'proud']]], at: [0, 1.7, 0], dist: 3.2, textGrow: true }],
  [33, hallShot, { cam: 'crowd', tgt: 'walt', inv: { poisson: [[0, 'think', 'awe']], dealer: [[0, 'relaxed', 'awe']], walt: [[0, 'awe', 'awe']], lustig: [[0, 'relaxed', 'dreamy']] } }],
  [34, officeShot, { cam: 'queue', front: ['poisson', 'dealer'], queue: ['walt', 'lustig'], q: [[[0, 'explain', 'glee']], [[0, 'relaxed', 'smug']]] }],
  [35, hallShot, { cam: 'mac', mac: [[0, 'relaxed', 'smirk'], [1.4, 'relaxed', 'mischief', 'away']] }],
  [36, deskShot, { focus: 'bond', hand: true, dist: 0.55 }, { qaIgnore: ['no', 'faces', 'person1', 'person2', 'person3', 'person4', 'person5', 'person6', 'person7', 'person8'] }],
  // ---------------- 2 ----------------
  [37, hallShot, { cam: 'macL', mac: [[0, 'think', 'smug'], [1.2, 'pointUp', 'eureka']] }],
  [38, deskShot, { focus: 'bond', stamp: 1.0, dir: [0.1, 0.9, 0.5], dist: 0.7 }, { qaIgnore: ['no', 'faces', 'person1', 'person2', 'person3', 'person4', 'person5', 'person6', 'person7', 'person8'] }],
  [39, deskShot, { focus: 'all' }, { qaIgnore: ['no', 'faces', 'person1', 'person2', 'person3', 'person4', 'person5', 'person6', 'person7', 'person8'] }],
  [40, hallShot, { cam: 'map', noInv: true }, { qaIgnore: ['no', 'faces', 'person1', 'person2', 'person3', 'person4', 'person5', 'person6', 'person7', 'person8'] }],
  [41, deskShot, { focus: 'book', dir: [0.3, 0.8, 0.5], dist: 0.55 }, { qaIgnore: ['no', 'faces', 'person1', 'person2', 'person3', 'person4', 'person5', 'person6', 'person7', 'person8'] }],
  [42, studioShot, { prop: 'bond', color: 'white', at: [0, 1.0, -0.3], dist: 2.0 }],
  [43, studioShot, { prop: 'notes', at: [0, 1.0, -0.2], dist: 2.4, color: 'mint' }, { in: 'zoom' }],
  [44, deskShot, { focus: 'book', hand: true, dist: 0.7 }, { qaIgnore: ['no', 'faces', 'person1', 'person2', 'person3', 'person4', 'person5', 'person6', 'person7', 'person8'] }],
  [45, dreamShot, { cam: 'harbour' }],
  [46, hallShot, { cam: 'ots', mac: [[0, 'explain', 'smug']] }, { qaIgnore: ['person2', 'person3', 'person4', 'person5'] }],
  [47, hallShot, { cam: 'ots', mac: [[0, 'pointAt', 'grin', null, { opt: { to: MAPV } }], [2.4, 'explain', 'smug'], [4.6, 'beckon', 'happy']], mpos: [-0.3, 0, -3.4], inv: { poisson: [[0, 'think', 'confused']], dealer: [[0, 'relaxed', 'neutral']], walt: [[0, 'relaxed', 'neutral']], lustig: [[0, 'relaxed', 'neutral']] } }, { qaIgnore: ['person2', 'person3', 'person4', 'person5'] }],
  [48, hallShot, { cam: 'crowd', tgt: 'poisson', inv: { poisson: [[0, 'think', 'worried'], [1.4, 'eureka', 'glee']], dealer: [[0, 'relaxed', 'confused']], walt: [[0, 'relaxed', 'neutral']], lustig: [[0, 'relaxed', 'neutral']] } }, { qaIgnore: ['person1', 'person3', 'person4', 'person5'] }],
  [50, hallShot, { cam: 'mac', mac: [[0, 'relaxed', 'mischief'], [1.6, 'showman', 'smug']] }],
  [52, dreamShot, { cam: 'family', family: true }, { qaIgnore: ['faces'] }],
  [53, officeShot, { cam: 'cust', i: 0, q: [[[0, 'awe', 'glee']], [[0, 'relaxed', 'happy']]] }, { qaIgnore: ['person1'] }],
  [55, officeShot, { cam: 'clerk', front: ['walt', 'kid'], clerk: [[0, 'showman', 'smug']] }],
  [56, hallShot, { cam: 'low', mac: [[0, 'showman', 'proud'], [2.0, 'hipsProud', 'smug']] }],
  [58, officeShot, { cam: 'side', q: [[[0, 'relaxed', 'glee']], [[0, 'clap', 'happy']]] }],
  [59, hallShot, { cam: 'map', mapTo: [0.6, 2.5, -2.4], mapLook: [0.3, 2.4, -5.84], mac: [[0, 'hipsProud', 'smug']] }],
  // ---------------- 3 ----------------
  [60, studioShot, { color: 'orange', text: [['1822', [0, 1.5, -0.6], 0.8]], at: [0, 1.45, -0.6], dist: 4.8, textGrow: true }],
  [61, officeShot, { cam: 'side', front: ['poisson', 'dealer'], q: [[[0, 'relaxed', 'smug']], [[0, 'relaxed', 'happy']]] }],
  [62, studioShot, { color: 'yellow', prop: 'coins', text: [['£0', [0, 1.7, -0.5], 0.9]], count: [0, t => '£' + Math.round(200000 * easeOut(clamp(t / 2.6))).toLocaleString('en-GB')], at: [0, 1.1, 0], dist: 4.4 }],
  [64, hallShot, { cam: 'macL', mac: [[0, 'think', 'smirk'], [1.5, 'explain', 'mischief']] }],
  [65, officeShot, { cam: 'queue', queue: true }, { qaIgnore: ['person5', 'person6', 'person7'] }],
  [66, studioShot, { color: 'yellow', who: ['settler'], pos: [[-0.7, 0, 0]], ry: [0.35], text: [['FARMERS', [0.75, 1.75, -0.8], 0.42]], beats: [[[0, 'hipsProud', 'proud']]], at: [0, 1.4, -0.3], dist: 3.2, textGrow: true }],
  [67, studioShot, { color: 'yellow', who: ['walt'], pos: [[0.7, 0, 0]], ry: [-0.35], text: [['TRADESPEOPLE', [-0.75, 1.75, -0.8], 0.36]], beats: [[[0, 'showman', 'happy']]], at: [0, 1.4, -0.3], dist: 3.2, textGrow: true }],
  [68, studioShot, { color: 'yellow', who: ['settler', 'wife', 'kid'], pos: [[-0.55, 0, 0], [0.1, 0, 0.1], [0.7, 0, 0.05]], ry: [0.2, 0, -0.2], text: [['FAMILIES', [0, 2.35, -0.8], 0.42]], beats: [[[0, 'relaxed', 'happy']], [[0, 'relaxed', 'dreamy']], [[0, 'cheer', 'glee']]], at: [0, 1.55, 0], dist: 3.6, textGrow: true }],
  [69, studioShot, { prop: 'map', who: ['settler', 'wife', 'kid'], pos: [[-0.75, 0, 0.9], [0, 0, 1.0], [0.7, 0, 0.9]], ry: [PI, PI, PI], beats: [[[0, 'relaxed', 'dreamy', V(0, 1.25, -0.4)]], [[0, 'relaxed', 'awe', V(0, 1.25, -0.4)]], [[0, 'pointUp', 'glee', V(0, 1.25, -0.4)]]], at: [0, 1.3, 0.2], dist: 3.8 }, { qaIgnore: ['faces'] }],
  [70, officeShot, { cam: 'cust', i: 0, q: [[[0, 'relaxed', 'dreamy', 'down']], [[0, 'relaxed', 'happy']]] }, { qaIgnore: ['person1'] }],
  [71, deskShot, { focus: 'coins', dir: [0.2, 0.8, 0.6], dist: 0.5 }, { qaIgnore: ['no', 'faces', 'person1'] }],
  [72, studioShot, { prop: 'house', who: ['wife'], pos: [[-0.4, 0, 0]], ry: [0.6], beats: [[[0, 'awe', 'dreamy', V(0.9, 1.1, -0.2)]]], at: [0.25, 1.2, 0], dist: 3.2 }],
  [73, shoreShot, { mood: 'grim', rain: true, who: ['settler'], cam: 'one', beats: [[[0, 'lowerAndShake', 'disbelief', 'down']]] }, { in: 'glitch' }],
  [74, officeShot, { cam: 'cust', i: 1, q: [[[0, 'relaxed', 'happy']], [[0, 'handToHeart', 'dreamy']]] }, { qaIgnore: ['person1', 'person2'] }],
  [76, dockShot, { cam: 'ship', x0: -9 }, { qaIgnore: ['faces', 'no'] }],
  // ---------------- 4 ----------------
  [77, dockShot, { cam: 'wide', walk: 0, x0: 3, leave: 1.4, who: ['walt'] }],
  [78, seaShot, { cam: 'stern' }],
  [79, deckShot, { cam: 'wide', text: '70' }, { qaIgnore: ['faces'] }],
  [80, deckShot, { cam: 'faces', beats: [[[0, 'relaxed', 'determined', 'away']], [[0, 'relaxed', 'happy', 'away']], [[0, 'relaxed', 'happy', 'away']]] }],
  [82, seaShot, { cam: 'aerial', name: 'KENNERSLEY CASTLE', text: '200', textH: 7 }],
  [83, deckShot, { cam: 'one', i: 0, beats: [[[0, 'relaxed', 'dreamy', 'away']]] }, { qaIgnore: ['person2', 'person3'] }],
  [85, deckShot, { cam: 'one', i: 1, beats: [[], [[0, 'relaxed', 'dreamy', 'away'], [1.2, 'handToHeart', 'happy', 'away']]] }, { qaIgnore: ['person1', 'person3'] }],
  [87, deckShot, { cam: 'wide' }, { qaIgnore: ['faces'] }],
  [88, deckShot, { cam: 'rail' }, { qaIgnore: ['faces'] }],
  [89, deckShot, { cam: 'one', i: 2, beats: [[], [], [[0, 'pointAt', 'glee', 'away']]] }, { qaIgnore: ['person1', 'person2'] }],
  [90, deckShot, { cam: 'faces', beats: [[[0, 'explain', 'happy', V(0.4, 1.5, 2.15)]], [[0, 'relaxed', 'laugh', V(-0.3, 1.6, 2.15)]], [[0, 'relaxed', 'happy', 'away']]] }],
  [91, seaShot, { cam: 'chase', sunset: true }],
  [92, deckShot, { cam: 'pov', coast: true, sunset: true }, { qaIgnore: ['no', 'faces', 'person1', 'person2', 'person3', 'person4', 'person5', 'person6', 'person7', 'person8'] }],
  [93, deckShot, { cam: 'one', i: 1, coast: true, sunset: true, beats: [[], [[0, 'relaxed', 'worried', 'away'], [1.0, 'relaxed', 'dread', 'away']]] }, { qaIgnore: ['person1', 'person3'] }],
  [94, shoreShot, { cam: 'sea', ship: 'HONDURAS PACKET', shipZ: -45 }],
  [96, shoreShot, { cam: 'jungle' }],
  [97, shoreShot, { cam: 'aerial', ship: 'HONDURAS PACKET', shipZ: -45 }],
  [98, shoreShot, { who: ['settler', 'wife'], cam: 'group', beats: [[[0, 'relaxed', 'confused', 'away'], [1.2, 'disbelief', 'disbelief', 'away']], [[0, 'wring', 'worried', 'away']]] }],
  [99, shoreShot, { mood: 'dusk', cam: 'sea' }],
  // ---------------- 5 ----------------
  [100, shoreShot, { who: ['settler', 'wife', 'kid'], cam: 'group', crates: true, beats: [[[0, 'explain', 'worried', 'away']], [[0, 'rubNeck', 'confused', 'away']], [[0, 'relaxed', 'worried', 'away']]] }],
  [101, shoreShot, { who: ['settler'], cam: 'one', beats: [[[0, 'think', 'confused', 'away']]] }],
  [102, shoreShot, { who: ['settler'], cam: 'back', pos: [[0, 0, 2]], ry: [0], beats: [[[0, 'binos', 'worried', 'away']]] }],
  [103, shoreShot, { who: ['wife'], cam: 'sea', pos: [[1.5, 0, -2]], ry: [PI + 0.4], beats: [[[0, 'relaxed', 'worried', 'away']]] }, { qaIgnore: ['faces', 'person1', 'person2'] }],
  [104, shoreShot, { cam: 'wide' }],
  [105, shoreShot, { cam: 'low', crates: true }],
  [106, shoreShot, { who: ['settler'], crates: true, cam: 'one', pos: [[-1.2, 0, -1.4]], clips: ['Crouch_Idle_Loop'], beats: [[[0, 'relaxed', 'worried', 'down']]] }, { qaIgnore: ['person1'] }],
  [107, shoreShot, { cam: 'aerial', who: ['settler', 'wife', 'kid'], crates: true }],
  [108, shoreShot, { mood: 'grim', rain: true, camp: true, cam: 'camp' }, { fade: true }],
  [109, shoreShot, { mood: 'grim', rain: true, camp: true, who: ['wife', 'settler'], pos: [[0.45, 0, 3.0], [-0.2, 0, 3.4]], ry: [PI - 0.5, PI + 0.4], seats: [[-0.2, 3.5]], clips: ['Idle_Loop', 'Sitting_Idle_Loop'], cam: 'one', i: 0, beats: [[[0, 'comfort', 'sad', 'down']], [[0, 'sitHeadInHands', 'grief', 'down']]] }, { qaIgnore: ['person2'] }],
  [110, shoreShot, { mood: 'grim', rain: true, camp: true, cam: 'low' }],
  [111, shoreShot, { mood: 'dusk', camp: true, who: ['wife'], pos: [[1.0, 0, 1.2]], cam: 'one', beats: [[[0, 'relaxed', 'grief', 'down']]] }],
  [113, shoreShot, { mood: 'grim', camp: true, who: ['settler'], pos: [[-1.5, 0, 2.0]], clips: ['Fixing_Kneeling'], cam: 'group', beats: [[[0, 'work', 'determined', 'down']]] }, { qaIgnore: ['person1'] }],
  [114, shoreShot, { mood: 'grim', who: ['wife'], pos: [[0.5, 0, -3]], ry: [0], cam: 'back', beats: [[[0, 'relaxed', 'sad', 'away']]] }],
  [115, shoreShot, { ship: 'MEXICAN EAGLE', shipZ: -40, shipX: -6, boat: [2, -10.5, -0.4], who: ['wife', 'kid'], pos: [[0.5, 0, -3], [1.2, 0, -3.2]], ry: [0, 0], cam: 'back', beats: [[[0, 'awe', 'relief', 'away']], [[0, 'pointAt', 'surprised', 'away']]] }],
  [116, shoreShot, { mood: 'grim', camp: true, cam: 'camp' }, { fade: true }],
  [117, studioShot, { color: 'purple', look: 'grim', text: [['150+', [0, 1.5, -0.6], 0.8]], at: [0, 1.45, -0.6], dist: 4.8 }],
  [118, shoreShot, { mood: 'dusk', cam: 'sea' }],
  [119, shoreShot, { mood: 'dusk', cam: 'aerial' }],
  [120, hallShot, { cam: 'mac', mac: [[0, 'laughBend', 'laugh'], [1.4, 'relaxed', 'smug']] }, { in: 'glitch' }],
  // ---------------- 6 ----------------
  [121, newsShot, {}],
  [122, hallShot, { cam: 'map', noInv: true, mapTo: [0.32, 2.85, -4.4] }, { qaIgnore: ['no', 'faces', 'person1', 'person2', 'person3', 'person4', 'person5', 'person6', 'person7', 'person8'] }],
  [124, officeShot, { cam: 'cust', i: 0, front: ['poisson', 'dealer'], q: [[[0, 'handsOnHead', 'angry']], [[0, 'disbelief', 'shock']]], clerk: [[0, 'deflate', 'worried']] }],
  [125, studioShot, { prop: 'notes', color: 'white', at: [0, 1.0, -0.2], dist: 2.2 }],
  [126, officeShot, { cam: 'queue', queue: ['walt', 'kid'], q: [[[0, 'faceRub', 'grief']], [[0, 'handToHeart', 'sad']]] }],
  [127, studioShot, { prop: 'cage', who: ['macgregor'], pos: [[0, 0, 0]], ry: [0], beats: [[[0, 'relaxed', 'smug']]], at: [0, 1.4, 0], dist: 3.4 }],
  [128, studioShot, { prop: 'cage', cageUp: 0.2, who: ['macgregor'], pos: [[0, 0, 0]], ry: [0], beats: [[[0, 'relaxed', 'smirk'], [1.0, 'showman', 'grin']]], at: [0, 1.4, 0], dist: 3.0 }],
  [129, dockShot, { who: ['macgregor'], x0: -6, walk: 1.2, cam: 'side', beats: [[[0, 'stand', 'smug', 'away']]] }],
  [130, hallShot, { cam: 'wide', paris: true, mac: [[0, 'showman', 'grin'], [2.5, 'pointAt', 'smug', null, { opt: { to: MAPV } }]] }, { in: 'whip' }],
  [131, studioShot, { color: 'purple', look: 'grim', who: ['settler', 'wife'], pos: [[-0.3, 0, 0], [0.35, 0, 0.1]], ry: [0.2, -0.2], beats: [[[0, 'deflate', 'grief', 'down']], [[0, 'wring', 'sad', 'down']]], at: [0, 1.4, 0], dist: 3.0 }],
  [133, shoreShot, { mood: 'grim', camp: true, cam: 'camp' }],
  [134, shoreShot, { mood: 'dusk', cam: 'wide' }],
  [135, hallShot, { cam: 'low', paris: true, mac: [[0, 'showman', 'grin'], [2.0, 'beckon', 'smug']] }],
  [136, caracasShot, {}, { fade: true }],
  // ---------------- 7 ----------------
  [137, studioShot, { color: 'teal', text: [['1820s', [0, 1.5, -0.6], 0.8]], at: [0, 1.45, -0.6], dist: 4.8, textGrow: true }],
  [139, studioShot, { color: 'teal', prop: 'map', text: [['NO INTERNET', [0, 2.05, -0.6], 0.3]], at: [0, 1.4, -0.4], dist: 3.4 }],
  [140, studioShot, { color: 'teal', prop: 'map', text: [['NO SATELLITES', [0, 2.05, -0.6], 0.3]], at: [0, 1.4, -0.4], dist: 3.0 }],
  [141, hallShot, { cam: 'map', noInv: true, mapTo: [0.32, 2.85, -4.6] }, { qaIgnore: ['no', 'faces', 'person1', 'person2', 'person3', 'person4', 'person5', 'person6', 'person7', 'person8'] }],
  [142, seaShot, { cam: 'side', storm: true, text: 'MONTHS' }],
  [143, officeShot, { cam: 'side', front: ['poisson', 'dealer'] }],
  [144, hallShot, { cam: 'mac', mac: [[0, 'think', 'smug'], [1.6, 'relaxed', 'smirk']] }],
  [145, hallShot, { cam: 'wide' }],
  [146, dreamShot, { cam: 'family', family: true }, { qaIgnore: ['faces'] }],
  [147, dockShot, { cam: 'side', x0: -5 }],
  [148, hallShot, { cam: 'crowd', tgt: 'dealer', inv: { poisson: [[0, 'relaxed', 'glee']], dealer: [[0, 'pump', 'glee']], walt: [[0, 'relaxed', 'happy']], lustig: [[0, 'clap', 'happy']] } }, { qaIgnore: ['person1', 'person2', 'person4', 'person5'] }],
  [149, deskShot, { focus: 'bond', stamp: 0.6, dir: [0.2, 0.9, 0.5], dist: 0.7 }, { qaIgnore: ['no', 'faces', 'person1', 'person2', 'person3', 'person4', 'person5', 'person6', 'person7', 'person8'] }],
  [150, shoreShot, { cam: 'aerial' }],
  [151, dreamShot, { cam: 'rise' }],
  [152, seaShot, { cam: 'aerial', sunset: true }],
  [154, shoreShot, { mood: 'dusk', camp: true, cam: 'camp' }],
  [155, hallShot, { cam: 'macL', mac: [[0, 'relaxed', 'smirk'], [1.5, 'showman', 'smug']] }],
  [156, hallShot, { cam: 'hook', mac: HOOKMAC }, { loop: true }],
];
const LOOKFOR = { hallShot: 'london', deskShot: 'london', officeShot: 'london', dockShot: 'docks', deckShot: 'tropic', seaShot: 'tropic', shoreShot: 'tropic', dreamShot: 'dream', studioShot: 'teal', newsShot: 'teal', caracasShot: 'dusk', cardShot: 'card' };
const lookOf = (fn, o) => o.look || (o.mood === 'grim' || o.storm ? 'grim' : o.mood === 'dusk' || o.sunset ? 'dusk' : LOOKFOR[fn.name] || 'london');
const CH = PARTS.slice(1).map((p, i) => [p.start - 3.0, cardShot(i + 1, p.title.replace(/^Chapter \d+: /, ''))]);
const SH = [];
{ const marks = B.map(([s, fn, o, e]) => ({ at: Math.max(0, LS[s] - (s ? 0.12 : 0)), build: fn(o), e: e || {}, look: lookOf(fn, o || {}) }));
  for (const [at, build] of CH) marks.push({ at, build, e: { card: true }, look: 'card' });
  marks.sort((a, b) => a.at - b.at);
  marks.forEach((m, i) => SH.push({ start: +m.at.toFixed(2), end: i + 1 < marks.length ? +marks[i + 1].at.toFixed(2) : 9999, build: m.build, look: m.look, ...m.e })); }
export const CAPTIONS = [];
export const DURATION = 489.50;
export const FADES = [];
for (let i = 0; i < SH.length; i++) { const S = SH[i]; if (S.card) { FADES.push([S.start - 0.45, S.start - 0.05, S.start + 0.05, S.start + 0.5]); FADES.push([S.end - 0.4, S.end - 0.05, S.end + 0.05, S.end + 0.4]); } else if (S.fade) FADES.push([S.start - 0.4, S.start - 0.02, S.start + 0.02, S.start + 0.6]); }
export const SHOTS = SH.map(s => ({ ...s, end: Math.min(s.end, DURATION + 1), build: lit(s.build, s.look || 'london') }));
