// A 3D cartoon figure on the same skeleton as makeHuman: the same 17 joints and the same setPose,
// so every pose (STAND, CHEER, pose(), walkPose, lerpPose, POSES) works on both.
//   const s = makeStick({ outfit: 'shirt', outfitColor: 0x3b6fb6, hair: 'short', hairColor: 0x3a2618, face: 'happy' });
//   s.act(t, [[0, 'smug'], [1.2, 'laugh', POSES.shrug], [2.0, 'shock', POSES.shockHands, { speak: true }]], { T: globalT, words: WORDS, lookAt: other.j.head });
// act() does the acting for you: snaps between faces in a few frames, blends poses, blinks, flaps the mouth with the voice's
// words (speak: true), bobs the head while talking, squashes on each new beat and keeps the eyes on lookAt.
// Low level: setFace(name) blendFace(a, b, k) setMouth(0..1) setLook(x, y) setBlink(0..1) squash(v) lookAtPoint(worldVec3)
// Faces: neutral happy grin laugh smirk smug sad shock surprised scared angry annoyed worried confused proud sleepy
// Outfits: shirt stripes apron jacket dress cape (or none). Hair: short bob curly spiky bun long (or none). Hats go on s.j.head.
import * as THREE from 'three';
import { handParts } from './hands.js';

const shadowAll = o => { o.traverse(c => { if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
function limb(r, len, mat) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat); m.position.y = -len / 2; return m; }
const ball = (r, mat, p = [0, 0, 0], s = [1, 1, 1], seg = 24) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg / 2), mat); m.position.set(...p); m.scale.set(...s); return m; };

// curve: + smile / - frown; w width; open 0..1; tilt: brows (+ angry); raise: brows up; skew: one-sided mouth
// eye: size, lid (1 open .. 0 shut), squint (happy ^ ^ arcs), wide (white eyes, tiny pupils); teeth; blush; wavy mouth; browL/browR extra raise
const BASE = { curve: 0.15, w: 0.07, open: 0, tilt: 0, raise: 0, skew: 0, size: 1, lid: 1, squint: 0, wide: 0, teeth: 0, blush: 0, wavy: 0, browL: 0, browR: 0 };
const FACES = {
  neutral: {},
  happy: { curve: 0.9, w: 0.08, tilt: -0.1, raise: 0.01 },
  grin: { curve: 1, w: 0.1, open: 0.5, teeth: 1, tilt: -0.15, raise: 0.015 },
  laugh: { curve: 1, w: 0.11, open: 0.8, teeth: 1, squint: 1, tilt: -0.2, raise: 0.02, blush: 1 },
  smirk: { curve: 0.55, w: 0.07, skew: 0.8, lid: 0.55, tilt: 0.2, browL: 0.025 },
  smug: { curve: 0.6, w: 0.07, skew: 0.5, lid: 0.5, tilt: 0.25 },
  sad: { curve: -0.8, w: 0.07, tilt: -0.45, size: 0.9 },
  shock: { curve: 0, w: 0.05, open: 1, tilt: -0.2, raise: 0.035, wide: 1 },
  surprised: { curve: 0, w: 0.04, open: 0.45, raise: 0.03, size: 1.25 },
  scared: { wavy: 1, w: 0.08, tilt: -0.55, raise: 0.03, wide: 1 },
  angry: { curve: -0.6, w: 0.08, open: 0.2, teeth: 1, tilt: 0.6, raise: -0.014, lid: 0.8 },
  annoyed: { curve: -0.15, w: 0.07, tilt: 0.3, lid: 0.45, raise: -0.008 },
  worried: { curve: -0.4, w: 0.06, open: 0.1, tilt: -0.5, raise: 0.02, wavy: 0.6 },
  confused: { curve: -0.2, w: 0.06, skew: -0.5, browL: 0.035, browR: -0.012, size: 0.95 },
  proud: { curve: 0.9, w: 0.08, squint: 1, tilt: -0.1, blush: 0.8 },
  sleepy: { curve: 0.1, w: 0.05, lid: 0.25, tilt: -0.1, raise: -0.01 },
};
export const faceOf = n => ({ ...BASE, ...(FACES[n] || {}) });
const HAIRS = ['short', 'bob', 'curly', 'spiky', 'bun', 'long'];

