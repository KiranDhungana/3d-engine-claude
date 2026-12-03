// Chimp kit (made in code, reusable): a cartoon chimpanzee with a jointed body, an expressive face and outfits, plus props.
//   chimp({ kind, scale, seed }) - stands on y=0 facing +z, ~1.4 m at scale 1. kinds: plain prof scientist suit doctor president
//     worker tourist mom kid student. c.play(t, beats) where a beat is { at, do, legs, mood, look, talk, opt }:
//     do: idle explain clap cheer hoot point write type throw wave think shrug cross shock facepalm present hold phone
//     legs: stand walk sit; mood: happy grin sad angry shock proud smug confused scared excited; look: world point [x,y,z] or object;
//     talk: true (mouth flaps). c.hold('r'|'l', obj) puts obj in a hand (hand origin = palm centre; fingers point -y).
//   Props: banana bananaBunch bananaPile whiteboard laptop phoneBox schoolDesk box clipboard fries fry sign textPlane hologram
//     podium flagTex monkeyCity zooEnclosure barsWall screenCanvas calendarFlip
import * as THREE from 'three';
import { labelTex } from './things.js';

const PI = Math.PI;
const R = seed => { let a = seed * 9301 + 49297; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; };
const std = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const basic = color => new THREE.MeshBasicMaterial({ color });
const sph = (r, m, p = [0, 0, 0], s = [1, 1, 1], seg = 24) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg / 2), m); x.position.set(...p); x.scale.set(...s); return x; };
const box = (w, h, d, m, p = [0, 0, 0], r = [0, 0, 0]) => { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.position.set(...p); x.rotation.set(...r); return x; };
const cyl = (r0, r1, h, m, p = [0, 0, 0], seg = 16) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); x.position.set(...p); return x; };
const cap = (r, len, m, p = [0, 0, 0]) => { const x = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), m); x.position.set(...p); return x; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const shadowAll = o => { o.traverse(c => { if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

export function textPlane(text, { w = 1, h = 0.3, fg = '#ffffff', bg = null, font = '900 110px Arial Black, Arial', lines = null, px = 512, side = THREE.FrontSide } = {}) {
  const tex = labelTex(text, { bg, fg, font, w: px, h: Math.round(px * h / w), lines });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: !bg, toneMapped: false, side }));
  m.userData.text = true; m.userData.noShadow = true; return m;
}
// a canvas texture you draw on: const S = screenCanvas(1024, 640, (x, w, h, arg) => {...}); S.draw(arg) redraws when arg changes
export function screenCanvas(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; let last;
  return { tex, canvas: c, draw(arg) { const k = JSON.stringify(arg ?? 0); if (k === last) return; last = k; x.clearRect(0, 0, w, h); fn(x, w, h, arg); tex.needsUpdate = true; } };
}

