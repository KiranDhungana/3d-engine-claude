// Realistic people: Blender (MPFB) characters in .glb files, driven by the same joints, poses, faces and act() as makeStick.
//   const CAST = await loadPeople('organizer', 'anna', 'joe');        // once, at the top of shots.js (people/<name>.glb)
//   const s = makePerson(CAST.anna, { face: 'grin' }); scene.add(s.root);
//   s.act(t, [[0, 'laugh', POSES.shrug, { speak: true }]], { T, words: WORDS, lookAt: other.j.head });
// The cast: organizer (teal suit, headband, mustache) anna maya ken joe walt kid. New ones: .claude/kit/people/people.py.
// Same API as makeStick (setPose setFace blendFace setMouth setLook setBlink squash lookAtPoint hand hands act, s.j.<joint>), plus:
//   s.face   an Object3D at the face's centre: aim cameras at it (moves.talk: pass { head: s.face, body: s.root })
//   s.grip('l')   the world point inside the closed hand (ropes, poles);  s.hold('l', dir)  after act(): turn the wrist so a rope along dir runs through the fist
//   s.prop('r', obj)   put an object in a hand (its origin sits in the palm, +y along the rope direction)
// Hats, glasses and accessorize() work: things added to s.j.head and s.j.chest are fitted to the real head and chest.
import { finish } from './skin.js';
import { finishCloth, liveCloth } from './cloth.js';
import { attachGrips } from './grips.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { speechAt, blinkAt, POSES } from './stick.js';
import { mouthAt, KEEP } from './lipsync.js';
// poses made for the stick figure's big head that need other arms on a real body (swapped in by act)
const SWAP = new Map([[POSES.shockHands, { lSh: [-1.15, 0, 0.3], rSh: [-1.15, 0, -0.3], lEl: [-2.15, 0, -0.1], rEl: [-2.15, 0, 0.1], head: [-0.1, 0, 0] }]]);