// a stripe texture for shirts
let _stripe = null;
function stripeTex() {
  if (_stripe) return _stripe;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#c9c4bc'; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 8);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 3);
  return (_stripe = t);
}

export function makeStick({ color = 0x1b1b1f, head = 0xfbfaf6, ink = 0x111114, thick = 1, outline = 0.012, face = 'neutral', scale = 1,
  outfit = null, outfitColor = 0x3b6fb6, outfit2 = 0xf2efe8, hair = null, hairColor = 0x2e2018 } = {}) {
  const body = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  const skin = new THREE.MeshStandardMaterial({ color: head, roughness: 0.6 });
  const black = new THREE.MeshBasicMaterial({ color: ink });
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const hull = new THREE.MeshBasicMaterial({ color: ink, side: THREE.BackSide });
  const R = 0.034 * thick;

  const root = new THREE.Group(); root.scale.setScalar(scale);
  const pelvis = new THREE.Group(); pelvis.position.y = 0.95; root.add(pelvis);
  const spine = new THREE.Group(); pelvis.add(spine);
  const chest = new THREE.Group(); chest.position.y = 0.2; spine.add(chest);
  const j = { root, pelvis, spine, chest };
  const lower = limb(R * 1.1, 0.2, body); lower.position.y = 0.1; spine.add(lower);
  const upper = limb(R * 1.1, 0.36, body); upper.position.y = 0.18; chest.add(upper);
  spine.add(ball(R * 1.15, body));

  // neck and the big round head (hd is the head pivot; the head's centre is HY above it)
  const neck = new THREE.Group(); neck.position.y = 0.36; chest.add(neck);
  const neckM = limb(R * 0.9, 0.08, body); neckM.position.y = 0.04; neck.add(neckM);
  const hd = new THREE.Group(); hd.position.y = 0.06; neck.add(hd);
  const HR = 0.2, HY = 0.2;
  const squashG = new THREE.Group(); squashG.position.y = 0.0; hd.add(squashG);   // squash and stretch from the neck
  const skull = ball(HR, skin, [0, HY, 0], [1, 1.02, 0.96], 48); squashG.add(skull);
  if (outline > 0) { const o = ball(HR + outline, hull, [0, HY, 0], [1, 1.02, 0.96], 32); o.userData.noShadow = true; squashG.add(o); }
  j.neck = neck; j.head = hd;

  // ----- face -----
  const faceG = new THREE.Group(); faceG.position.set(0, HY, 0); squashG.add(faceG);
  const onHead = (x, y) => [x, y, Math.sqrt(Math.max(0, HR * HR * 0.96 * 0.96 - x * x - y * y)) + 0.002];
  const Z = new THREE.Vector3(0, 0, 1);
  const flat = o => o.quaternion.setFromUnitVectors(Z, o.position.clone().normalize());
  const arcGeo = (w, bend, tube = 0.0085) => { bend = Math.max(0.12, bend); const r = w / Math.sin(bend / 2) / 2, g = new THREE.TorusGeometry(r, tube, 6, 20, bend); g.rotateZ(-Math.PI / 2 - bend / 2); g.translate(0, r, 0); return g; };
  const eyes = [], brows = [];
  for (const s of [-1, 1]) {
    const eg = new THREE.Group(); faceG.add(eg);
    const dot = ball(0.03, black, [0, 0, 0], [0.8, 1.15, 0.35], 20); eg.add(dot);
    const glint = ball(0.008, white, [0.008, 0.014, 0.01]); eg.add(glint);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0075, 8, 28), black); eg.add(ring);              // wide eyes
    const sclera = new THREE.Mesh(new THREE.CircleGeometry(0.036, 24), white); sclera.position.z = -0.001; eg.add(sclera);
    const happy = new THREE.Mesh(arcGeo(0.06, 1.9, 0.008), black); happy.rotation.z = Math.PI; happy.position.y = -0.012; eg.add(happy); // ^ arc
    const lid = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.05, 4, 8), black); lid.rotation.z = Math.PI / 2; eg.add(lid);         // the line of a lowered lid
    eyes.push({ g: eg, dot, glint, ring, sclera, happy, lid, x: s * 0.068, s });
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.05, 4, 8), black); b.rotation.z = Math.PI / 2;
    const bg = new THREE.Group(); bg.add(b); faceG.add(bg); brows.push({ g: bg, s });
  }
  const blushM = new THREE.MeshBasicMaterial({ color: 0xff8a8a, transparent: true, opacity: 0.55, depthWrite: false });
  const cheeks = [-1, 1].map(s => { const c = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), blushM); c.scale.set(1.3, 0.7, 1); c.position.set(...onHead(s * 0.115, -0.04)); flat(c); faceG.add(c); return c; });
  const mouthG = new THREE.Group(); faceG.add(mouthG);
  let arc = null, wav = null;
  const open = ball(0.04, black, [0, 0, 0], [1, 1, 0.3], 24); mouthG.add(open);
  const tongue = ball(0.022, new THREE.MeshStandardMaterial({ color: 0xd8585f, roughness: 0.7 }), [0, -0.016, 0.004], [1.2, 0.6, 0.3]); open.add(tongue);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.012, 0.01), white); teeth.position.set(0, 0.022, 0.012); open.add(teeth);
  let F = faceOf(face), talk = 0, lookX = 0, lookY = 0, blink = 0;

  function layout() {
    const o = Math.max(F.open, talk);
    for (const E of eyes) {
      E.g.position.set(...onHead(E.x + lookX * 0.03, 0.025 + lookY * 0.025)); flat(E.g);
      const shut = Math.max(blink, 1 - F.lid), sq = F.squint > 0.5 && blink < 0.5, wide = F.wide > 0.5 && !sq;
      E.happy.visible = sq;
      E.ring.visible = E.sclera.visible = wide && shut < 0.6;
      E.dot.visible = !sq; E.glint.visible = !sq && shut < 0.4 && !wide;
      const ps = wide ? 0.45 : F.size;
      E.dot.scale.set(0.8 * ps, 1.15 * ps * Math.max(0.07, 1 - shut), 0.35);
      E.dot.position.y = wide ? 0 : -0.012 * shut;
      E.lid.visible = !sq && shut > 0.3 && shut < 0.92; E.lid.position.y = 0.035 * ps * (1 - shut) - 0.004;
    }
    for (const B of brows) {
      const y = 0.088 + F.raise + (F.wide > 0.5 ? 0.012 : 0) + (B.s < 0 ? F.browL : F.browR);
      B.g.position.set(...onHead(B.s * 0.068, y)); flat(B.g); B.g.rotateZ(B.s * F.tilt * 0.6);
    }
    cheeks.forEach(c => { c.visible = F.blush > 0.05; blushM.opacity = 0.55 * F.blush; });
    // mouth: a curved line, a wavy line (worry) or an open mouth
    const c = F.curve, w = F.w * (1 - Math.min(1, talk) * 0.25);
    if (arc) { mouthG.remove(arc); arc.geometry.dispose(); arc = null; }
    if (wav) { mouthG.remove(wav); wav.geometry.dispose(); wav = null; }
    if (o < 0.25) {
      if (F.wavy > 0.5) {
        const pts = []; for (let i = 0; i <= 16; i++) { const x = (i / 16 - 0.5) * w; pts.push(new THREE.Vector3(x, Math.sin(i / 16 * Math.PI * 3) * 0.008, 0)); }
        wav = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0075, 6), black); mouthG.add(wav);
      } else {
        arc = new THREE.Mesh(arcGeo(w, Math.max(0.15, Math.abs(c)) * 1.6), black);
        if (c < 0) { arc.rotation.z = Math.PI; } mouthG.add(arc);
      }
    }
    open.visible = o > 0.05;
    open.scale.set(F.wide > 0.5 ? 0.8 : 1.0 + o * 0.25 + F.teeth * 0.15, 0.15 + o * 0.85, 0.3);
    teeth.visible = F.teeth > 0.5 && o > 0.3; tongue.visible = o > 0.35;
    mouthG.position.set(...onHead(F.skew * 0.02, -0.075 - o * 0.008)); flat(mouthG);
    if (F.skew) mouthG.rotateZ(F.skew * 0.3);
  }

  // ----- limbs -----
  const hands = {};
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    const sh = new THREE.Group(); sh.position.set(s * 0.035, 0.26, 0); chest.add(sh);
    sh.add(limb(R, 0.3, body)); sh.add(ball(R * 1.02, body));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    el.add(limb(R, 0.27, body)); el.add(ball(R * 1.02, body));
    const wr = new THREE.Group(); wr.position.y = -0.27; el.add(wr);
    const HP = handParts(body, { W: 0.075 * thick, side: s }); HP.group.rotation.set(Math.PI, -s * Math.PI / 2, 0); HP.group.position.y = 0.01; wr.add(HP.group); hands[k] = HP;
    j[k + 'Sh'] = sh; j[k + 'El'] = el; j[k + 'Wr'] = wr;
    const hip = new THREE.Group(); hip.position.set(s * 0.03, 0, 0); pelvis.add(hip);
    hip.add(limb(R * 1.05, 0.44, body));
    const kn = new THREE.Group(); kn.position.y = -0.44; hip.add(kn);
    kn.add(limb(R * 1.05, 0.45, body)); kn.add(ball(R * 1.06, body));
    const an = new THREE.Group(); an.position.y = -0.45; kn.add(an);
    an.add(ball(R * 1.9, body, [0, -0.025, 0.04], [0.9, 0.55, 1.6]));
    j[k + 'Hip'] = hip; j[k + 'Kn'] = kn; j[k + 'An'] = an;
  }

  // ----- outfit: a soft torso over the body line, sleeves on the upper arms -----
  if (outfit) {
    const cloth = outfit === 'stripes' ? new THREE.MeshStandardMaterial({ color: outfitColor, map: stripeTex(), roughness: 0.85 }) : new THREE.MeshStandardMaterial({ color: outfitColor, roughness: 0.85 });
    const cloth2 = new THREE.MeshStandardMaterial({ color: outfit2, roughness: 0.85 });
    const tor = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.2, 8, 20), cloth); tor.scale.set(1, 1, 0.72); tor.position.y = 0.17; chest.add(tor);
    const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.13, 0.26, 20), cloth); belly.scale.set(1, 1, 0.72); belly.position.y = 0.06; spine.add(belly);
    for (const k of ['lSh', 'rSh']) { const sl = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.12, 4, 12), cloth); sl.position.y = -0.08; j[k].add(sl); j[k].position.x *= 2.6; }
    if (outfit === 'apron') { const a = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.02), cloth2); a.position.set(0, -0.02, 0.1); spine.add(a); const t = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.02), cloth2); t.position.set(0, 0.2, 0.09); chest.add(t); }
    if (outfit === 'jacket') { for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.015), cloth2); l.position.set(s * 0.045, 0.22, 0.088); l.rotation.z = s * 0.25; chest.add(l); } }
    if (outfit === 'dress') { const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.3, 0.5, 24, 1, true), new THREE.MeshStandardMaterial({ color: outfitColor, roughness: 0.85, side: THREE.DoubleSide })); sk.position.y = -0.24; pelvis.add(sk); }
    if (outfit === 'cape') { const cp = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 28, 1, true), new THREE.MeshStandardMaterial({ color: outfit2, roughness: 0.9, side: THREE.DoubleSide })); cp.position.y = -0.05; chest.add(cp); }
  }
  // ----- hair (on the head, above the brows) -----
  if (hair) {
    const hm = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.75 }), hg = new THREE.Group(); hg.position.y = HY; squashG.add(hg);
    const cap = (th, tilt = -0.35, s = 1.04) => { const m = new THREE.Mesh(new THREE.SphereGeometry(HR * s, 32, 16, 0, Math.PI * 2, 0, th), hm); m.rotation.x = tilt; hg.add(m); return m; };
    if (hair === 'short') { cap(1.05); }
    if (hair === 'bob') { cap(1.75, -0.75, 1.06); }
    if (hair === 'long') { cap(1.8, -0.8, 1.06); const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.25, 6, 16), hm); b.scale.set(1.1, 1, 0.5); b.position.set(0, -0.18, -0.1); hg.add(b); }
    if (hair === 'bun') { cap(1.05); const b = ball(0.085, hm, [0, 0.22, -0.06]); hg.add(b); }
    if (hair === 'curly') { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.08 + (i % 5) * 0.025; const p = new THREE.Vector3(Math.sin(a) * r, 0.17 + Math.cos(i) * 0.02, Math.cos(a) * r - 0.05).normalize().multiplyScalar(HR * 1.02); if (p.z > 0.12 && p.y < 0.14) continue; hg.add(ball(0.055, hm, p.toArray())); } }
    if (hair === 'spiky') { cap(0.9, -0.3); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, c = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 8), hm); const p = new THREE.Vector3(Math.sin(a) * 0.1, 0.17, Math.cos(a) * 0.1 - 0.04); c.position.copy(p); c.lookAt(p.clone().multiplyScalar(3)); c.rotateX(Math.PI / 2); hg.add(c); } }
  }
  shadowAll(root);
  root.userData.tag = 'person'; root.userData.outfit = outfit; hd.userData.face = true;

  const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
  const stick = {
    root, j, isStick: true,
    setPose(p = {}) {
      for (const k of ['pelvis', 'spine', 'chest', 'neck', 'head', 'lSh', 'lEl', 'lWr', 'rSh', 'rEl', 'rWr', 'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn']) {
        const v = p[k] || [0, 0, 0]; j[k].rotation.set(v[0], v[1], v[2], 'YXZ');
      }
      j.pelvis.position.y = 0.95 + (p.drop || 0);
    },
    hands,
    hand(side, a, b = null, k = 1) { (side === 'l' ? hands.l : hands.r).pose(a, b, k); },   // hand poses from hands.js: point, fist, open, pinch, grip...
    setFace(name) { F = faceOf(name); layout(); },
    blendFace(a, b, k) { const A = faceOf(a), B = faceOf(b); F = {}; for (const key in A) F[key] = A[key] + (B[key] - A[key]) * k; layout(); },
    setMouth(v) { talk = v; layout(); },
    setLook(x, y) { lookX = x; lookY = y; layout(); },
    setBlink(v) { blink = v; layout(); },
    squash(v) { squashG.scale.set(1 - v * 0.45, 1 + v, 1 - v * 0.45); },        // + stretch, - squash
    // eyes (and a little of the head) toward a world point or Object3D
    lookAtPoint(p) {
      const w = p.isObject3D ? p.getWorldPosition(_v) : _v.copy(p); root.updateWorldMatrix(true, true);
      const l = faceG.worldToLocal(w.clone()).normalize(); lookX = THREE.MathUtils.clamp(l.x * 2.2, -1, 1); lookY = THREE.MathUtils.clamp(l.y * 2.2, -1, 1);
      return Math.atan2(l.x, Math.max(0.2, l.z));
    },
    // the whole performance from a track: [[t, face, pose?, { speak, squash, look: [x, y] }], ...] in shot time t.
    // opts: T (global time, for words), words ([[start, end, text]] from words.js), lookAt (Object3D or Vector3), idle (breathing), seed
    act(t, track, { T = t, words = null, lookAt = null, idle = true, seed = 0, snap = 0.09, poseBlend = 0.28 } = {}) {
      let i = 0; while (i + 1 < track.length && track[i + 1][0] <= t) i++;
      const cur = track[i], prev = track[Math.max(0, i - 1)], since = t - cur[0], k = i === 0 ? 1 : Math.min(1, since / snap);
      stick.blendFace(prev[1], cur[1], k);
      const P = x => (typeof x === 'function' ? x(t) : x) || {}, pa = P(prev[2]), pb = P(cur[2]), pk = i === 0 ? 1 : Math.min(1, since / poseBlend), pe = pk * pk * (3 - 2 * pk), pose = {};
      for (const key of new Set([...Object.keys(pa), ...Object.keys(pb)])) {
        if (key === 'drop') { pose.drop = (pa.drop || 0) + ((pb.drop || 0) - (pa.drop || 0)) * pe; continue; }
        const a = typeof pa[key] === 'function' ? pa[key](t) : pa[key] || [0, 0, 0], b = typeof pb[key] === 'function' ? pb[key](t) : pb[key] || [0, 0, 0];
        pose[key] = [0, 1, 2].map(n => a[n] + (b[n] - a[n]) * pe);
      }
      const o = cur[3] || {}, speaking = o.speak ? speechAt(words, T) : 0;
      const breathe = idle ? Math.sin(t * 1.6 + seed) * 0.012 : 0, bob = speaking * 0.06 * Math.sin(T * 9 + seed);
      const ch = pose.chest || [0, 0, 0], hdp = pose.head || [0, 0, 0];
      pose.chest = [ch[0] + breathe, ch[1], ch[2]];
      let yaw = 0; if (lookAt) yaw = stick.lookAtPoint(lookAt) * 0.35; else if (o.look) { lookX = o.look[0]; lookY = o.look[1]; }
      pose.head = [hdp[0] + bob + Math.sin(t * 0.9 + seed) * 0.02, hdp[1] + yaw, hdp[2] + Math.sin(t * 0.7 + seed) * 0.03 + speaking * 0.04 * Math.sin(T * 4.3)];
      stick.setPose(pose);
      // squash on each new beat (a quick stretch, then settle), unless squash: 0
      const sq = (o.squash ?? 1) * (i === 0 ? 0 : Math.exp(-since * 9) * Math.sin(since * 26) * 0.12);
      stick.squash(sq);
      // hands: { hands: 'point' } (the right hand) or { hands: { l: 'open', r: 'fist' } }; they snap with the face
      const hh = x => (typeof x === 'string' ? { r: x } : x) || {}, ha = hh((prev[3] || {}).hands), hb = hh(o.hands);
      for (const sd of ['l', 'r']) hands[sd].pose(ha[sd] || 'relaxed', hb[sd] || 'relaxed', Math.min(1, since / snap));
      talk = speaking; blink = blinkAt(t, 2.9, seed); layout();
    },
  };
  stick.setPose({}); stick.setFace(face);
  return stick;
}