// ---------- the chimp ----------
const KIND = {
  plain: {}, prof: { coat: 0xf4f4f0, glasses: true, tuft: true }, scientist: { coat: 0xf0f0ec }, student: { glasses: true, bowtie: 0xc0262e },
  suit: { suit: 0x1f2a44, tie: 0xc0262e }, doctor: { scrubs: 0x3aa6a0, steth: true }, president: { suit: 0x1a1a22, tie: 0x2e5fc0, sash: true },
  worker: { vest: 0xff7a1a, hardhat: 0xffc21a }, tourist: { shirt: 0x2fa0d8, camera: true }, mom: { dress: 0xe05a8a, bow: 0xff7ab0 }, kid: { cap: 0xe8402a, shirt: 0xf2c230 },
};
const REST = { y: 0, sp: [0, 0, 0], ch: [0, 0, 0], hd: [0, 0, 0], lSh: [0, 0, 0.14], lEl: -0.3, rSh: [0, 0, -0.14], rEl: -0.3, lHip: [0, 0, 0.04], lKn: 0, rHip: [0, 0, -0.04], rKn: 0, lH: 0.7, rH: 0.7 };
const S = Math.sin;
export const CHIMP_ACTS = {
  idle: (u, t) => ({ ch: [0.03 * S(t * 1.6), 0, 0], hd: [0.03 * S(t * 0.9), 0.12 * S(t * 0.55), 0.04 * S(t * 0.7)], lSh: [0.05 * S(t * 1.2), 0, 0.14], rSh: [0.05 * S(t * 1.3 + 1), 0, -0.14] }),
  explain: (u, t) => ({ ch: [0.05, 0.12 * S(t * 1.4), 0], hd: [0.05 * S(t * 3.1), 0.1 * S(t * 1.1), 0.06 * S(t * 2.3)], rSh: [-0.75 + 0.25 * S(t * 3), 0.2, -0.35], rEl: -1.1 + 0.35 * S(t * 3.4), rH: 0.15, lSh: [-0.35 + 0.15 * S(t * 2.4 + 1), 0, 0.35], lEl: -0.9, lH: 0.2 }),
  clap: (u, t) => { const c = 0.5 + 0.5 * S(t * 17); return { y: 0.015 * c, ch: [0.08, 0, 0], hd: [-0.08, 0, 0.05 * S(t * 4)], lSh: [-1.15, 0, -0.1 - 0.42 * c], lEl: -1.0, rSh: [-1.15, 0, 0.1 + 0.42 * c], rEl: -1.0, lH: 0.1, rH: 0.1 }; },
  cheer: (u, t) => { const b = Math.abs(S(t * 6)); return { y: 0.05 * b, ch: [-0.12, 0, 0], hd: [-0.25, 0, 0.1 * S(t * 3)], lSh: [-2.6 - 0.2 * b, 0, 0.45], lEl: -0.3, rSh: [-2.6 - 0.2 * b, 0, -0.45], rEl: -0.3, lH: 1.4, rH: 1.4 }; },
  hoot: (u, t) => { const b = Math.abs(S(t * 7)), a = S(t * 7); return { y: 0.09 * b, ch: [-0.1, 0, 0.08 * a], hd: [-0.3, 0, 0.12 * a], lSh: [-2.3 - 0.5 * a, 0, 0.6], lEl: -0.5, rSh: [-2.3 + 0.5 * a, 0, -0.6], rEl: -0.5, lH: 0.1, rH: 0.1 }; },
  point: (u, t) => ({ ch: [0, 0.15, 0], hd: [0, 0.1, 0], rSh: [-1.5 + 0.05 * S(t * 4), 0, -0.12], rEl: -0.08, rH: -1, lSh: [-0.2, 0, 0.25], lEl: -0.6 }),
  write: (u, t) => ({ ch: [-0.05, 0.1, 0], hd: [-0.08, 0.05, 0.05], rSh: [-1.95 + 0.12 * S(t * 6), 0, -0.25 + 0.12 * S(t * 6 + 1.6)], rEl: -0.4, rH: 1.2, lSh: [-0.15, 0, 0.2], lEl: -0.5 }),
  type: (u, t) => ({ ch: [0.18, 0, 0], hd: [0.2, 0, 0], lSh: [-0.95, 0.1, -0.15], lEl: -0.85 + 0.12 * S(t * 31), rSh: [-0.95, -0.1, 0.15], rEl: -0.85 + 0.12 * S(t * 29 + 1), lH: 0.4, rH: 0.4 }),
  throw: (u, t, o = {}) => { const p = o.p || 1.4, w = (u % p) / p, up = clamp(w / 0.45), fw = clamp((w - 0.45) / 0.15);
    return { ch: [0.15 * fw - 0.1 * up, 0.35 * up - 0.6 * fw, 0], rSh: [-0.3 - 2.6 * up + 1.6 * fw, 0, -0.3], rEl: -1.6 * up + 1.4 * fw, rH: 1.2 - fw, lSh: [-0.8 * up, 0, 0.3], lEl: -0.6 }; },
  wave: (u, t) => ({ hd: [0, 0, 0.1], rSh: [-0.2, 0, -2.5 + 0.28 * S(t * 9)], rEl: -0.35, rH: 0, lSh: [0, 0, 0.14] }),
  think: (u, t) => ({ hd: [-0.15, 0.1, 0.18], rSh: [-1.05, 0.25, 0.2], rEl: -2.25, rH: 1.2, lSh: [-0.35, -0.8, 0.1], lEl: -1.5 }),
  shrug: (u, t) => ({ hd: [0, 0, 0.2], ch: [0, 0, 0], lSh: [-0.35, 0, 0.65], lEl: -1.25, rSh: [-0.35, 0, -0.65], rEl: -1.25, lH: 0, rH: 0 }),
  cross: (u, t) => ({ ch: [-0.08, 0, 0], hd: [-0.08, 0, 0.05], lSh: [-0.35, -0.95, 0.12], lEl: -1.75, rSh: [-0.25, 0.95, -0.12], rEl: -1.75, lH: 1.2, rH: 1.2 }),
  shock: (u, t) => ({ y: 0.02, ch: [-0.12, 0, 0], hd: [-0.15, 0, 0], lSh: [-0.7, 0, 0.75], lEl: -1.7, rSh: [-0.7, 0, -0.75], rEl: -1.7, lH: 0, rH: 0 }),
  facepalm: (u, t) => ({ ch: [0.12, 0, 0], hd: [0.35, 0, 0], rSh: [-1.35, 0.3, 0.1], rEl: -2.3, rH: 0, lSh: [0, 0, 0.14] }),
  present: (u, t) => ({ ch: [0, -0.12, 0], hd: [0, -0.1, 0.05], rSh: [-0.9, 0, -0.75], rEl: -0.35, rH: 0, lSh: [-0.2, 0, 0.2], lEl: -0.5 }),
  hold: (u, t) => ({ ch: [0.05, 0, 0], hd: [0.15, 0, 0], lSh: [-1.0, 0, -0.3], lEl: -0.8, rSh: [-1.0, 0, 0.3], rEl: -0.8, lH: 0.9, rH: 0.9 }),
  phone: (u, t) => ({ ch: [0.1, 0, 0], hd: [0.3, 0, 0.05], rSh: [-0.75, 0, 0.25], rEl: -1.4, rH: 1.1, lSh: [-0.15, 0, 0.2], lEl: -0.6 }),
  lift: (u, t) => ({ ch: [-0.05, 0, 0], hd: [-0.1, 0, 0], rSh: [-2.3, 0, -0.2], rEl: -0.5, rH: 1.1, lSh: [-0.6, 0, 0.3], lEl: -0.8, lH: 0 }),
};
const LEGS = {
  stand: () => ({}),
  walk: (t) => { const w = t * 7.5, s = S(w); return { y: 0.02 * Math.abs(Math.cos(w)), lHip: [-0.5 * s, 0, 0.04], rHip: [0.5 * s, 0, -0.04], lKn: 0.6 * Math.max(0, S(w + 1.2)), rKn: 0.6 * Math.max(0, -S(w + 1.2)), sp: [0.06, 0, 0.05 * s] }; },
  sit: () => ({ lHip: [-1.45, 0, 0.12], rHip: [-1.45, 0, -0.12], lKn: 1.35, rKn: 1.35 }),
};
const ARMS_FREE = ['lSh', 'lEl', 'rSh', 'rEl', 'lH', 'rH'];
const lerp = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
function poseOf(b, t) {
  const u = t - b.at, A = typeof b.do === 'function' ? b.do : (CHIMP_ACTS[b.do] || CHIMP_ACTS.idle), L = LEGS[b.legs || 'stand'];
  const P = { ...REST, ...A(u, t, b.opt || {}) }, Lp = L(t); for (const k in Lp) { if (k === 'sp') P.sp = P.sp.map((v, i) => v + Lp.sp[i]); else if (k === 'y') P.y += Lp.y; else P[k] = Lp[k]; }
  if (b.legs === 'walk' && !b.do) { const w = t * 7.5; P.lSh = [0.4 * S(w), 0, 0.14]; P.rSh = [-0.4 * S(w), 0, -0.14]; }
  return P;
}