// each face as amounts of the Blender face shapes (a name without L/R moves both sides); bigger than life so it reads on a phone
export const FACES = {
  neutral: {},
  happy: { mouthSmile: 1, mouthDimple: 0.3, cheekSquint: 0.5, eyeSquint: 0.15, browOuterUp: 0.3 },
  grin: { mouthSmile: 1.3, jawOpen: 0.24, mouthUpperUp: 0.4, mouthLowerDown: 0.15, cheekSquint: 0.6, browOuterUp: 0.6, eyeWide: 0.2 },
  laugh: { mouthSmile: 1.45, jawOpen: 1.15, mouthUpperUp: 0.75, mouthStretch: 0.35, cheekSquint: 1, eyeSquint: 0.45, eyeBlink: 0.08, browInnerUp: 0.5, browOuterUp: 0.9 },
  smirk: { mouthSmileL: 1.25, mouthSmileR: 0.1, mouthDimpleL: 0.6, eyeBlink: 0.22, browOuterUpR: 1.2, browDownL: 0.5 },
  smug: { mouthSmileL: 0.95, mouthSmileR: 0.55, mouthPress: 0.4, mouthShrugLower: 0.3, eyeBlink: 0.4, browOuterUp: 1.0 },
  sad: { mouthFrown: 1.9, mouthShrugLower: 0.9, browInnerUp: 2.0, eyeBlink: 0.26 },
  shock: { jawOpen: 1.05, mouthFunnel: 0.4, eyeWide: 1.6, browInnerUp: 1.2, browOuterUp: 1.5 },
  surprised: { jawOpen: 0.42, mouthFunnel: 0.35, eyeWide: 1.1, browInnerUp: 0.9, browOuterUp: 1.1 },
  scared: { mouthStretch: 1.3, jawOpen: 0.28, mouthLowerDown: 0.6, mouthFrown: 0.5, eyeWide: 1.6, browInnerUp: 2.2 },
  angry: { browDown: 1.25, noseSneer: 1.2, mouthUpperUp: 0.55, mouthLowerDown: 0.5, mouthStretch: 0.6, mouthFrown: 0.8, jawOpen: 0.2, eyeSquint: 0.3, eyeWide: 0.35 },
  annoyed: { browDown: 1.0, browOuterUpL: 0.8, eyeBlink: 0.32, mouthPress: 0.9, mouthFrown: 0.8, noseSneer: 0.3 },
  worried: { browInnerUp: 2.0, mouthFrown: 1.0, mouthStretch: 0.45, eyeWide: 0.4, mouthShrugLower: 0.3 },
  confused: { browDownL: 1.1, browOuterUpR: 1.6, browInnerUp: 0.4, mouthFrown: 0.6, mouthPucker: 0.35, eyeSquintL: 0.6 },
  awe: { jawOpen: 0.6, eyeWide: 0.9, browInnerUp: 1.0, browOuterUp: 0.8, mouthSmile: 0.3 },
  glee: { mouthSmile: 1.5, jawOpen: 0.7, mouthUpperUp: 0.7, cheekSquint: 0.9, browOuterUp: 0.9, browInnerUp: 0.4, eyeWide: 0.3 },
  gasp: { jawOpen: 1.0, mouthStretch: 0.35, mouthFunnel: 0.15, eyeWide: 1.6, browInnerUp: 1.6, browOuterUp: 0.8 },
  dread: { browInnerUp: 1.7, browDown: 0.3, eyeWide: 1.1, mouthFrown: 0.9, mouthStretch: 0.6, jawOpen: 0.25 },
  panic: { browInnerUp: 1.9, eyeWide: 1.8, jawOpen: 0.75, mouthStretch: 1.2, mouthLowerDown: 0.7, mouthUpperUp: 0.3, noseSneer: 0.2 },
  grief: { browInnerUp: 2.1, eyeBlink: 0.5, mouthFrown: 1.5, mouthPress: 0.6, eyeSquint: 0.3, mouthShrugLower: 0.6 },
  effort: { browDown: 1.1, eyeSquint: 0.9, noseSneer: 0.8, mouthStretch: 1.2, mouthUpperUp: 0.5, mouthLowerDown: 0.7, jawOpen: 0.12, cheekSquint: 0.7 },
  determined: { browDown: 0.9, mouthPress: 0.8, eyeSquint: 0.35, mouthSmileR: 0.35 },
  shout: { jawOpen: 1.25, mouthStretch: 0.6, browDown: 1.0, noseSneer: 0.7, eyeWide: 0.5, mouthLowerDown: 0.6, mouthUpperUp: 0.5 },
  wince: { eyeBlink: 0.9, eyeSquint: 1, browDown: 0.9, noseSneer: 0.8, mouthStretch: 0.9, cheekSquint: 0.8, mouthFrown: 0.3 },
  dreamy: { mouthSmile: 0.6, browOuterUp: 0.8, browInnerUp: 0.5, eyeBlink: 0.26 },
  eureka: { eyeWide: 1.2, mouthSmile: 1.2, jawOpen: 0.6, browOuterUp: 1.5, browInnerUp: 0.6, mouthUpperUp: 0.3 },
  disbelief: { browInnerUp: 0.9, browDownL: 0.7, browOuterUpR: 1.1, jawOpen: 0.5, mouthFrown: 0.5, eyeWideR: 0.5 },
  regret: { browInnerUp: 1.6, mouthPress: 0.7, mouthFrown: 1.1, eyeBlink: 0.4, mouthShrugLower: 0.4 },
  tense: { browDown: 0.5, mouthPress: 0.9, eyeWide: 0.3, noseSneer: 0.2 },
  relief: { mouthSmile: 0.7, browInnerUp: 1.0, eyeBlink: 0.6, jawOpen: 0.25 },
  mischief: { mouthSmileL: 1.3, mouthSmileR: 0.7, browDownL: 0.6, browOuterUpR: 1.3, eyeSquint: 0.5, cheekSquint: 0.4 },
  proud: { mouthSmile: 1.1, cheekSquint: 0.6, eyeBlink: 0.45, browOuterUp: 0.9 },
  sleepy: { eyeBlink: 0.66, jawOpen: 0.14, browOuterUp: 0.5, browInnerUp: 0.4 },
};
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), DOWN = V(0, -1, 0);
const HANDS = {
  relaxed: { f: [0.22, 0.27, 0.32, 0.36], th: 0.2, out: 0.2 }, open: { f: [0, 0, 0, 0], th: 0, out: 0.6 }, flat: { f: [0, 0, 0, 0], th: 0, out: 0.1 },
  fist: { f: [1, 1, 1, 1], th: 0.9, out: 0 }, point: { f: [0, 1, 1, 1], th: 0.8, out: 0 }, pinch: { f: [0.5, 0.7, 0.85, 0.95], th: 0.5, out: 0.4 },
  grip: { f: [0.8, 0.82, 0.84, 0.86], th: 0.6, out: 0.3 }, peace: { f: [0, 0, 1, 1], th: 0.8, out: 0.1 }, thumbsUp: { f: [1, 1, 1, 1], th: -0.2, out: 0.9 }, claw: { f: [0.5, 0.5, 0.5, 0.5], th: 0.4, out: 0.5 },
};