// mouth openness from the voice's word timings: words = [[start, end, text], ...] (see words.js). Syllables flap inside each word.
export function speechAt(words, T) {
  if (!words) return 0;
  let lo = 0, hi = words.length - 1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (words[m][1] < T) lo = m + 1; else if (words[m][0] > T) hi = m - 1; else { lo = m; break; } }
  const w = words[lo]; if (!w || T < w[0] || T > w[1]) return 0;
  const syl = Math.max(1, Math.round((w[2] || 'aa').replace(/[^a-z]/gi, '').length / 3)), u = (T - w[0]) / Math.max(0.05, w[1] - w[0]);
  return Math.min(1, Math.abs(Math.sin(u * syl * Math.PI)) * (0.55 + 0.45 * Math.sin(u * 7.1 + w[0])));
}
// talking mouth from time alone (no words): a cheap syllable flap, 0..1
export const talkAt = (t, rate = 7) => Math.max(0, Math.sin(t * rate * Math.PI) * 0.5 + Math.sin(t * rate * 1.7) * 0.35);
// a blink every few seconds: 0..1
export const blinkAt = (t, every = 3.1, seed = 0) => { const p = (t + seed * 1.37) % every; return p < 0.14 ? Math.sin(p / 0.14 * Math.PI) : 0; };