export function chimp({ kind = 'plain', scale = 1, seed = 1, fur = null } = {}) {
  const K = KIND[kind] || {}, r = R(seed), g = new THREE.Group();
  const fc = fur ?? new THREE.Color(0x3a2a1f).offsetHSL(0, (r() - 0.5) * 0.08, (r() - 0.5) * 0.05).getHex();
  const FUR = std(fc, 0.95), FUR2 = std(new THREE.Color(fc).offsetHSL(0, 0, -0.04).getHex(), 0.95), SKIN = std(0xcf9c74, 0.8), SKIN2 = std(0xbc8662, 0.85), DARK = std(0x4a362a, 0.8);
  const black = basic(0x0b0a0a), white = basic(0xffffff);
  const body = new THREE.Group(); g.add(body);
  const spine = new THREE.Group(); spine.position.y = 0.5; body.add(spine);
  spine.add(sph(0.2, FUR, [0, 0.18, 0], [1, 1.15, 0.85]));
  const chest = new THREE.Group(); chest.position.y = 0.28; spine.add(chest);
  chest.add(sph(0.2, FUR, [0, 0.1, 0], [1.15, 0.95, 0.85]));
  const neck = new THREE.Group(); neck.position.set(0, 0.25, 0.02); chest.add(neck);
  const head = new THREE.Group(); neck.add(head);
  head.add(sph(0.19, FUR, [0, 0.17, 0], [1, 1, 0.97]));
  head.add(sph(0.13, SKIN, [0, 0.2, 0.1], [1.25, 0.95, 0.8]));
  head.add(sph(0.11, SKIN, [0, 0.09, 0.14], [1.2, 0.85, 0.85]));
  for (const s of [-1, 1]) head.add(sph(0.009, black, [s * 0.02, 0.125, 0.225]));
  // ears
  for (const s of [-1, 1]) { const e = sph(0.072, SKIN, [s * 0.2, 0.19, 0], [0.45, 1, 0.9]); e.rotation.y = s * 0.3; head.add(e); head.add(sph(0.048, SKIN2, [s * 0.215, 0.19, 0.012], [0.3, 0.9, 0.8])); }
  // eyes, lids, brows
  const E = [];
  for (const s of [-1, 1]) {
    const eye = sph(0.042, white, [s * 0.055, 0.215, 0.19], [1, 1.1, 0.6]); head.add(eye);
    const pupil = sph(0.024, black, [s * 0.055, 0.212, 0.212], [1, 1.1, 0.5]); head.add(pupil);
    const glint = sph(0.0075, white, [s * 0.055 + 0.009, 0.224, 0.224]); head.add(glint);
    const lid = sph(0.044, SKIN2, [s * 0.055, 0.215, 0.19], [1.04, 1.14, 0.63]); head.add(lid);
    const brow = cap(0.013, 0.05, DARK, [s * 0.058, 0.272, 0.2]); brow.rotation.z = PI / 2; head.add(brow);
    E.push({ eye, pupil, glint, lid, brow, s });
  }
  const mouth = sph(0.05, basic(0x3a1010), [0, 0.06, 0.226], [1.2, 0.2, 0.4]); head.add(mouth);
  const teeth = box(0.07, 0.018, 0.01, white, [0, 0.07, 0.243]); head.add(teeth);
  const lip = cap(0.012, 0.07, SKIN2, [0, 0.045, 0.228]); lip.rotation.z = PI / 2; head.add(lip);
  if (K.tuft || r() > 0.5) for (let i = 0; i < 5; i++) head.add(sph(0.04, FUR2, [(i - 2) * 0.035, 0.34 + 0.02 * Math.cos((i - 2) * 0.8), -0.02 + 0.01 * i], [1, 1.4, 1]));
  const faceO = new THREE.Object3D(); faceO.position.set(0, 0.18, 0.2); head.add(faceO); faceO.userData.face = true; { const fb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); fb.position.z = -0.05; fb.userData.noShadow = true; faceO.add(fb); }
  // arms and hands
  const arm = s => {
    const sh = new THREE.Group(); sh.position.set(s * 0.24, 0.15, 0); sh.rotation.order = 'XYZ'; chest.add(sh);
    sh.add(cap(0.058, 0.24, FUR, [0, -0.15, 0]));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el); el.add(cap(0.05, 0.22, FUR, [0, -0.14, 0]));
    const hand = new THREE.Group(); hand.position.y = -0.3; el.add(hand); hand.userData.hand = true;
    hand.add(sph(0.05, DARK, [0, -0.01, 0], [1, 1.2, 0.7]));
    const fingers = []; for (let i = 0; i < 4; i++) { const f = new THREE.Group(); f.position.set((i - 1.5) * 0.022, -0.05, 0); hand.add(f); f.add(cap(0.012, 0.045, DARK, [0, -0.028, 0])); fingers.push(f); }
    const th = new THREE.Group(); th.position.set(-s * 0.04, -0.01, 0.025); th.rotation.z = -s * 0.6; hand.add(th); th.add(cap(0.012, 0.035, DARK, [0, -0.025, 0]));
    return { sh, el, hand, fingers, th };
  };
  const AL = arm(1), AR = arm(-1);
  const leg = s => {
    const hip = new THREE.Group(); hip.position.set(s * 0.11, 0.5, 0); body.add(hip); hip.add(cap(0.07, 0.14, FUR, [0, -0.12, 0]));
    const kn = new THREE.Group(); kn.position.y = -0.24; hip.add(kn); kn.add(cap(0.055, 0.14, FUR, [0, -0.11, 0]));
    const foot = box(0.11, 0.05, 0.2, DARK, [0, -0.235, 0.05]); kn.add(foot); return { hip, kn };
  };
  const LL = leg(1), LR = leg(-1);
  // outfits
  const shell = (col, open, rough = 0.8) => { const m = std(col, rough, { side: THREE.DoubleSide });
    const ph0 = open ? PI / 2 + 0.32 : 0, phL = open ? 2 * PI - 0.64 : 2 * PI;
    const up = new THREE.Mesh(new THREE.SphereGeometry(0.212, 28, 14, ph0, phL, 0.35, PI - 0.6), m); up.position.y = 0.1; up.scale.set(1.15, 0.98, 0.88); chest.add(up);
    const th0 = open ? 0.3 : 0, thL = open ? 2 * PI - 0.6 : 2 * PI;
    const lo = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.27, 0.5, 28, 1, true, th0, thL), m); lo.position.y = 0.08; lo.scale.z = 0.88; spine.add(lo);
    return m; };
  const sleeves = (m, long) => { for (const A of [AL, AR]) { A.sh.add(cap(0.066, 0.22, m, [0, -0.15, 0])); if (long) A.el.add(cap(0.058, 0.18, m, [0, -0.12, 0])); } };
  if (K.coat) { const m = shell(K.coat, true, 0.85); sleeves(m, true); for (const s of [-1, 1]) { const lap = box(0.06, 0.2, 0.01, m, [s * 0.075, 0.2, 0.19], [0.25, 0, s * 0.35]); chest.add(lap); }
    const pocket = box(0.06, 0.05, 0.01, m, [0.13, 0.1, 0.205], [0.3, 0.4, 0]); chest.add(pocket); chest.add(cyl(0.006, 0.006, 0.06, std(0x2050c0, 0.4), [0.13, 0.15, 0.21])); }
  if (K.suit) { const m = shell(K.suit, false, 0.6); sleeves(m, true);
    const shirt = new THREE.Mesh(new THREE.CircleGeometry(0.07, 3), basic(0xffffff)); shirt.rotation.z = -PI / 2; shirt.position.set(0, 0.215, 0.183); shirt.rotation.x = -0.35; shirt.scale.set(1.6, 1, 1); chest.add(shirt);
    for (const A of [AL, AR]) A.el.add(cyl(0.054, 0.054, 0.025, white, [0, -0.26, 0])); }
  if (K.tie) { const tm = std(K.tie, 0.5); chest.add(box(0.03, 0.025, 0.02, tm, [0, 0.235, 0.19], [-0.35, 0, 0])); const tl = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.2, 4), tm); tl.rotation.set(PI - 0.2, PI / 4, 0); tl.scale.z = 0.35; tl.position.set(0, 0.12, 0.2); chest.add(tl); }
  if (K.bowtie) { const tm = std(K.bowtie, 0.5); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.05, 8), tm); b.rotation.z = s * PI / 2; b.position.set(s * 0.025, 0.24, 0.19); chest.add(b); } }
  if (K.scrubs) { const m = shell(K.scrubs, false, 0.85); sleeves(m, false); const v = new THREE.Mesh(new THREE.CircleGeometry(0.05, 3), FUR); v.rotation.z = -PI / 2; v.position.set(0, 0.22, 0.185); v.rotation.x = -0.35; chest.add(v); }
  if (K.steth) { const sm = std(0x202024, 0.4); const tor = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.008, 6, 24, PI * 1.2), sm); tor.rotation.set(0.25, 0, -PI * 0.1 - PI); tor.position.set(0, 0.25, 0.08); chest.add(tor); chest.add(cyl(0.022, 0.022, 0.01, std(0xc0c0c8, 0.3, { metalness: 0.8 }), [0.05, 0.08, 0.2])); chest.children[chest.children.length - 1].rotation.x = PI / 2; }
  if (K.sash) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.022, 6, 32), std(0xc0262e, 0.5)); s.rotation.set(0, 0, 0.75); s.scale.z = 0.9; s.position.y = 0.1; chest.add(s);
    const s2 = new THREE.Mesh(new THREE.TorusGeometry(0.217, 0.007, 6, 32), std(0xffffff, 0.5)); s2.rotation.copy(s.rotation); s2.scale.z = 0.92; s2.position.y = 0.1; chest.add(s2);
    const medal = cyl(0.026, 0.026, 0.008, std(0xe8c050, 0.3, { metalness: 0.7 }), [-0.09, 0.03, 0.18]); medal.rotation.x = PI / 2; chest.add(medal); }
  if (K.vest) { const m = shell(K.vest, true, 0.7); for (const s of [-1, 1]) chest.add(box(0.03, 0.2, 0.01, std(0xe8f0f0, 0.3), [s * 0.1, 0.1, 0.19], [0.2, 0, 0])); }
  if (K.shirt) { const m = shell(K.shirt, false, 0.8); sleeves(m, false); if (kind === 'tourist') for (let i = 0; i < 8; i++) { const fl = sph(0.022, std([0xffe14d, 0xff5a8a, 0xffffff][i % 3], 0.7), [(r() - 0.5) * 0.3, 0.02 + r() * 0.22, 0.18], [1, 1, 0.3]); chest.add(fl); } }
  if (K.dress) { const m = shell(K.dress, false, 0.8); const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.36, 0.3, 24, 1, true), m); sk.position.y = -0.12; spine.add(sk); chest.add(new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 24), std(0xffffff, 0.2))); chest.children[chest.children.length - 1].position.set(0, 0.24, 0.07); chest.children[chest.children.length - 1].rotation.x = PI / 2 - 0.3; }
  if (K.camera) { const cm = box(0.1, 0.07, 0.05, std(0x202024, 0.4), [0.03, 0.02, 0.2]); chest.add(cm); const lens = cyl(0.025, 0.025, 0.04, std(0x101014, 0.3), [0.03, 0.02, 0.235]); lens.rotation.x = PI / 2; chest.add(lens); }
  if (K.glasses) { const gm = basic(0x111111); for (const s of [-1, 1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 8, 24), gm); ring.position.set(s * 0.056, 0.215, 0.23); head.add(ring); }
    const br = cap(0.005, 0.02, gm, [0, 0.22, 0.235]); br.rotation.z = PI / 2; head.add(br);
    for (const s of [-1, 1]) { const arm_ = box(0.006, 0.006, 0.2, gm, [s * 0.11, 0.22, 0.13]); head.add(arm_); } }
  if (K.hardhat) { const hm = std(K.hardhat, 0.4); const d = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 12, 0, 2 * PI, 0, PI / 2), hm); d.position.y = 0.24; d.scale.set(1.05, 0.85, 1.05); head.add(d); const rim = cyl(0.24, 0.24, 0.015, hm, [0, 0.245, 0.02], 28); head.add(rim); }
  if (K.cap) { const hm = std(K.cap, 0.6); const d = new THREE.Mesh(new THREE.SphereGeometry(0.195, 24, 12, 0, 2 * PI, 0, PI / 2), hm); d.position.y = 0.23; head.add(d); const bill = cyl(0.12, 0.12, 0.012, hm, [0, 0.24, 0.2], 20); bill.scale.z = 0.7; head.add(bill); }
  if (K.bow) { for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 10), std(K.bow, 0.5)); b.rotation.z = s * PI / 2; b.position.set(0.08 + s * 0.04, 0.35, 0.02); head.add(b); } head.add(sph(0.02, std(K.bow, 0.5), [0.08, 0.35, 0.02])); }
  g.scale.setScalar(scale); shadowAll(g);
  g.userData.tag = 'person';

  let mood = 'happy', blink = 0, lx = 0, ly = 0, talkV = 0;
  const MOOD = { // brow angle, brow y, pupil size, lid, mouth sx, sy, teeth
    neutral: [0, 0, 1, 0.15, 1, 0.25, 0], happy: [-0.15, 0.005, 1, 0.1, 1.4, 0.5, 1], grin: [-0.2, 0.01, 1, 0.2, 1.7, 0.7, 1], sad: [-0.5, 0.008, 1, 0.35, 0.9, 0.2, 0],
    angry: [0.55, -0.01, 0.85, 0.35, 1.1, 0.4, 1], shock: [-0.1, 0.025, 0.55, 0, 0.9, 1.3, 0], proud: [-0.2, 0.01, 1, 0.45, 1.3, 0.35, 0], smug: [0.25, 0, 1, 0.5, 1.4, 0.3, 0],
    confused: [0.4, 0.012, 0.9, 0.1, 0.8, 0.3, 0], scared: [-0.55, 0.02, 0.55, 0, 1.0, 0.8, 1], excited: [-0.3, 0.02, 1.1, 0, 1.6, 1.0, 1], sleepy: [0, -0.005, 1, 0.75, 0.9, 0.2, 0],
  };
  const lay = () => {
    const M = MOOD[mood] || MOOD.neutral;
    for (const e of E) {
      const conf = mood === 'confused' ? e.s * 0.01 : 0;
      e.brow.rotation.z = PI / 2 + e.s * M[0]; e.brow.position.y = 0.272 + M[1] + (mood === 'confused' && e.s > 0 ? 0.015 : 0);
      const ps = M[2], dx = lx * 0.013, dy = ly * 0.011;
      e.pupil.scale.set(ps, ps * 1.1, 0.5); e.pupil.position.set(e.s * 0.055 + dx, 0.212 + dy, 0.212);
      e.glint.position.set(e.s * 0.055 + dx + 0.009 * ps, 0.224 + dy, 0.224);
      const cl = Math.max(blink, M[3]);
      e.lid.scale.y = 1.14 * Math.max(0.01, cl); e.lid.position.y = 0.215 + 0.048 * (1 - cl); e.pupil.visible = e.glint.visible = cl < 0.85;
    }
    const tv = talkV; mouth.scale.set(1.2 * M[4] * (1 - tv * 0.2), Math.max(0.12, M[5] * 0.4 + tv * 0.9), 0.4); teeth.visible = M[6] > 0 || tv > 0.4; teeth.scale.x = M[4] * 0.8;
    lip.position.y = 0.045 - mouth.scale.y * 0.03;
  };
  g.mood = n => { mood = n; lay(); return g; };
  g.blink = v => { blink = v; lay(); return g; };
  g.look = (x, y) => { lx = clamp(x, -1, 1); ly = clamp(y, -1, 1); lay(); return g; };
  g.talk = v => { talkV = v; lay(); return g; };
  g.head = head; g.chest = chest; g.spine = spine; g.face = faceO; g.hands = { l: AL.hand, r: AR.hand }; g.arms = { l: AL, r: AR };
  g.hold = (side, obj, off = [0, -0.06, 0.03], rot = [0, 0, 0]) => { (side === 'l' ? AL : AR).hand.add(obj); obj.position.set(...off); obj.rotation.set(...rot); return obj; };
  const _v = new THREE.Vector3(), _w = new THREE.Vector3();
  g.set = P => {
    body.position.y = P.y; spine.rotation.set(...P.sp); chest.rotation.set(...P.ch); head.rotation.set(...P.hd);
    AL.sh.rotation.set(...P.lSh); AL.el.rotation.x = P.lEl; AR.sh.rotation.set(...P.rSh); AR.el.rotation.x = P.rEl;
    LL.hip.rotation.set(...P.lHip); LL.kn.rotation.x = P.lKn; LR.hip.rotation.set(...P.rHip); LR.kn.rotation.x = P.rKn;
    for (const [A, c] of [[AL, P.lH], [AR, P.rH]]) A.fingers.forEach((f, i) => { f.rotation.x = c < 0 ? (i === 1 ? 0 : -1.6) : -c; });
    return g;
  };
  // beats: [{ at, do, legs, mood, look, talk, opt }]
  g.play = (t, beats, { blend = 0.22 } = {}) => {
    let i = 0; while (i < beats.length - 1 && t >= beats[i + 1].at) i++;
    const b = beats[i], k = i > 0 ? clamp((t - b.at) / blend) : 1, ks = k * k * (3 - 2 * k);
    let P = poseOf(b, t); if (ks < 1) { const Q = poseOf(beats[i - 1], t); const O = {}; for (const key in P) O[key] = lerp(Q[key], P[key], ks); P = O; }
    // look at a point: turn head (and pupils)
    const tg = b.look; if (tg) { const T = tg.isObject3D ? tg.getWorldPosition(_w) : _w.set(...tg); g.updateMatrixWorld(true); g.worldToLocal(_v.copy(T)); const hy = 1.1 + P.y;
      const dx = _v.x, dy = _v.y - hy, dz = _v.z, yaw = Math.atan2(dx, dz), pit = -Math.atan2(dy, Math.hypot(dx, dz));
      P.hd = [P.hd[0] + clamp(pit * 0.6, -0.5, 0.5), P.hd[1] + clamp(yaw * 0.65, -0.9, 0.9), P.hd[2]]; lx = clamp(yaw * 1.3, -1, 1); ly = clamp(-pit * 1.5, -1, 1); }
    else { lx = b.lx ?? 0; ly = b.ly ?? 0; }
    g.set(P); mood = b.mood || mood;
    talkV = b.talk ? clamp(0.5 + 0.5 * S(t * 15 + seed) * S(t * 5.3 + 1.1 * seed)) : 0;
    const bl = (t * 0.9 + seed * 0.37) % 3.1; blink = bl < 0.12 ? S(bl / 0.12 * PI) : 0;
    lay(); return g;
  };
  g.set(REST); lay();
  return g;
}