// a faint skin grain and fabric weave, made once
function noiseTex(size, draw, rep) { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), d = g.createImageData(size, size); let a = 7; const r = () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const v = draw(x, y, r) * 255 | 0, i = (y * size + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; return t; }
let _grain = null, _weave = null;
const grain = () => (_grain ||= noiseTex(256, (x, y, r) => 0.5 + (r() - 0.5) * 0.5, 26));
const weave = () => (_weave ||= noiseTex(64, (x, y, r) => ((x >> 1) + (y >> 1)) % 2 ? 0.62 : 0.4 + r() * 0.1, 70));

const _cache = {};
export async function loadPeople(...names) { const out = {}; await Promise.all(names.map(async n => { out[n] = await loadPerson(n); })); return out; }
export function loadPerson(name) { return (_cache[name] ||= load(/\.glb$/.test(name) ? name : `people/${name}.glb`)); }
async function load(url) {
  const g = await new GLTFLoader().loadAsync(url); let info = {}; g.scene.traverse(o => { if (o.userData.headScale) info = o.userData; });
  g.scene.traverse(o => { if (!o.isMesh) return;
    const n = o.material.name, map = o.material.map; if (map) { map.anisotropy = 8; }
    let m;
    if (n === 'skin') m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.5, specularIntensity: 0.55, sheen: 0.55, sheenColor: new THREE.Color(0xffb9a0), sheenRoughness: 0.45, bumpMap: grain(), bumpScale: 0.35, color: 0xfff0e6, emissive: 0x3a0d06, emissiveIntensity: 0.32, emissiveMap: map });
    else if (n === 'eye') m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, alphaTest: 0.4, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16 });
    else if (n === 'hair') m = new THREE.MeshStandardMaterial({ map, roughness: 0.6, side: THREE.DoubleSide, alphaTest: 0.3, alphaToCoverage: true, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22 });
    else if (n === 'brow' || n === 'lash') m = new THREE.MeshStandardMaterial({ map, roughness: 0.8, side: THREE.DoubleSide, transparent: true, depthWrite: false, opacity: n === 'lash' ? 0.6 : 1, color: n === 'lash' ? new THREE.Color(0x1a1210) : new THREE.Color(...(info.browColor || [0.5, 0.4, 0.3])) });
    else if (n === 'cloth') m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.82, sheen: 0.35, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.6, normalMap: o.material.normalMap, bumpMap: o.material.normalMap ? null : weave(), bumpScale: 0.6, side: THREE.DoubleSide });
    else if (n === 'garment' || n === 'garment2') m = new THREE.MeshPhysicalMaterial({ color: o.material.color, roughness: 0.88, sheen: 0.4, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.7, bumpMap: weave(), bumpScale: 0.35, side: THREE.DoubleSide });
    else if (n === 'fur') m = new THREE.MeshPhysicalMaterial({ color: o.material.color, roughness: 1, sheen: 1, sheenColor: new THREE.Color(0xffe8c8), sheenRoughness: 0.4, bumpMap: grain(), bumpScale: 6, side: THREE.DoubleSide });
    else if (n === 'band') m = new THREE.MeshPhysicalMaterial({ color: o.material.color, roughness: 0.95, sheen: 0.8, sheenColor: new THREE.Color(0xff9a9a), bumpMap: weave(), side: THREE.DoubleSide });
    else if (n === 'mustache') m = new THREE.MeshStandardMaterial({ color: o.material.color, roughness: 0.6, side: THREE.DoubleSide });
    else if (n === 'teeth') m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.25, clearcoat: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.3 });
    else m = new THREE.MeshStandardMaterial({ map, color: o.material.color, roughness: 0.55 });
    m.name = n; o.material = m; });
  const albedo = finish(g.scene);      // skin, hair and eyes (skin.js)
  finishCloth(g.scene); // folds and hems (cloth.js)
  return { scene: g.scene, albedo, headScale: info.headScale || 1.3 };
}