// a walk or run cycle, for sticks and humans: forward is +z. speed in steps a second, k = stride (1 walk, 1.6 run)
export function walkPose(t, speed = 1.8, k = 1) {
  const ph = t * speed * Math.PI, s = Math.sin(ph), c = Math.cos(ph);
  const a = 0.42 * k, run = k > 1.2;
  return {
    lHip: [-a * s, 0, 0.03], rHip: [a * s, 0, -0.03],
    lKn: [Math.max(0, a * 1.2 * -c) + (run ? 0.3 : 0.05), 0, 0], rKn: [Math.max(0, a * 1.2 * c) + (run ? 0.3 : 0.05), 0, 0],
    lAn: [Math.min(0, a * s) * 0.4, 0, 0], rAn: [Math.min(0, -a * s) * 0.4, 0, 0],
    lSh: [a * 0.9 * s, 0, 0.1], rSh: [-a * 0.9 * s, 0, -0.1],
    lEl: [-(run ? 1.3 : 0.35), 0, 0], rEl: [-(run ? 1.3 : 0.35), 0, 0],
    spine: [run ? 0.18 : 0.03, 0, 0], chest: [0, s * 0.06, 0], head: [run ? -0.15 : 0, 0, 0],
    drop: -Math.abs(c) * 0.03 * k - (run ? 0.04 : 0),
  };
}
// ready poses (use alone or merge with STAND). wave, explain and laughing are functions of the shot time: POSES.wave(t); act() calls them for you.
export const POSES = {
  stand: { lSh: [0.05, 0, 0.16], rSh: [0.05, 0, -0.16], lEl: [-0.25, 0, 0], rEl: [-0.25, 0, 0] },
  wave: t => ({ rSh: [-0.25, 0, -2.15], rEl: [0, 0, -0.35 - Math.sin(t * 9) * 0.4], lSh: [0.05, 0, 0.16] }),
  shrug: { lSh: [0, 0, 0.5], rSh: [0, 0, -0.5], lEl: [-1.4, 0, 0.6], rEl: [-1.4, 0, -0.6], head: [0, 0, 0.15] },
  point: { rSh: [-1.5, 0, -0.1], rEl: [-0.05, 0, 0], lSh: [0.05, 0, 0.16] },
  shockHands: { lSh: [-0.3, 0, 2.6], rSh: [-0.3, 0, -2.6], lEl: [-0.4, 0, 1.9], rEl: [-0.4, 0, -1.9], head: [-0.1, 0, 0] },
  fists: { lSh: [-0.9, 0, 0.3], rSh: [-0.9, 0, -0.3], lEl: [-1.9, 0, 0], rEl: [-1.9, 0, 0], spine: [0.08, 0, 0] },
  sit: { lHip: [-1.5, 0, 0.08], rHip: [-1.5, 0, -0.08], lKn: [1.5, 0, 0], rKn: [1.5, 0, 0], drop: -0.45 },
  think: { rSh: [-0.6, 0, -0.1], rEl: [-2.3, 0, 0.3], lSh: [-0.2, 0, 0.5], lEl: [-1.6, 0, -0.4], head: [0.1, 0, 0.12] },
  hipsHands: { lSh: [0.1, 0, 0.75], rSh: [0.1, 0, -0.75], lEl: [-1.6, 0, -0.5], rEl: [-1.6, 0, 0.5] },
  explain: t => ({ rSh: [-0.8 + Math.sin(t * 3) * 0.15, 0, -0.35], rEl: [-1.1 + Math.sin(t * 3 + 1) * 0.2, 0, 0], lSh: [0.05, 0, 0.2], lEl: [-0.4, 0, 0] }),
  armsCrossed: { lSh: [-0.5, 0, 0.35], rSh: [-0.5, 0, -0.35], lEl: [-2.0, 0, -0.9], rEl: [-2.0, 0, 0.9], head: [-0.05, 0, 0] },
  facepalm: { rSh: [-1.0, 0, -0.2], rEl: [-2.4, 0, 0.5], head: [0.35, 0, 0], spine: [0.1, 0, 0] },
  laughing: t => ({ spine: [-0.12 + Math.sin(t * 14) * 0.04, 0, 0], lSh: [0.1, 0, 0.5], rSh: [0.1, 0, -0.5], lEl: [-1.7, 0, -0.3], rEl: [-1.7, 0, 0.3], head: [-0.25, 0, 0] }),
  cower: { spine: [0.35, 0, 0], lSh: [-1.2, 0, 0.5], rSh: [-1.2, 0, -0.5], lEl: [-2.2, 0, 0.6], rEl: [-2.2, 0, -0.6], drop: -0.12, lKn: [0.35, 0, 0], rKn: [0.35, 0, 0], lHip: [-0.3, 0, 0.05], rHip: [-0.3, 0, -0.05] },
};