// ---------- props ----------
export function banana(s = 1) {
  const g = new THREE.Group(), y = std(0xf5d33a, 0.55), br = std(0x5a3a1a, 0.8);
  const cv = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.09, 0.03, 0), new THREE.Vector3(0, -0.04, 0), new THREE.Vector3(0.09, 0.03, 0));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 16, 0.018, 10), y));
  g.add(sph(0.018, y, [-0.09, 0.03, 0])); g.add(sph(0.012, br, [0.095, 0.034, 0])); g.add(cyl(0.008, 0.01, 0.03, br, [-0.1, 0.045, 0])); g.children[3].rotation.z = 0.6;
  g.scale.setScalar(s); return shadowAll(g);
}
export function bananaBunch(n = 5, s = 1) { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const b = banana(s); b.rotation.set(0, 0, (i - (n - 1) / 2) * 0.18); b.position.set(0.0, 0, (i - (n - 1) / 2) * 0.03 * s); b.rotation.x = (i - (n - 1) / 2) * 0.25; g.add(b); } return g; }
export function bananaPile(n = 30, seed = 2) { const g = new THREE.Group(), r = R(seed); for (let i = 0; i < n; i++) { const b = banana(1); const a = r() * 6.28, d = r() * 0.22 * (1 - i / n); b.position.set(Math.cos(a) * d, 0.02 + i * 0.008, Math.sin(a) * d); b.rotation.set(r() * 0.4, r() * 6.28, r() * 0.4); g.add(b); } return g; }
// whiteboard: lines [{ t, c, s, x, y }] (canvas px on a 1024x640 board); b.write(k) shows the first k (0..1) of all characters
export function whiteboard(lines, { w = 1.8, h = 1.12, legs = true } = {}) {
  const total = lines.reduce((a, l) => a + l.t.length, 0);
  const S_ = screenCanvas(1024, 640, (x, W, H, n) => { x.fillStyle = '#e6e8e3'; x.fillRect(0, 0, W, H); let left = n; x.textBaseline = 'middle';
    for (const l of lines) { if (left <= 0) break; const s = l.t.slice(0, left); left -= l.t.length; x.fillStyle = l.c || '#1a2a6a'; x.font = `${l.b ? 900 : 700} ${l.s || 64}px "Comic Sans MS", "Segoe Print", cursive`; x.textAlign = l.a || 'left'; x.fillText(s, l.x ?? 40, l.y); } });
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: S_.tex, toneMapped: false })); face.position.set(0, legs ? 1.45 : 0, 0.022); face.userData.text = true; face.userData.noShadow = true; g.add(face);
  const fr = std(0xb8bcc4, 0.35, { metalness: 0.6 }); const y0 = legs ? 1.45 : 0;
  g.add(box(w + 0.06, 0.04, 0.05, fr, [0, y0 + h / 2 + 0.02, 0])); g.add(box(w + 0.06, 0.04, 0.05, fr, [0, y0 - h / 2 - 0.02, 0])); g.add(box(0.04, h, 0.05, fr, [-w / 2 - 0.01, y0, 0])); g.add(box(0.04, h, 0.05, fr, [w / 2 + 0.01, y0, 0]));
  g.add(box(w, h, 0.02, std(0xe8e8e8, 0.6), [0, y0, 0])); g.add(box(w * 0.5, 0.03, 0.08, fr, [0, y0 - h / 2 - 0.05, 0.04]));
  if (legs) for (const s of [-1, 1]) { g.add(box(0.04, y0 - h / 2, 0.04, fr, [s * w * 0.42, (y0 - h / 2) / 2, 0])); g.add(box(0.04, 0.03, 0.5, fr, [s * w * 0.42, 0.015, 0])); }
  shadowAll(g); face.castShadow = false; g.write = k => S_.draw(Math.round(clamp(k) * total)); g.write(1); g.face = face; return g;
}
// laptop facing +z; draw(x, w, h, arg) paints the screen; l.show(arg)
export function laptop(draw, { w = 0.36, open = 1.85 } = {}) {
  const S_ = screenCanvas(800, 500, draw), g = new THREE.Group(), al = std(0xb9bec6, 0.3, { metalness: 0.7 }), d = w * 0.68;
  g.add(box(w, 0.015, d, al, [0, 0.0075, 0])); g.add(box(w * 0.9, 0.002, d * 0.45, std(0x2a2a2e, 0.6), [0, 0.016, -0.04]));
  const lid = new THREE.Group(); lid.position.set(0, 0.015, -d / 2); lid.rotation.x = PI / 2 - open; g.add(lid);
  lid.add(box(w, d, 0.01, al, [0, d / 2, -0.006])); const scr = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, d * 0.9), new THREE.MeshBasicMaterial({ map: S_.tex, toneMapped: false })); scr.position.set(0, d / 2, 0.0005); scr.userData.text = true; scr.userData.noShadow = true; lid.add(scr);
  shadowAll(g); g.show = a => S_.draw(a); g.screen = scr; g.lid = lid; return g;
}
export function phoneBox(glow = '#5ab0ff') { const g = new THREE.Group(); g.add(box(0.075, 0.15, 0.01, std(0x16161a, 0.3))); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.138), new THREE.MeshBasicMaterial({ color: glow, toneMapped: false })); s.position.z = 0.0055; g.add(s); g.userData.grip = { at: [0, 0, 0], axis: [0, 1, 0], r: 0.03 }; return shadowAll(g); }
export function schoolDesk({ w = 0.7, h = 0.62 } = {}) { const g = new THREE.Group(), wd = std(0xc8975a, 0.6), mt = std(0x6a6e78, 0.4, { metalness: 0.6 });
  g.add(box(w, 0.03, 0.45, wd, [0, h, 0])); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.03, h, 0.03, mt, [sx * (w / 2 - 0.04), h / 2, sz * 0.18]));
  g.add(box(w * 0.8, 0.03, 0.35, wd, [0, h * 0.68, 0.55])); for (const sx of [-1, 1]) g.add(box(0.03, h * 0.68, 0.03, mt, [sx * w * 0.36, h * 0.34, 0.55])); g.add(box(w * 0.8, 0.35, 0.03, wd, [0, h * 0.68 + 0.2, 0.72]));
  return shadowAll(g); }
