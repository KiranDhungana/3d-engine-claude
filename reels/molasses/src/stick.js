// A 3D stick figure on the same skeleton as makeHuman: the same 17 joints and the same setPose,
// so every pose (STAND, CHEER, pose(), walkPose, lerpPose) works on both.
//   const s = makeStick({ color: 0x1b1b1f, face: 'happy' }); scene.add(s.root);
//   s.setPose({ ...STAND }); s.setFace('shock'); s.setMouth(0.6); s.setLook(0.2, 0); s.setBlink(1);
// Faces: neutral | happy | grin | sad | shock | angry | worried | smug. Hats etc. go on s.j.head (the neck pivot; head centre at y 0.2).
import * as THREE from 'three';

const shadowAll = o => { o.traverse(c => { if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
// a limb: a capsule hanging down from its joint, length len
function limb(r, len, mat) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat);
  m.position.y = -len / 2; return m;
}
const ball = (r, mat, p = [0, 0, 0], s = [1, 1, 1], seg = 24) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg / 2), mat); m.position.set(...p); m.scale.set(...s); return m; };

const FACES = {
  //            mouth: curve (+ smile, - frown), width, open (0-1)   brows: tilt (+ angry), raise
  neutral: { curve: 0.15, w: 0.07, open: 0, tilt: 0, raise: 0 },
  happy:   { curve: 0.9, w: 0.08, open: 0, tilt: -0.1, raise: 0.01 },
  grin:    { curve: 1, w: 0.09, open: 0.45, tilt: -0.15, raise: 0.015 },
  sad:     { curve: -0.8, w: 0.07, open: 0, tilt: -0.45, raise: 0.0 },
  shock:   { curve: 0, w: 0.05, open: 1, tilt: -0.2, raise: 0.03 },
  angry:   { curve: -0.6, w: 0.08, open: 0.15, tilt: 0.55, raise: -0.012 },
  worried: { curve: -0.4, w: 0.06, open: 0.1, tilt: -0.5, raise: 0.02 },
  smug:    { curve: 0.6, w: 0.07, open: 0, tilt: 0.25, raise: 0, skew: 0.5 },
};

