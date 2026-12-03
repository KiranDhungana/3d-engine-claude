// Motion capture for makePerson people: real recorded body motion (Quaternius Universal Animation Library, CC0)
// played on our rig, so bodies move with weight, follow-through and planted feet instead of hand-made poses.
//   const MO = await loadMotions();                 // people/motion/ual.glb + ual2.glb (88 clips; MO.names lists them)
//   const m = mocap(p, MO);                         // once per person, after makePerson (and after actor() if used)
//   in update(t):  p.play(t, beats, ...)  (face, eyes, lips)  then  m.pose('Idle_Talking_Loop', t)
//   blend: m.pose([['Walk_Loop', t, 0.4], ['Jog_Fwd_Loop', t, 0.6]]); options { inPlace: true, upper: false, lower: false, k: 1, hold: 'r' | 'l' | 'lr' | '' }
//   Arms by default: an arm whose hand holds something (take/grab) or reaches for a beat's armL/armR target keeps that pose
//   (its upper arm keeps its direction in the world while the chest moves under it); the other arm and the torso play the clip.
//   A big acting beat (anything but stand/relaxed) shows through: the torso keeps 60% and the free arms 75% of the beat.
//   So `upper: false` is no longer needed for props; `hold: ''` turns the arm keeping off, `act: false` the acting mix.
// Clips (loops repeat, others hold their last frame): Idle_Loop Idle_Talking_Loop Walk_Loop Walk_Formal_Loop Jog_Fwd_Loop
//   Sprint_Loop Crouch_Idle_Loop Crouch_Fwd_Loop Dance_Loop Death01 Hit_Chest Hit_Head Interact PickUp_Table Push_Loop
//   Punch_Jab Punch_Cross Roll Jump_Start Jump_Loop Jump_Land Sitting_Enter Sitting_Idle_Loop Sitting_Talking_Loop
//   Sitting_Exit Fixing_Kneeling Driving_Loop Swim_Fwd_Loop Swim_Idle_Loop Idle_Torch_Loop Pistol_* Sword_* Spell_*
// How: each joint's world rotation away from its arms-down rest is copied from the recording onto the same joint here.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MAP = { 'DEF-hips': 'pelvis', 'DEF-spine.001': 'spine', 'DEF-spine.002': 'mid', 'DEF-spine.003': 'chest', 'DEF-neck': 'neck', 'DEF-head': 'head' };
for (const [S, s] of [['L', 'l'], ['R', 'r']]) {
  Object.assign(MAP, { [`DEF-shoulder.${S}`]: s + 'Clav', [`DEF-upper_arm.${S}`]: s + 'Sh', [`DEF-forearm.${S}`]: s + 'El', [`DEF-hand.${S}`]: s + 'Wr',
    [`DEF-thigh.${S}`]: s + 'Hip', [`DEF-shin.${S}`]: s + 'Kn', [`DEF-foot.${S}`]: s + 'An' });
  for (const f of ['index', 'middle', 'ring', 'pinky']) for (const k of [1, 2, 3]) MAP[`DEF-f_${f}.0${k}.${S}`] = s + f + k;
  for (const k of [1, 2, 3]) MAP[`DEF-thumb.0${k}.${S}`] = s + 'thumb' + k;
}
const UPPER = /^(spine|mid|chest|neck|head|[lr](Clav|Sh|El|Wr|index|middle|ring|pinky|thumb))/;
const DOWN = new THREE.Vector3(0, -1, 0);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3();