export function box3(label = '', { s = 0.45, color = 0xb88a55, plant = true } = {}) { const g = new THREE.Group(), m = std(color, 0.85);
  g.add(box(s, s * 0.7, s * 0.8, m, [0, s * 0.35, 0])); for (const sx of [-1, 1]) { const f = box(s * 0.5, 0.008, s * 0.8, m, [sx * s * 0.42, s * 0.72, 0], [0, 0, sx * 0.7]); g.add(f); }
  if (plant) { g.add(cyl(0.05, 0.04, 0.1, std(0xb05030, 0.7), [s * 0.2, s * 0.72, 0])); for (let i = 0; i < 5; i++) g.add(sph(0.04, std(0x3a8a3a, 0.7), [s * 0.2 + Math.sin(i * 1.3) * 0.04, s * 0.8 + i * 0.03, Math.cos(i * 1.3) * 0.04])); g.add(box(0.12, 0.16, 0.02, std(0x202020, 0.5), [-s * 0.15, s * 0.75, 0.05], [0, 0.3, 0.1])); }
  if (label) { const p = textPlane(label, { w: s * 0.8, h: s * 0.2, fg: '#3a2410', font: '900 90px Arial Black, Arial' }); p.position.set(0, s * 0.35, s * 0.405); g.add(p); }
  return shadowAll(g); }