export function makeStick({ color = 0x1b1b1f, head = 0xfbfaf6, ink = 0x111114, thick = 1, outline = 0.012, face = 'neutral', scale = 1 } = {}) {
  const body = new THREE.MeshStandardMaterial({ color, roughness: 0.55 });
  const skin = new THREE.MeshStandardMaterial({ color: head, roughness: 0.6 });
  const black = new THREE.MeshBasicMaterial({ color: ink });
  const hull = new THREE.MeshBasicMaterial({ color: ink, side: THREE.BackSide });
  const R = 0.034 * thick;

  const root = new THREE.Group(); root.scale.setScalar(scale);
  const pelvis = new THREE.Group(); pelvis.position.y = 0.95; root.add(pelvis);
  const spine = new THREE.Group(); pelvis.add(spine);
  const chest = new THREE.Group(); chest.position.y = 0.2; spine.add(chest);
  const j = { root, pelvis, spine, chest };
  // the body line: pelvis to neck, in two pieces so the spine and chest can bend
  const lower = limb(R * 1.1, 0.2, body); lower.position.y = 0.1; spine.add(lower);
  const upper = limb(R * 1.1, 0.36, body); upper.position.y = 0.18; chest.add(upper);
  spine.add(ball(R * 1.15, body));

  // neck and the big round head
  const neck = new THREE.Group(); neck.position.y = 0.36; chest.add(neck);
  const neckM = limb(R * 0.9, 0.08, body); neckM.position.y = 0.04; neck.add(neckM);
  const hd = new THREE.Group(); hd.position.y = 0.06; neck.add(hd);
  const HR = 0.2, HY = 0.2;
  const skull = ball(HR, skin, [0, HY, 0], [1, 1.02, 0.96], 48); hd.add(skull);
  if (outline > 0) { const o = ball(HR + outline, hull, [0, HY, 0], [1, 1.02, 0.96], 32); o.userData.noShadow = true; hd.add(o); }
  j.neck = neck; j.head = hd;

  // face: everything sits on the front of the head (+z)
  const faceG = new THREE.Group(); faceG.position.set(0, HY, 0); hd.add(faceG);
  const onHead = (x, y) => [x, y, Math.sqrt(Math.max(0, HR * HR * 0.96 * 0.96 - x * x - y * y)) + 0.002];
  // turn a feature to sit flat on the head: its +z along the head's surface normal (in head space, so it follows the head)
  const Z = new THREE.Vector3(0, 0, 1);
  const flat = o => o.quaternion.setFromUnitVectors(Z, o.position.clone().normalize());
  const eyes = [], brows = [];
  for (const s of [-1, 1]) {
    const eg = new THREE.Group(); eg.position.set(...onHead(s * 0.066, 0.025)); faceG.add(eg);
    const e = ball(0.03, black, [0, 0, 0], [0.8, 1.15, 0.35], 20); eg.add(e);
    const glint = ball(0.008, new THREE.MeshBasicMaterial({ color: 0xffffff }), [0.008, 0.014, 0.01]); eg.add(glint);
    flat(eg); eyes.push({ g: eg, e, glint, x: s * 0.066 });
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.05, 4, 8), black);
    b.rotation.z = Math.PI / 2; const bg = new THREE.Group(); bg.add(b); faceG.add(bg); brows.push({ g: bg, s });
  }
  // mouth: a curved line (torus arc) plus an open mouth shape for talking and shock
  let arc = null; const mouthG = new THREE.Group(); faceG.add(mouthG);
  const open = ball(0.04, black, [0, 0, 0], [1, 1, 0.3], 24); mouthG.add(open);
  const tongue = ball(0.022, new THREE.MeshStandardMaterial({ color: 0xd8585f, roughness: 0.7 }), [0, -0.012, 0.004], [1.2, 0.6, 0.3]); open.add(tongue);
  let F = { ...FACES.neutral }, talk = 0, lookX = 0, lookY = 0, blink = 0;

  function layout() {
    // eyes: follow the look, close with the blink
    for (const E of eyes) {
      E.g.position.set(...onHead(E.x + lookX * 0.03, 0.025 + lookY * 0.025));
      flat(E.g);
      E.e.scale.set(0.8, 1.15 * Math.max(0.08, 1 - blink), 0.35); E.glint.visible = blink < 0.5;
    }
    for (const B of brows) {
      const y = 0.085 + F.raise + (F.open > 0.6 ? 0.012 : 0);
      B.g.position.set(...onHead(B.s * 0.066, y)); flat(B.g);
      B.g.rotateZ(B.s * F.tilt * 0.6);
    }
    // the line of the mouth: a torus arc whose bend is the curve
    const c = F.curve, w = F.w * (1 - Math.min(1, talk) * 0.3);
    if (arc) { mouthG.remove(arc); arc.geometry.dispose(); }
    const bend = Math.max(0.15, Math.abs(c)) * 1.6, r = w / Math.sin(bend / 2) / 2;
    const geo = new THREE.TorusGeometry(r, 0.0085, 6, 24, bend);
    geo.rotateZ(c >= 0 ? -Math.PI / 2 - bend / 2 : Math.PI / 2 - bend / 2);   // smile: the bottom of a circle; frown: the top
    geo.translate(0, c >= 0 ? r : -r, 0);
    arc = new THREE.Mesh(geo, black); mouthG.add(arc);
    const o = Math.max(F.open, talk);
    open.visible = o > 0.05; open.scale.set(F.open > 0.6 ? 0.85 : 1.0 + o * 0.2, 0.15 + o * 0.85, 0.3);
    arc.visible = o < 0.25;
    mouthG.position.set(...onHead((F.skew || 0) * 0.02, -0.07 - o * 0.01)); flat(mouthG);
    if (F.skew) mouthG.rotateZ(F.skew * 0.25);
  }

  // arms from a shoulder point near the neck, legs from one hip point
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    const sh = new THREE.Group(); sh.position.set(s * 0.035, 0.26, 0); chest.add(sh);
    sh.add(limb(R, 0.3, body)); sh.add(ball(R * 1.02, body));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    el.add(limb(R, 0.27, body)); el.add(ball(R * 1.02, body));
    const wr = new THREE.Group(); wr.position.y = -0.27; el.add(wr);
    wr.add(ball(R * 1.75, body, [0, -0.03, 0], [0.9, 1.1, 0.8]));          // a round hand
    j[k + 'Sh'] = sh; j[k + 'El'] = el; j[k + 'Wr'] = wr;
    const hip = new THREE.Group(); hip.position.set(s * 0.03, -0.0, 0); pelvis.add(hip);
    hip.add(limb(R * 1.05, 0.44, body));
    const kn = new THREE.Group(); kn.position.y = -0.44; hip.add(kn);
    kn.add(limb(R * 1.05, 0.45, body)); kn.add(ball(R * 1.06, body));
    const an = new THREE.Group(); an.position.y = -0.45; kn.add(an);
    an.add(ball(R * 1.9, body, [0, -0.025, 0.04], [0.9, 0.55, 1.6]));       // a little oval foot
    j[k + 'Hip'] = hip; j[k + 'Kn'] = kn; j[k + 'An'] = an;
  }
  shadowAll(root);

  root.userData.tag = 'person'; hd.userData.face = true;
  const stick = {
    root, j, isStick: true,
    setPose(p = {}) {
      for (const k of ['pelvis', 'spine', 'chest', 'neck', 'head', 'lSh', 'lEl', 'lWr', 'rSh', 'rEl', 'rWr', 'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn']) {
        const v = p[k] || [0, 0, 0]; j[k].rotation.set(v[0], v[1], v[2], 'YXZ');
      }
      j.pelvis.position.y = 0.95 + (p.drop || 0);
    },
    setFace(name) { F = { ...(FACES[name] || FACES.neutral) }; layout(); },
    blendFace(a, b, t) { const A = FACES[a], B = FACES[b]; F = {}; for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) F[k] = (A[k] || 0) + ((B[k] || 0) - (A[k] || 0)) * t; layout(); },
    setMouth(v) { talk = v; layout(); },      // talking: 0 closed .. 1 open
    setLook(x, y) { lookX = x; lookY = y; layout(); },
    setBlink(v) { blink = v; layout(); },
  };
  stick.setPose({}); stick.setFace(face);
  return stick;
}