const STAND_GEO = new THREE.SphereGeometry(1, 8, 6), STAND_MAT = new THREE.MeshBasicMaterial({ visible: false });
export function makePerson(T, { face = 'neutral', scale = 1, headScale = T.headScale || 1.3 } = {}) {
  const src = cloneSkinned(T.scene), root = new THREE.Group(), meshes = [], bones = {};
  src.updateMatrixWorld(true);
  src.traverse(o => { if (o.isBone) bones[o.name] = o; if (o.isSkinnedMesh) meshes.push(o); });
  // ---- 1: straighten the arms and legs of the A-pose ----
  const wpos = b => b.getWorldPosition(V()), wq = b => b.getWorldQuaternion(new THREE.Quaternion());
  const aim = (b, child, dir) => { src.updateMatrixWorld(true); const d = wpos(child).sub(wpos(b)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(d, dir); b.quaternion.copy(wq(b.parent).invert().multiply(q.multiply(wq(b)))); src.updateMatrixWorld(true); };
  for (const s of ['l', 'r']) {
    aim(bones['upperarm_' + s], bones['lowerarm_' + s], DOWN); aim(bones['lowerarm_' + s], bones['hand_' + s], DOWN); aim(bones['hand_' + s], bones['middle_01_' + s], DOWN);
    const fq = wq(bones['foot_' + s]); aim(bones['thigh_' + s], bones['calf_' + s], DOWN); aim(bones['calf_' + s], bones['foot_' + s], DOWN);
    bones['foot_' + s].quaternion.copy(wq(bones['foot_' + s].parent).invert().multiply(fq)); src.updateMatrixWorld(true);
  }
  // ---- 2: the engine's joints at the real joint positions, the bones hung under them ----
  const at = {}, rot = {}; for (const n in bones) { at[n] = wpos(bones[n]); rot[n] = wq(bones[n]); }
  const ground = Math.min(...['l', 'r'].map(s => at['foot_' + s].y)) - 0.0;
  const footH = T.footH ?? 0.085, off = V(at.pelvis.x, ground - footH, at.pelvis.z);
  root.add(...src.children.slice().filter(() => false));
  const j = { root }, G = (name, bone, parent, parentAt) => { const g = new THREE.Group(); g.position.copy(at[bone]).sub(parentAt); parent.add(g); j[name] = g; const b = bones[bone]; b.removeFromParent(); b.position.set(0, 0, 0); b.quaternion.copy(rot[bone]); b.scale.set(1, 1, 1); g.add(b); return g; };
  const pel = G('pelvis', 'pelvis', root, off), spine = G('spine', 'spine_01', pel, at.pelvis);
  const mid = G('mid', 'spine_02', spine, at.spine_01), chest = G('chest', 'spine_03', mid, at.spine_02);
  const neck = G('neck', 'neck_01', chest, at.spine_03), head = G('head', 'head', neck, at.neck_01);
  const sq = new THREE.Group(); head.add(sq); sq.add(bones.head); sq.scale.setScalar(headScale);       // bigger head (and squash)
  const eyes = {}; for (const s of ['l', 'r']) { const g = new THREE.Group(); g.position.copy(at['eye_' + s]).sub(at.head); sq.add(g); const b = bones['eye_' + s]; b.removeFromParent(); b.position.set(0, 0, 0); b.quaternion.copy(rot['eye_' + s]); g.add(b); eyes[s] = g; }
  const faceO = new THREE.Object3D(); faceO.position.copy(eyes.l.position).add(eyes.r.position).multiplyScalar(0.5); faceO.position.y -= 0.025; faceO.position.z += 0.03; sq.add(faceO); faceO.userData.face = true; faceO.userData.aim = 0; head.userData.aim = faceO.position.y * headScale * scale;
  const FING = ['index', 'middle', 'ring', 'pinky'], hands = {}, clav = {};
  for (const s of ['l', 'r']) {
    const cl = G(s + 'Clav', 'clavicle_' + s, chest, at.spine_03); clav[s] = cl;
    const sh = G(s + 'Sh', 'upperarm_' + s, cl, at['clavicle_' + s]), el = G(s + 'El', 'lowerarm_' + s, sh, at['upperarm_' + s]), wr = G(s + 'Wr', 'hand_' + s, el, at['lowerarm_' + s]); wr.userData.hand = s;
    const hp = G(s + 'Hip', 'thigh_' + s, pel, at.pelvis), kn = G(s + 'Kn', 'calf_' + s, hp, at['thigh_' + s]); G(s + 'An', 'foot_' + s, kn, at['calf_' + s]);
    // fingers: curl about the axis across the palm
    const across = at['pinky_01_' + s].clone().sub(at['index_01_' + s]).normalize(), dn = V(0, -1, 0); across.addScaledVector(dn, -across.dot(dn)).normalize();
    const seg = (f, k) => G(s + f + k, `${f}_0${k}_${s}`, k === 1 ? wr : j[s + f + (k - 1)], k === 1 ? at['hand_' + s] : at[`${f}_0${k - 1}_${s}`]);
    for (const f of [...FING, 'thumb']) for (const k of [1, 2, 3]) seg(f, k);
    // which way is "towards the palm": the thumb's side of the hand plane
    const th = at['thumb_02_' + s].clone().sub(at['index_01_' + s]), palmN = across.clone().cross(dn); if (palmN.dot(th) < 0) palmN.negate();
    const test = dn.clone().applyAxisAngle(across, 0.3); const axis = test.dot(palmN) > 0 ? across : across.clone().negate();
    const thDir = at['thumb_03_' + s].clone().sub(at['thumb_02_' + s]).normalize(), thAxis = thDir.clone().cross(across.clone().multiplyScalar(1)).normalize(); { const tt = thDir.clone().applyAxisAngle(thAxis, 0.3).sub(thDir); if (tt.dot(across) < 0) thAxis.negate(); }
    const AMT = [1.45, 1.65, 1.1];
    const gp = new THREE.Object3D(); gp.position.copy(at['middle_01_' + s]).sub(at['hand_' + s]).addScaledVector(dn, 0.012).addScaledVector(palmN, 0.03); wr.add(gp);
    const pg = new THREE.Group(); pg.position.copy(gp.position); pg.quaternion.setFromUnitVectors(V(0, 1, 0), across.clone().negate()); wr.add(pg);
    const oppT = th.clone().applyAxisAngle(dn, 0.3).sub(th).dot(palmN) > 0 ? 1 : -1;      // which way the thumb swings to the palm
    hands[s] = { rig: { at, axis, thAxis, across, opp: oppT }, group: wr, palmN, across, gripAt: gp, propAt: pg, pose(a = 'relaxed', b = null, k = 1) { const A = HANDS[a] || HANDS.relaxed, Bp = b ? HANDS[b] || A : A, mx = (x, y) => x + (y - x) * k;
      FING.forEach((f, i) => { const c = mx(A.f[i], Bp.f[i]); for (const n of [1, 2, 3]) j[s + f + n].quaternion.setFromAxisAngle(axis, c * AMT[n - 1]); });
      const t = mx(A.th, Bp.th); for (const n of [1, 2, 3]) j[s + 'thumb' + n].quaternion.setFromAxisAngle(thAxis, t * [0.35, 0.6, 0.7][n - 1]); } };
  }
  for (const b of [bones.Root].filter(Boolean)) b.removeFromParent();
  // hidden stand-ins that move with the joints: reel.py check and frameOn measure these (the skinned meshes themselves have fixed bounds)
  const stand = (parent, r, h, p) => { const m = new THREE.Mesh(STAND_GEO, STAND_MAT); m.scale.set(r, h, r); m.position.set(...p); m.userData.noShadow = true; parent.add(m); return m; };
  stand(faceO, 0.085, 0.11, [0, 0.0, -0.03]); stand(sq, 0.1, 0.13, [0, 0.11, 0.02]); stand(chest, 0.17, 0.2, [0, 0.08, 0]); stand(pel, 0.16, 0.14, [0, 0, 0]);
  for (const k of ['l', 'r']) { stand(j[k + 'Sh'], 0.05, 0.14, [0, -0.13, 0]); stand(j[k + 'El'], 0.045, 0.14, [0, -0.12, 0]); stand(j[k + 'Wr'], 0.045, 0.09, [0, -0.08, 0]); stand(j[k + 'Hip'], 0.08, 0.2, [0, -0.2, 0]); stand(j[k + 'Kn'], 0.06, 0.2, [0, -0.2, 0]); stand(j[k + 'An'], 0.06, 0.05, [0, -0.04, 0.05]); }
  const mid0 = at.spine_02.clone().sub(off), BOX = new THREE.Box3(mid0.clone().subScalar(0.01), mid0.clone().addScalar(0.01));
  for (const m of meshes) { root.add(m); if (m.material.name === 'tongue') m.visible = false; m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); m.frustumCulled = false; m.castShadow = !/lash|brow|eye|fringe/.test(m.material.name); m.receiveShadow = true; m.raycast = () => {}; m.boundingBox = BOX; m.boundingSphere = new THREE.Sphere(mid0.clone(), 3); }
  // things a shot adds to the head or chest (made for the stick figure's 0.2 m ball head) are fitted to this person
  const fit = (joint, box) => { const own = joint.add.bind(joint); const holder = new THREE.Group(); own(holder); box(holder); joint.add = (...o) => { o.forEach(x => { if (joint === head && x.position.y > 0.24) x.position.y -= 0.045; holder.add(x); }); return joint; }; return holder; };
  const eyeY = (eyes.l.position.y + eyes.r.position.y) / 2 * headScale, HR = 0.1 * headScale, hz = eyes.l.position.z * headScale;   // half-width of the skull
  fit(head, h => { h.scale.set(HR * 0.95 / 0.2, HR * 1.42 / 0.2, (hz + HR * 0.85) * 0.56 / 0.2); h.position.set(0, eyeY - 0.2 * h.scale.y - 0.022, hz * 0.42 - HR * 0.2); });
  fit(chest, h => { const top = at.neck_01.y - at.spine_03.y; h.position.set(0, top - 0.36, 0.022); h.scale.set(1.18, 1, 1.15); });
  for (const k of ['l', 'r']) fit(j[k + 'Wr'], h => { h.scale.setScalar(1); });
  const baseY = pel.position.y, baseX = pel.position.x, baseZ = pel.position.z; root.scale.setScalar(scale);
  root.userData.tag = 'person'; root.userData.albedo = T.albedo ?? 0.62;

  // ---- 3: face shapes ----
  const morphs = meshes.filter(m => m.morphTargetDictionary && Object.keys(m.morphTargetDictionary).length), cur = {};
  const put = (n, v) => { if (cur[n] === v) return; cur[n] = v; for (const m of morphs) { const i = m.morphTargetDictionary[n]; if (i !== undefined) m.morphTargetInfluences[i] = v; } };
  const SHAPES = [...new Set(morphs.flatMap(m => Object.keys(m.morphTargetDictionary)))];
  let F = FACES[face] || {}, talk = 0, mouth = null, lookX = 0, lookY = 0, blink = 0; const c01 = (x, hi = 1) => Math.max(0, Math.min(hi, x)), g = k => F[k] || 0;
  function layout() {
    const round = talk * 0.4 * (0.5 + 0.5 * Math.sin(talk * 9));
    for (const n of SHAPES) { const side = n.endsWith('Left') ? 'L' : n.endsWith('Right') ? 'R' : '', base = side ? n.replace(/Left$|Right$/, '') : n; let v = g(base) + (side ? g(base + side) : 0);
      if (mouth && mouth.a > 0.001 && KEEP[base] !== undefined) v = v * (1 - mouth.a * (1 - KEEP[base])) + (mouth.sh[base] || 0) * (base === 'mouthSmile' || base === 'mouthStretch' ? Math.max(0.35, 1 - 0.5 * v) : 1);
      else if (n === 'jawOpen') v = Math.max(v, g('jawOpen') * 0.4 + talk * 0.62);
      else if (base === 'mouthFunnel') v = Math.max(v, round); else if (base === 'mouthLowerDown') v += talk * 0.25; else if (base === 'mouthUpperUp') v += talk * 0.12; else if (base === 'mouthSmile') v *= 1 - talk * 0.25;
      else if (base === 'eyeBlink') v = Math.max(c01(v), blink); else if (base === 'eyeLookDown') v += c01(-lookY) * 0.7; else if (base === 'eyeLookUp') v += c01(lookY) * 0.6;
      put(n, v); }
    for (const q of ['l', 'r']) eyes[q].rotation.set(-lookY * 0.28, lookX * 0.42, 0, 'YXZ');
  }
  const _v = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const cloth = liveCloth(meshes, j);
  const person = {
    root, j, isPerson: true, isStick: true, face: faceO, meshes,
    setPose(p = {}) {
      for (const k of ['pelvis', 'spine', 'chest', 'neck', 'head', 'lEl', 'lWr', 'rEl', 'rWr', 'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn']) { const v = p[k] || [0, 0, 0]; j[k].rotation.set(v[0], v[1], v[2], 'YXZ'); }
      // the bend of the back is shared by two joints
      const ch = p.chest || [0, 0, 0]; mid.rotation.set(ch[0] * 0.4, ch[1] * 0.4, ch[2] * 0.4, 'YXZ'); chest.rotation.set(ch[0] * 0.6, ch[1] * 0.6, ch[2] * 0.6, 'YXZ');
      // raised arms lift the shoulders too
      for (const s of ['l', 'r']) { const v = p[s + 'Sh'] || [0, 0, 0], q = _q.setFromEuler(_e.set(v[0], v[1], v[2], 'YXZ')), d = _v.copy(DOWN).applyQuaternion(q), up = Math.max(0, Math.acos(THREE.MathUtils.clamp(-d.y, -1, 1)) - 0.7);
        clav[s].rotation.set(0, 0, (s === 'l' ? 1 : -1) * Math.min(0.75, up * 0.36)); j[s + 'Sh'].quaternion.copy(clav[s].quaternion).invert().multiply(q); }
      pel.position.set(baseX, baseY + (p.drop || 0) * (baseY / 0.95), baseZ);
    },
    grip(side) { root.updateMatrixWorld(true); return hands[side].gripAt.getWorldPosition(V()); },
    hold(side, dir) { const w = j[side + 'Wr'], D = dir.clone().normalize(); root.updateMatrixWorld(true); const q = w.getWorldQuaternion(new THREE.Quaternion()), ax = hands[side].across.clone().applyQuaternion(q); if (ax.dot(D) < 0) D.negate();
      const t = new THREE.Quaternion().setFromUnitVectors(ax, D), full = new THREE.Quaternion(), ang = 2 * Math.acos(Math.min(1, Math.abs(t.w))), k = ang > 1.25 ? 1.25 / ang : 1; full.slerp(t, k);
      w.quaternion.copy(w.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(full.multiply(q))); root.updateMatrixWorld(true); },
    prop(side, obj) { hands[side].propAt.add(obj); return obj; },
    hands, hand(side, a, b = null, k = 1) { (side === 'l' ? hands.l : hands.r).pose(a, b, k); },
    setFace(n) { F = FACES[n] || {}; layout(); },
    blendFace(a, b, k) { const A = FACES[a] || {}, Bf = FACES[b] || {}; F = {}; for (const key of new Set([...Object.keys(A), ...Object.keys(Bf)])) F[key] = (A[key] || 0) + ((Bf[key] || 0) - (A[key] || 0)) * k; layout(); },
    setLive(o) { cloth(o.t || 0); F = o.F; talk = o.talk; mouth = o.mouth || null; lookX = o.lookX; lookY = o.lookY; blink = o.blink; layout(); },
    setMouth(v) { talk = v; layout(); }, setLook(x, y) { lookX = x; lookY = y; layout(); }, setBlink(v) { blink = v; layout(); },
    squash(v) { v *= 0.35; sq.scale.set(headScale * (1 - v * 0.45), headScale * (1 + v), headScale * (1 - v * 0.45)); },
    lookAtPoint(p) { const w = p.isObject3D ? p.getWorldPosition(_v) : _v.copy(p); root.updateWorldMatrix(true, true); const l = faceO.worldToLocal(w.clone()).normalize(); lookX = THREE.MathUtils.clamp(l.x * 2, -1, 1); lookY = THREE.MathUtils.clamp(l.y * 2, -1, 1); return Math.atan2(l.x, Math.max(0.2, l.z)); },
    act(t, track, { T = t, words = null, lookAt = null, idle = true, seed = 0, snap = 0.14, poseBlend = 0.28 } = {}) {
      let i = 0; while (i + 1 < track.length && track[i + 1][0] <= t) i++;
      const cr = track[i], prev = track[Math.max(0, i - 1)], since = t - cr[0], k = i === 0 ? 1 : Math.min(1, since / snap);
      person.blendFace(prev[1], cr[1], k * k * (3 - 2 * k));
      const P = x => (typeof x === 'function' ? x(t) : SWAP.get(x) || x) || {}, pa = P(prev[2]), pb = P(cr[2]), pk = i === 0 ? 1 : Math.min(1, since / poseBlend), pe = pk * pk * (3 - 2 * pk), pose = {};
      for (const key of new Set([...Object.keys(pa), ...Object.keys(pb)])) {
        if (key === 'drop') { pose.drop = (pa.drop || 0) + ((pb.drop || 0) - (pa.drop || 0)) * pe; continue; }
        const a = typeof pa[key] === 'function' ? pa[key](t) : pa[key] || [0, 0, 0], b = typeof pb[key] === 'function' ? pb[key](t) : pb[key] || [0, 0, 0];
        pose[key] = [0, 1, 2].map(n => a[n] + (b[n] - a[n]) * pe);
      }
      const o = cr[3] || {}, speaking = o.speak ? speechAt(words, T) : 0, breathe = idle ? Math.sin(t * 1.6 + seed) * 0.012 : 0, bob = speaking * 0.05 * Math.sin(T * 9 + seed);
      const ch = pose.chest || [0, 0, 0], hd = pose.head || [0, 0, 0]; pose.chest = [ch[0] + breathe, ch[1], ch[2]];
      let yaw = 0; lookX = lookY = 0; if (lookAt) yaw = person.lookAtPoint(lookAt) * 0.35; else if (o.look) { lookX = o.look[0]; lookY = o.look[1]; }
      // the neck takes part of the head's turn
      const h = [hd[0] + bob + Math.sin(t * 0.9 + seed) * 0.02, hd[1] + yaw, hd[2] + Math.sin(t * 0.7 + seed) * 0.025 + speaking * 0.03 * Math.sin(T * 4.3)];
      const nk = pose.neck || [0, 0, 0]; pose.neck = [nk[0] + h[0] * 0.4, nk[1] + h[1] * 0.4, nk[2] + h[2] * 0.4]; pose.head = h.map(x => x * 0.6);
      person.setPose(pose);
      person.squash((o.squash ?? 1) * (i === 0 ? 0 : Math.exp(-since * 9) * Math.sin(since * 26) * 0.12));
      const hh = x => (typeof x === 'string' ? { r: x } : x) || {}, ha = hh((prev[3] || {}).hands), hb = hh(o.hands);
      for (const sd of ['l', 'r']) hands[sd].pose(ha[sd] || 'relaxed', hb[sd] || 'relaxed', Math.min(1, since / snap));
      cloth(t); mouth = o.speak ? mouthAt(words, T) : null; talk = mouth ? 0 : speaking; blink = blinkAt(t, 2.9, seed); layout();
    },
  };
  person.setPose({}); hands.l.pose(); hands.r.pose(); person.setFace(face);
  attachGrips(person);
  return person;
}