export function clipboard(lines = ['SUBJECT: HUMAN', 'stares at', 'rectangle', '8 HRS ???']) { const g = new THREE.Group(); g.add(box(0.22, 0.3, 0.01, std(0x8a5a30, 0.6)));
  const p = textPlane('', { w: 0.19, h: 0.24, bg: '#fbfbf2', fg: '#203070', font: '700 60px "Comic Sans MS", cursive', lines, px: 384 }); p.position.z = 0.006; p.position.y = -0.01; g.add(p);
  g.add(box(0.08, 0.025, 0.015, std(0xb0b4bc, 0.3, { metalness: 0.8 }), [0, 0.14, 0.008])); return shadowAll(g); }
export function fry() { const f = box(0.008, 0.075, 0.008, std(0xf2c24a, 0.6)); f.castShadow = true; return f; }
export function fries() { const g = new THREE.Group(); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.09, 4, 1, true), std(0xd8262a, 0.6, { side: THREE.DoubleSide })); c.rotation.y = PI / 4; c.scale.z = 0.6; c.position.y = 0.045; g.add(c);
  const r = R(3); for (let i = 0; i < 12; i++) { const f = fry(); f.position.set((r() - 0.5) * 0.05, 0.1, (r() - 0.5) * 0.025); f.rotation.set((r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4); g.add(f); } return shadowAll(g); }