// talking mouth from time: a cheap syllable flap, 0..1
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
// more ready poses (merge with STAND): wave with the right arm, shrug, point forward, hands on head (shock), fists up
export const POSES = {
  wave: t => ({ rSh: [-0.25, 0, -2.15], rEl: [0, 0, -0.35 - Math.sin(t * 9) * 0.4] }),
  shrug: { lSh: [0, 0, 0.5], rSh: [0, 0, -0.5], lEl: [-1.4, 0, 0.6], rEl: [-1.4, 0, -0.6], chest: [0, 0, 0], head: [0, 0, 0.15] },
  point: { rSh: [-1.5, 0, -0.1], rEl: [-0.05, 0, 0] },
  shockHands: { lSh: [-0.3, 0, 2.6], rSh: [-0.3, 0, -2.6], lEl: [-0.4, 0, 1.9], rEl: [-0.4, 0, -1.9], head: [-0.1, 0, 0] },
  fists: { lSh: [-0.9, 0, 0.3], rSh: [-0.9, 0, -0.3], lEl: [-1.9, 0, 0], rEl: [-1.9, 0, 0], spine: [0.08, 0, 0] },
  sit: { lHip: [-1.5, 0, 0.08], rHip: [-1.5, 0, -0.08], lKn: [1.5, 0, 0], rKn: [1.5, 0, 0], drop: -0.45 },
  think: { rSh: [-0.6, 0, -0.1], rEl: [-2.3, 0, 0.3], lSh: [-0.2, 0, 0.5], lEl: [-1.6, 0, -0.4], head: [0.1, 0, 0.12] },
};