let _lib = null;
// UAL2 (Unreal-style bone names) is renamed to the UAL1 rig's names on load, then both packs act as one library
const UE = { pelvis: 'DEF-hips', spine_01: 'DEF-spine.001', spine_02: 'DEF-spine.002', spine_03: 'DEF-spine.003', neck_01: 'DEF-neck', Head: 'DEF-head' };
for (const [S, s] of [['L', 'l'], ['R', 'r']]) {
  Object.assign(UE, { [`clavicle_${s}`]: `DEF-shoulder.${S}`, [`upperarm_${s}`]: `DEF-upper_arm.${S}`, [`lowerarm_${s}`]: `DEF-forearm.${S}`, [`hand_${s}`]: `DEF-hand.${S}`,
    [`thigh_${s}`]: `DEF-thigh.${S}`, [`calf_${s}`]: `DEF-shin.${S}`, [`foot_${s}`]: `DEF-foot.${S}` });
  for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (const k of [1, 2, 3]) UE[`${f}_0${k}_${s}`] = f === 'thumb' ? `DEF-thumb.0${k}.${S}` : `DEF-f_${f}.0${k}.${S}`;
}
export function loadMotions(urls = ['people/motion/ual.glb', 'people/motion/ual2.glb']) {
  return (_lib ||= Promise.all([].concat(urls).map(build)).then(libs => {
    const by = {}, H = libs[0].hipH; for (const L of libs) for (const n of L.names) by[n] ||= L;
    return { names: Object.keys(by), clips: Object.assign({}, ...libs.map(L => L.clips)), hipH: H,
      sample(n, t) { const L = by[n]; if (!L) throw new Error('no motion clip ' + n); const o = L.sample(n, t); return L.hipH === H ? o : { D: o.D, hip: o.hip.clone().multiplyScalar(H / L.hipH) }; } };
  }));
}
async function build(url) {
  const g = await new GLTFLoader().loadAsync(url), src = g.scene, raw = {}, bones = new Proxy(raw, { get: (o, k) => o[k] ?? o[String(k).replace(/[.:\/\[\]\s]/g, '')] });
  if (!g.scene.getObjectByName('DEF-hips') && g.scene.getObjectByName('pelvis')) { g.scene.traverse(o => { if (UE[o.name]) o.name = UE[o.name]; });
    for (const c of g.animations) for (const tr of c.tracks) { const i = tr.name.lastIndexOf('.'), nd = tr.name.slice(0, i); if (UE[nd]) tr.name = UE[nd] + tr.name.slice(i); } }
  src.traverse(o => { if (o.isBone) raw[o.name] = o; if (o.isSkinnedMesh) { o.skeleton.pose(); o.visible = false; } });
  src.updateMatrixWorld(true);
  const wq = b => b.getWorldQuaternion(new THREE.Quaternion()), wp = b => b.getWorldPosition(new THREE.Vector3());
  // the same straightening the people get: arms and legs hang straight down at rest
  const aim = (b, c) => { src.updateMatrixWorld(true); const d = wp(c).sub(wp(b)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(d, DOWN); b.quaternion.copy(wq(b.parent).invert().multiply(q.multiply(wq(b)))); src.updateMatrixWorld(true); };
  const keep = {}; for (const n in raw) keep[n] = raw[n].quaternion.clone();
  for (const S of ['L', 'R']) {
    aim(bones[`DEF-upper_arm.${S}`], bones[`DEF-forearm.${S}`]); aim(bones[`DEF-forearm.${S}`], bones[`DEF-hand.${S}`]); aim(bones[`DEF-hand.${S}`], bones[`DEF-f_middle.01.${S}`]);
    const fq = wq(bones[`DEF-foot.${S}`]); aim(bones[`DEF-thigh.${S}`], bones[`DEF-shin.${S}`]); aim(bones[`DEF-shin.${S}`], bones[`DEF-foot.${S}`]);
    bones[`DEF-foot.${S}`].quaternion.copy(wq(bones[`DEF-foot.${S}`].parent).invert().multiply(fq)); src.updateMatrixWorld(true);
  }
  const restInv = {}; for (const n in MAP) restInv[n] = wq(bones[n]).invert();
  for (const n in raw) raw[n].quaternion.copy(keep[n]); src.updateMatrixWorld(true);
  const hip0 = wp(bones['DEF-hips']);
  // facing: the recording's left must be our +x
  const side = wp(bones['DEF-thigh.L']).sub(wp(bones['DEF-thigh.R'])); side.y = 0; side.normalize();
  const yaw = new THREE.Quaternion().setFromUnitVectors(side, new THREE.Vector3(1, 0, 0)), yawInv = yaw.clone().invert();
  const mixer = new THREE.AnimationMixer(src), clips = {}; for (const c of g.animations) clips[c.name] = c;
  const cache = new Map();
  // the world rotation of every mapped joint (and the hip offset) at time t of a clip
  function sample(name, t) {
    const c = clips[name]; if (!c) throw new Error('no motion clip ' + name + ' (have: ' + Object.keys(clips).join(' ') + ')');
    const loop = /Loop/.test(name), tt = loop ? ((t % c.duration) + c.duration) % c.duration : Math.min(Math.max(t, 0), c.duration - 1e-4);
    const key = name + '@' + tt.toFixed(4); if (cache.has(key)) return cache.get(key);
    mixer.stopAllAction(); const a = mixer.clipAction(c); a.reset(); a.play(); a.time = tt; a.weight = 1; mixer.update(0); src.updateMatrixWorld(true);
    const D = {}; for (const n in MAP) { const w = wq(bones[n]).multiply(restInv[n]); D[MAP[n]] = yaw.clone().multiply(w).multiply(yawInv); }
    const hip = wp(bones['DEF-hips']).sub(hip0).applyQuaternion(yaw);
    const out = { D, hip }; if (cache.size > 4000) cache.clear(); cache.set(key, out); return out;
  }
  return { sample, clips, names: Object.keys(clips), hipH: hip0.y };
}

// a person driven by the recordings. pose(name, t, opt) or pose([[name, t, weight], ...], opt)
export function mocap(p, MO, { k: k0 = 1 } = {}) {
  const j = p.j; p.setPose({}); p.root.updateMatrixWorld(true);
  const base = j.pelvis.position.clone(), scale = base.y / MO.hipH;
  const order = ['pelvis', 'spine', 'mid', 'chest', 'neck', 'head'];
  for (const s of ['l', 'r']) { order.push(s + 'Clav', s + 'Sh', s + 'El', s + 'Wr', s + 'Hip', s + 'Kn', s + 'An');
    for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (const n of [1, 2, 3]) order.push(s + f + n); }
  const names = order.filter(n => j[n]);
  const parentOf = {}; for (const n of names) { let q = j[n].parent; while (q && !names.some(m => j[m] === q)) q = q.parent; parentOf[n] = q ? names.find(m => j[m] === q) : null; }
  const W = {}, hip = new THREE.Vector3();
  return {
    clips: MO.names,
    pose(a, b, c) {
      const list = typeof a === 'string' ? [[a, b, 1]] : a, opt = (typeof a === 'string' ? c : b) || {};
      const { inPlace = true, upper = true, lower = true, k = k0, keepHead = false, act = true } = opt, ud = p.root.userData;
      const aw = {}; for (const q of ['l', 'r']) { const held = p.held && p.held[q] && p.held[q].on && p.held[q].show !== false; aw[q] = opt.hold !== undefined ? (opt.hold.includes(q) ? 1 : 0) : Math.max(held ? 1 : 0, (ud.armW && ud.armW[q]) || 0); }
      const aW = act ? (ud.actW || 0) : 0, keepSh = {};
      for (const q of ['l', 'r']) if (aw[q] > 0.01 && j[q + 'Sh']) { j[q + 'Sh'].updateWorldMatrix(true, false); keepSh[q] = j[q + 'Sh'].getWorldQuaternion(new THREE.Quaternion()); }
      const S = list.map(([n, t, w]) => [MO.sample(n, t), w ?? 1]), tot = S.reduce((s, x) => s + x[1], 0) || 1;
      hip.set(0, 0, 0);
      for (const n of names) {
        const q = W[n] || (W[n] = new THREE.Quaternion()); let acc = 0;
        for (const [s, w] of S) { const d = s.D[n]; if (!d) continue; if (!acc) q.copy(d); else q.slerp(d, w / (acc + w)); acc += w; }
        if (!acc) q.identity();
      }
      for (const [s, w] of S) hip.addScaledVector(s.hip, w / tot);
      for (const n of names) {
        const up = UPPER.test(n), on = up ? upper : lower;
        if (!on || (keepHead && (n === 'head' || n === 'neck'))) continue;
        const arm = /^[lr](Clav|Sh|El|Wr|index|middle|ring|pinky|thumb)/.test(n) ? n[0] : null;
        const kn = !up ? k : arm ? k * (1 - aw[arm]) * (1 - 0.75 * aW) : k * (1 - 0.6 * aW);
        if (kn < 0.003) continue;
        const par = parentOf[n], loc = _q.copy(par ? W[par] : _q2.identity()).invert().multiply(W[n]);
        if (kn < 1) j[n].quaternion.slerp(loc, kn); else j[n].quaternion.copy(loc);
      }
      for (const q in keepSh) { const sh = j[q + 'Sh']; sh.parent.updateWorldMatrix(true, false); const loc = sh.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(keepSh[q]); sh.quaternion.slerp(loc, aw[q]); }
      if (lower) { const h = hip.multiplyScalar(scale); if (inPlace) { h.x = 0; h.z = 0; } j.pelvis.position.set(base.x + h.x, base.y + h.y, base.z + h.z); }
      return this;
    },
    // where the hips have travelled (for walking someone along a path with inPlace: false)
    travel(name, t) { return MO.sample(name, t).hip.clone().multiplyScalar(scale); },
  };
}