// a sign on a post (or a board without one)
export function sign(lines, { w = 1.2, h = 0.5, bg = '#2f6a3a', fg = '#ffffff', post = 1.2, font = '900 90px Arial Black, Arial' } = {}) { const g = new THREE.Group();
  const p = textPlane(lines[0], { w, h, bg, fg, font, lines: lines.length > 1 ? lines : null, px: 768 }); p.position.set(0, post + h / 2, 0.016); g.add(p);
  g.add(box(w + 0.05, h + 0.05, 0.03, std(0x5a3a22, 0.7), [0, post + h / 2, 0])); if (post > 0) g.add(box(0.07, post, 0.07, std(0x5a3a22, 0.7), [0, post / 2, -0.02]));
  shadowAll(g); p.castShadow = false; g.board = p; return g; }
export function hologram(color = 0x48e0ff) { const g = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.85, toneMapped: false });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), m); core.position.y = 0.45; g.add(core);
  const rings = [0, 1, 2].map(i => { const r_ = new THREE.Mesh(new THREE.TorusGeometry(0.32 + i * 0.06, 0.004, 6, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, toneMapped: false })); r_.position.y = 0.45; g.add(r_); return r_; });
  const base = cyl(0.25, 0.3, 0.06, std(0x30343c, 0.3, { metalness: 0.8 }), [0, 0.03, 0], 32); g.add(base);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.4, 32, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); beam.position.y = 0.26; g.add(beam);
  g.traverse(c => { if (c.isMesh) c.userData.noShadow = true; });
  g.update = t => { core.rotation.set(t * 0.4, t * 0.9, 0); rings.forEach((r_, i) => r_.rotation.set(PI / 2 + 0.5 * Math.sin(t + i), t * (0.6 + i * 0.3), 0)); }; return g; }
export function flagTex() { const c = document.createElement('canvas'); c.width = 384; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#f5c518'; x.fillRect(0, 0, 384, 256); x.fillStyle = '#3a2a1f'; x.fillRect(0, 0, 128, 256); x.fillStyle = '#f5c518'; x.font = '900 120px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.beginPath(); x.ellipse(250, 128, 70, 28, -0.5, 0, 7); x.strokeStyle = '#3a2a1f'; x.lineWidth = 18; x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export function podium(label = 'PRESIDENT') { const g = new THREE.Group(); g.add(box(0.7, 1.05, 0.45, std(0x5a3420, 0.5), [0, 0.525, 0]));
  const seal = new THREE.Mesh(new THREE.CircleGeometry(0.18, 32), new THREE.MeshBasicMaterial({ map: labelTex('🍌', { bg: '#1a2a5a', fg: '#f5c518', font: '900 150px Arial', w: 256, h: 256 }), toneMapped: false })); seal.position.set(0, 0.66, 0.228); g.add(seal);
  const p = textPlane(label, { w: 0.6, h: 0.1, fg: '#f5d070', font: '900 70px Georgia' }); p.position.set(0, 0.38, 0.228); g.add(p);
  for (const s of [-1, 1]) { const m = cyl(0.008, 0.008, 0.25, std(0x202020, 0.3), [s * 0.08, 1.15, 0.12]); m.rotation.x = -0.4; g.add(m); g.add(sph(0.02, std(0x202020, 0.5), [s * 0.08, 1.27, 0.17])); }
  return shadowAll(g); }
// a monkey city: towers with lit windows, a banana tower, a dome; returns group with update(t)
export function monkeyCity({ seed = 5, n = 40 } = {}) { const g = new THREE.Group(), r = R(seed);
  const winTex = (col) => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 64, 128); for (let i = 0; i < 4; i++) for (let j = 0; j < 12; j++) { x.fillStyle = r() > 0.45 ? '#ffd88a' : '#3a4458'; x.fillRect(6 + i * 14, 6 + j * 10, 9, 6); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const cols = ['#c9a66b', '#a8774a', '#d8c39a', '#8a6a52', '#b9b0a0'];
  for (let i = 0; i < n; i++) { const a = (i / n) * PI * 1.4 - PI * 0.7 + (r() - 0.5) * 0.1, d = 9 + r() * 14, w = 1.2 + r() * 1.8, h = 3 + r() * 11 * (1 - d / 30);
    const t = winTex(cols[i % cols.length]); t.repeat.set(Math.round(w), Math.round(h / 2));
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: 0x332200, emissiveIntensity: 0.15 })); b.position.set(Math.sin(a) * d, h / 2, -Math.cos(a) * d - 4); g.add(b); }
  // the banana tower
  const cv = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.6, 6, 0), new THREE.Vector3(0.2, 12, 0), new THREE.Vector3(-1.6, 16.5, 0)]);
  const bt = new THREE.Mesh(new THREE.TubeGeometry(cv, 48, 1.2, 20), std(0xf5d33a, 0.35, { metalness: 0.2 })); bt.position.set(0.5, 0, -9); g.add(bt); g.add(sph(1.2, std(0x5a3a1a, 0.6), [-1.1, 16.5, -9]));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.12, 8, 32), std(0x48e0ff, 0.2, { emissive: 0x48e0ff, emissiveIntensity: 1.5 })); ring.rotation.x = PI / 2; ring.position.set(1.1, 8, -9); g.add(ring);
  // dome (government)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.4, 32, 16, 0, 2 * PI, 0, PI / 2), std(0xf0ead8, 0.4)); dome.position.set(-6, 3, -6); g.add(dome); g.add(box(6, 3, 4, std(0xe8e0cc, 0.6), [-6, 1.5, -6]));
  for (let i = 0; i < 6; i++) g.add(cyl(0.18, 0.18, 2.8, std(0xfaf6ea, 0.5), [-8.2 + i * 0.88, 1.4, -3.9]));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshStandardMaterial({ map: flagTex(), side: THREE.DoubleSide, roughness: 0.8 })); fl.position.set(-5.4, 6.4, -6); g.add(fl); g.add(cyl(0.04, 0.04, 2.0, std(0xd0d0d0, 0.3), [-6, 6, -6]));
  // drones
  const drones = []; for (let i = 0; i < 6; i++) { const d = new THREE.Group(); d.add(box(0.4, 0.1, 0.4, std(0x30343c, 0.3, { metalness: 0.7 }))); d.add(sph(0.06, basic(0x48e0ff), [0, -0.06, 0.2])); g.add(d); drones.push({ d, ph: r() * 6, h: 5 + r() * 6, rr: 4 + r() * 8 }); }
  shadowAll(g); g.update = t => { drones.forEach(o => o.d.position.set(Math.sin(t * 0.3 + o.ph) * o.rr, o.h + Math.sin(t * 1.3 + o.ph) * 0.3, -6 + Math.cos(t * 0.3 + o.ph) * o.rr * 0.5)); fl.rotation.y = 0.1 * Math.sin(t * 3); ring.position.y = 8 + 3 * Math.sin(t * 0.8); }; return g; }
// bars across x from -w/2..w/2 at z=0, height h
export function barsWall({ w = 6, h = 2.6, gap = 0.16 } = {}) { const g = new THREE.Group(), m = std(0x3a3e44, 0.35, { metalness: 0.8 });
  for (let x = -w / 2; x <= w / 2 + 1e-6; x += gap) g.add(cyl(0.015, 0.015, h, m, [x, h / 2, 0], 8)); g.add(box(w + 0.1, 0.06, 0.06, m, [0, h, 0])); g.add(box(w + 0.1, 0.06, 0.06, m, [0, 0.08, 0])); return shadowAll(g); }
// calendar flipping pages: c.at(i) shows page i
export function calendarFlip(labels) { const g = new THREE.Group(); g.add(box(0.5, 0.6, 0.02, std(0xffffff, 0.6), [0, 0, -0.012])); const top = box(0.5, 0.1, 0.025, std(0xc0262e, 0.5), [0, 0.3, 0]); g.add(top);
  const pages = labels.map(l => { const p = textPlane('', { w: 0.46, h: 0.46, bg: '#fbfbf6', fg: '#1a1a1a', font: '900 120px Arial Black, Arial', lines: l.split('\n'), px: 384 }); p.position.set(0, -0.04, 0.002); g.add(p); return p; });
  g.at = i => pages.forEach((p, j) => { p.visible = j === Math.min(labels.length - 1, Math.max(0, Math.floor(i))); }); g.at(0); return shadowAll(g); }
