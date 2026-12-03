// Mosquito world kit (made in code, reusable). Everything animated has a function of t only.
//   mosquito({ kind, scale, seed }) - cartoon mosquito facing +z (head ~0.1 m at scale 1): big eyes, long nose, thin striped legs,
//     buzzing wings. m.update(t, { rate, amp, legs }) buzzes; m.mood('happy'|'sad'|'angry'|'shock'|'proud'|'derp'|'scared');
//     m.blink(v); m.look(x, y) pupils; m.talk(v) mouth open 0..1. kinds: plain soldier president anchor scientist stupid mom judge
//   swarm(n, o) - many mosquitoes around a centre: s.update(t, centre, spread)
//   bedroom(scene, W, { on }) - the hero's bedroom (bed, nightstand, lamp, racket, repellent, window); returns parts
//   racket(), repellent(), net(), tinyHouse(), podium(), newsDesk(), screen(tex), chalkboard(lines), moneyStack(), helmetProp(), textPlane()
import * as THREE from 'three';
import { labelTex } from './things.js';

const PI = Math.PI;
const R = seed => { let a = seed * 9301 + 49297; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; };
const std = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const basic = color => new THREE.MeshBasicMaterial({ color });
const sph = (r, m, p = [0, 0, 0], s = [1, 1, 1], seg = 20) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg / 2), m); x.position.set(...p); x.scale.set(...s); return x; };
const box = (w, h, d, m, p = [0, 0, 0], r = [0, 0, 0]) => { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.position.set(...p); x.rotation.set(...r); return x; };
const cyl = (r0, r1, h, m, p = [0, 0, 0], seg = 16) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); x.position.set(...p); return x; };
// a thin rod from a to b
function rod(a, b, r, m) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); const x = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), m);
  x.position.copy(A).add(B).multiplyScalar(0.5); x.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return x; }
export const shadowAll = o => { o.traverse(c => { if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

// text on a plane (3D words): textPlane('WANTED', { w, h, fg, bg, font })
export function textPlane(text, { w = 1, h = 0.3, fg = '#ffffff', bg = null, font = '900 110px Arial Black, Arial', lines = null, px = 512, side = THREE.FrontSide } = {}) {
  const tex = labelTex(text, { bg, fg, font, w: px, h: Math.round(px * h / w), lines });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: !bg, toneMapped: false, side }));
  m.userData.text = true; m.userData.noShadow = true; return m;
}

// ---------- the mosquito ----------
const LOOK = {
  plain: { body: 0x4a3d36, band: 0xe8e2d6 }, soldier: { body: 0x4a4a32, band: 0xd8d4c0, helmet: 0x4f5e34 }, president: { body: 0x3f3a40, band: 0xece6da, tie: 0xc0262e, sash: true },
  anchor: { body: 0x403a38, band: 0xece6da, tie: 0x2e5fc0, jacket: 0x22304a }, scientist: { body: 0x4a3d36, band: 0xe8e2d6, coat: 0xf2f2ee, glasses: true },
  stupid: { body: 0x56463a, band: 0xe8e2d6, helmet: 0x4f5e34, crooked: true }, mom: { body: 0x5a4640, band: 0xf0e8de, bow: 0xe0508a }, judge: { body: 0x3a3436, band: 0xe8e2d6, coat: 0x141414, wig: true },
};
export function mosquito({ kind = 'plain', scale = 1, seed = 1, eyes = 1 } = {}) {
  const L = LOOK[kind] || LOOK.plain, g = new THREE.Group(), r = R(seed);
  const m = std(L.body, 0.55), band = std(L.band, 0.6), black = basic(0x0b0a0a), white = basic(0xffffff);
  const rig = new THREE.Group(); g.add(rig);       // bobs while flying
  // thorax and a striped, upturned abdomen behind it
  const thorax = sph(0.085, m, [0, 0, 0], [0.95, 1.0, 1.1]); rig.add(thorax);
  const abd = new THREE.Group(); abd.position.set(0, -0.01, -0.07); abd.rotation.x = -0.45; rig.add(abd);
  for (let i = 0; i < 6; i++) { const rr = 0.062 * (1 - i * 0.11); abd.add(sph(rr, i % 2 ? band : m, [0, 0, -0.045 - i * 0.05], [1, 0.85, 0.9])); }
  // head with big eyes, brows, a mouth and the long nose
  const head = new THREE.Group(); head.position.set(0, 0.06, 0.1); rig.add(head);
  head.add(sph(0.078, m, [0, 0, 0], [1.05, 0.98, 0.95]));
  const E = [];
  for (const s of [-1, 1]) {
    const eye = sph(0.045 * eyes, white, [s * 0.042, 0.025, 0.05], [1, 1.12, 0.75]); head.add(eye);
    const pupil = sph(0.024 * eyes, black, [s * 0.042, 0.022, 0.083], [1, 1.1, 0.5]); head.add(pupil);
    const glint = sph(0.007 * eyes, white, [s * 0.042 + 0.008, 0.032, 0.095]); head.add(glint);
    const lid = sph(0.047 * eyes, m, [s * 0.042, 0.025, 0.05], [1.02, 1.14, 0.78]); lid.scale.y = 0.01; lid.position.y = 0.075; head.add(lid);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, 0.04, 4, 6), black); brow.rotation.z = PI / 2; brow.position.set(s * 0.042, 0.085, 0.07); head.add(brow);
    E.push({ eye, pupil, glint, lid, brow, s });
  }
  const mouth = sph(0.018, basic(0x3a0c10), [0, -0.035, 0.07], [1.3, 0.25, 0.5]); head.add(mouth);
  const nose = new THREE.Group(); nose.position.set(0, -0.025, 0.07); nose.rotation.x = 0.55; head.add(nose);
  const nm = std(0x2a2220, 0.45);
  nose.add(cyl(0.008, 0.0035, 0.2, nm, [0, 0, 0])); nose.children[0].rotation.x = PI / 2; nose.children[0].position.z = 0.1;
  nose.add(sph(0.004, nm, [0, 0, 0.2]));
  // feathery antennae
  for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.025, 0.06, 0.04); a.rotation.set(-0.5, 0, -s * 0.35); head.add(a);
    a.add(rod([0, 0, 0], [0, 0.09, 0.02], 0.0025, nm)); for (let k = 1; k < 5; k++) { const y = k * 0.018; a.add(rod([0, y, y * 0.22], [s * 0.012, y + 0.008, y * 0.22], 0.0012, nm)); a.add(rod([0, y, y * 0.22], [-s * 0.012, y + 0.008, y * 0.22], 0.0012, nm)); } }
  // six long thin legs with white bands
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const hip = new THREE.Group(); hip.position.set(s * 0.045, -0.05, 0.04 - i * 0.04); rig.add(hip);
    const up = new THREE.Group(); hip.add(up); up.add(rod([0, 0, 0], [s * 0.1, 0.05, 0], 0.0045, m));
    const knee = new THREE.Group(); knee.position.set(s * 0.1, 0.05, 0); up.add(knee);
    knee.add(rod([0, 0, 0], [s * 0.04, -0.17, 0], 0.0035, m)); knee.add(sph(0.006, band, [s * 0.02, -0.085, 0]));
    knee.add(rod([s * 0.04, -0.17, 0], [s * 0.07, -0.21, 0], 0.0025, band));
    legs.push({ up, knee, s, i, ph: r() * 6 });
  }
  // wings: long translucent ovals on the back
  const wm = new THREE.MeshStandardMaterial({ color: 0xdfeaf2, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const wingShape = new THREE.Shape(); wingShape.absellipse(0.15, 0, 0.15, 0.04, 0, 2 * PI);
  const wings = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 0.03, 0.06, -0.01); rig.add(p);
    const w = new THREE.Mesh(new THREE.ShapeGeometry(wingShape, 16), wm); w.userData.noShadow = true; w.rotation.set(-PI / 2, 0, s < 0 ? PI + 0.35 : -0.35); p.add(w); return p; });
  // outfits
  if (L.helmet) { const hm = std(L.helmet, 0.6); const hel = new THREE.Group(); hel.position.set(0, 0.055, -0.005); if (L.crooked) hel.rotation.set(0.2, 0, 0.5); head.add(hel);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 10, 0, 2 * PI, 0, PI / 2), hm); dome.scale.set(1.08, 0.75, 1.08); hel.add(dome);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 6, 24), hm); rim.rotation.x = PI / 2; hel.add(rim); g.userData.helmet = hel; }
  if (L.tie) { const t = new THREE.Group(); t.position.set(0, -0.02, 0.085); rig.add(t); t.add(box(0.03, 0.02, 0.015, std(L.tie, 0.5), [0, 0.03, 0]));
    const tl = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.09, 4), std(L.tie, 0.5)); tl.rotation.set(PI, PI / 4, 0); tl.position.set(0, -0.025, 0.005); tl.scale.z = 0.4; t.add(tl); }
  if (L.jacket) { const j = sph(0.09, std(L.jacket, 0.75), [0, -0.005, 0], [1.02, 1.02, 1.05]); j.scale.z = 1.0; rig.add(j);
    const shirt = box(0.05, 0.1, 0.02, basic(0xffffff), [0, 0, 0.082]); rig.add(shirt); }
  if (L.sash) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.012, 6, 24), std(0xd8b03a, 0.4, { metalness: 0.5 })); s.rotation.set(0, PI / 2, 0.7); rig.add(s);
    const medal = cyl(0.016, 0.016, 0.005, std(0xe8c050, 0.3, { metalness: 0.7 }), [-0.03, 0.02, 0.088]); medal.rotation.x = PI / 2; rig.add(medal); }
  if (L.coat) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 0.16, 18, 1, true), std(L.coat, 0.8, { side: THREE.DoubleSide })); c.position.y = -0.03; rig.add(c); }
  if (L.glasses) { const gm = basic(0x111111); for (const s of [-1, 1]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 6, 18), gm); ring.position.set(s * 0.042, 0.025, 0.09); head.add(ring); }
    head.add(rod([-0.012, 0.03, 0.093], [0.012, 0.03, 0.093], 0.003, gm)); }
  if (L.bow) { for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.045, 8), std(L.bow, 0.5)); b.rotation.z = s * PI / 2; b.position.set(s * 0.025, 0.08, 0.0); head.add(b); } head.add(sph(0.012, std(L.bow, 0.5), [0, 0.08, 0])); }
  if (L.wig) { for (let i = 0; i < 7; i++) head.add(sph(0.03, std(0xf2efe8, 0.9), [(i - 3) * 0.024, 0.06 - Math.abs(i - 3) * 0.012, -0.02], [1, 1.3, 1])); }
  g.scale.setScalar(scale); shadowAll(g);

  let mood = 'happy', blink = 0, lx = 0, ly = 0, derp = kind === 'stupid';
  const lay = () => {
    for (const e of E) {
      const ang = { sad: -0.45, angry: 0.5, shock: 0, happy: -0.12, proud: -0.25, scared: -0.5, derp: 0.2 }[mood] || 0;
      e.brow.rotation.z = PI / 2 + e.s * ang; e.brow.position.y = ({ shock: 0.1, scared: 0.098, sad: 0.088 }[mood] || 0.085);
      const ps = mood === 'shock' || mood === 'scared' ? 0.55 : mood === 'angry' ? 0.8 : 1;
      const dx = derp || mood === 'derp' ? -e.s * 0.014 : lx * 0.012, dy = ly * 0.01 + (mood === 'sad' ? -0.006 : 0);
      e.pupil.scale.set(ps, ps * 1.1, 0.5); e.pupil.position.set(e.s * 0.042 + dx, 0.022 + dy, 0.083);
      e.glint.position.set(e.s * 0.042 + dx + 0.008 * ps, 0.032 + dy, 0.095);
      const cl = Math.max(blink, { angry: 0.32, proud: 0.35, sad: 0.25, derp: 0.3 }[mood] || 0);
      e.lid.scale.y = 1.14 * Math.max(0.01, cl); e.lid.position.y = 0.025 + 0.05 * (1 - cl);
      e.pupil.visible = e.glint.visible = cl < 0.85;
    }
  };
  g.mood = n => { mood = n; mouth.scale.set(n === 'shock' || n === 'scared' ? 0.8 : n === 'happy' || n === 'proud' || n === 'derp' ? 1.5 : 1.0, n === 'shock' ? 1.0 : n === 'happy' || n === 'derp' ? 0.45 : 0.22, 0.5); lay(); return g; };
  g.blink = v => { blink = v; lay(); return g; };
  g.look = (x, y) => { lx = x; ly = y; lay(); return g; };
  g.talk = v => { mouth.scale.y = 0.25 + v * 0.9; mouth.scale.x = 1.2 - v * 0.2; return g; };
  g.head = head; g.nose = nose; g.rig = rig;
  // buzz: wings beat fast, the body bobs, legs dangle (legs 1) or stand (0)
  g.update = (t, { rate = 70, amp = 1, legs: lk = 1, bob = 1 } = {}) => {
    const a = Math.sin(t * rate + seed * 1.7);
    wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.z = s * (0.15 + a * 0.75 * amp); w.rotation.y = s * 0.25; });
    rig.position.y = Math.sin(t * 5.3 + seed) * 0.012 * bob; rig.rotation.z = Math.sin(t * 3.1 + seed) * 0.06 * bob;
    for (const L of legs) { const k = lk, sw = Math.sin(t * 4 + L.ph) * 0.12 * k;
      L.up.rotation.set(0, 0, L.s * (-0.2 - k * 0.9) + sw); L.up.rotation.y = (L.i - 1) * 0.5 * L.s; L.knee.rotation.z = L.s * (0.4 + k * 0.5); }
    // blink every few seconds
    const ph = (t + seed * 1.3) % 3.2; if (blink === 0 || blink === 1) { const b = ph < 0.12 ? Math.sin(ph / 0.12 * PI) : 0; const keep = blink; blink = b; lay(); blink = keep === 1 ? 1 : 0; }
  };
  g.mood(kind === 'stupid' ? 'derp' : 'happy'); g.update(0);
  return g;
}

// a swarm of n mosquitoes around a moving centre: update(t, centre, spread)
export function swarm(n = 20, { kind = 'plain', scale = 1, seed = 3, spread = [1, 0.5, 1], kinds = null } = {}) {
  const g = new THREE.Group(), r = R(seed), B = [];
  for (let i = 0; i < n; i++) { const m = mosquito({ kind: kinds ? kinds[i % kinds.length] : kind, seed: seed * 31 + i, scale: scale * (0.85 + r() * 0.3) }); g.add(m);
    B.push({ m, o: [(r() - 0.5) * 2, (r() - 0.5) * 2, (r() - 0.5) * 2], f: [0.7 + r(), 0.6 + r(), 0.8 + r()], p: r() * 6 }); m.mood(['happy', 'angry', 'proud'][i % 3]); }
  g.list = B.map(b => b.m);
  g.update = (t, c = [0, 0, 0], sp = spread, o = {}) => {
    for (const b of B) {
      const p = [0, 1, 2].map(k => c[k] + sp[k] * (b.o[k] * 0.7 + 0.3 * Math.sin(t * b.f[k] + b.p + k)));
      const q = [0, 1, 2].map(k => c[k] + sp[k] * (b.o[k] * 0.7 + 0.3 * Math.sin((t + 0.05) * b.f[k] + b.p + k)));
      b.m.position.set(...p); b.m.lookAt(q[0] + (o.face ? o.face[0] - p[0] : 0) , q[1] + (o.face ? o.face[1] - p[1] : 0), q[2] + (o.face ? o.face[2] - p[2] : 0) + (o.face ? 0 : 0.001)); b.m.update(t, o);
    }
  };
  return g;
}

// ---------- the hero's things ----------
// an electric mosquito racket, grip at the origin, head up +y; zap(k) lights the mesh and sparks
export function racket() {
  const g = new THREE.Group(), y = std(0xf2c230, 0.45), dk = std(0x222222, 0.5);
  g.add(cyl(0.017, 0.015, 0.2, y, [0, 0.02, 0])); g.add(box(0.012, 0.012, 0.004, basic(0xff3a2a), [0, 0.06, 0.017]));
  g.add(cyl(0.025, 0.017, 0.05, y, [0, 0.14, 0]));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 8, 32), y); rim.scale.set(1, 1.3, 1); rim.position.y = 0.33; g.add(rim);
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = '#ddd'; x.lineWidth = 2;
  for (let i = 0; i <= 128; i += 10) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  const meshM = new THREE.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: 0.3, color: 0x999999, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.128, 32), meshM); mesh.scale.y = 1.3; mesh.position.y = 0.33; mesh.userData.noShadow = true; g.add(mesh);
  const sparks = new THREE.Group(); sparks.position.y = 0.33; g.add(sparks);
  const sm = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, toneMapped: false });
  for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; const s = rod([Math.cos(a) * 0.04, Math.sin(a) * 0.05, 0], [Math.cos(a + 0.3) * 0.13, Math.sin(a + 0.3) * 0.16, 0.01], 0.003, sm); sparks.add(s); }
  const glow = new THREE.PointLight(0x9fe8ff, 0, 2.5, 2); glow.position.y = 0.33; g.add(glow);
  g.zap = (k, t = 0) => { sparks.visible = k > 0.05; sparks.rotation.z = t * 37; sparks.scale.setScalar(0.6 + 0.5 * Math.abs(Math.sin(t * 53))); meshM.color.setHex(k > 0.05 ? 0xbff4ff : 0x999999); glow.intensity = k * 3; };
  g.zap(0); g.userData.grip = { at: [0, 0.02, 0], axis: [0, 1, 0], r: 0.016, tip: [0, 0.33, 0] };
  shadowAll(g); return g;
}
// a spray can of repellent (label "NO-BITE"), grip around its middle
export function repellent() {
  const g = new THREE.Group();
  const lab = labelTex('NO-BITE', { bg: '#1f8a4c', fg: '#ffffff', font: '900 56px Arial Black, Arial', w: 512, h: 128 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.17, 24), [new THREE.MeshStandardMaterial({ map: lab, roughness: 0.35, metalness: 0.3 }), std(0xd8d8d8, 0.3, { metalness: 0.7 }), std(0xd8d8d8, 0.3, { metalness: 0.7 })]);
  body.position.y = 0.085; g.add(body); g.add(cyl(0.03, 0.033, 0.025, std(0xd8d8d8, 0.3, { metalness: 0.7 }), [0, 0.18, 0])); g.add(cyl(0.012, 0.014, 0.022, std(0xe8402a, 0.4), [0, 0.2, 0]));
  g.userData.grip = { at: [0, 0.08, 0], axis: [0, 1, 0], r: 0.033, tip: [0, 0.2, 0] };
  shadowAll(g); return g;
}
// a spray cloud: puffs grow out along +z from the nozzle; update(k) 0..1
export function sprayCloud(seed = 2) {
  const g = new THREE.Group(), r = R(seed), P = [];
  for (let i = 0; i < 22; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: 0xd9f2dc, transparent: true, opacity: 0.2, roughness: 1, depthWrite: false })); m.userData.noShadow = true; g.add(m); P.push({ m, d: r(), a: (r() - 0.5) * 0.7, b: (r() - 0.5) * 0.7 }); }
  g.update = k => { for (const p of P) { const d = Math.max(0, k - p.d * 0.4) * 1.2; p.m.visible = d > 0.01; p.m.position.set(p.a * d, p.b * d, d); p.m.scale.setScalar(0.03 + d * 0.22); p.m.material.opacity = 0.4 * (1 - Math.min(1, d * 0.6)); } };
  g.update(0); return g;
}

// a mosquito net over the bed: a box of fine mesh hanging from a hoop, with a $5 price tag
export function net({ w = 1.5, d = 2.2, h = 1.4 } = {}) {
  const g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 1;
  for (let i = 0; i <= 64; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 64); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(64, i); x.stroke(); }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(w * 40, h * 40);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tx, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, roughness: 1 });
  const geo = new THREE.CylinderGeometry(w * 0.55, w * 0.72, h, 4, 8, true); const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), a = Math.atan2(pos.getZ(i), pos.getX(i)); pos.setX(i, pos.getX(i) * (d / w) * Math.abs(Math.cos(a)) + pos.getX(i) * (1 - Math.abs(Math.cos(a))) ); pos.setX(i, pos.getX(i) + Math.sin(y * 9 + a * 3) * 0.015); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.rotation.y = PI / 4; m.position.y = h / 2; m.scale.set(1, 1, d / w); m.userData.noShadow = true; g.add(m);
  const tag = new THREE.Group(); tag.position.set(w * 0.42, h * 0.75, d * 0.5); g.add(tag);
  tag.add(rod([0, 0, 0], [0, -0.12, 0.01], 0.002, basic(0xeeeeee)));
  const card = textPlane('$5', { w: 0.16, h: 0.1, fg: '#c8102e', bg: '#fff4c8', font: '900 150px Arial Black, Arial', px: 256, side: THREE.DoubleSide }); card.position.set(0, -0.17, 0.012); tag.add(card); g.userData.tag = tag;
  return g;
}

// the hero's bedroom at night: bed (head at -z, mattress top 0.55), nightstand with lamp, racket and can, a window with moonlight
export function bedroom(scene, W, { on = false, wall = 0xc9d4e6 } = {}) {
  const g = new THREE.Group(); scene.add(g);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), W.surface('wood_floor_deck', { w: 6, h: 6, size: 2 })); floor.rotation.x = -PI / 2; floor.receiveShadow = true; g.add(floor);
  const wallM = () => W.surface('painted_plaster_wall', { w: 6, h: 3, size: 2.5, tint: wall });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), wallM()); back.position.set(0, 1.5, -1.25); back.receiveShadow = true; g.add(back);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), wallM()); left.rotation.y = PI / 2; left.position.set(-1.6, 1.5, 1.5); left.receiveShadow = true; g.add(left);
  const right = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), wallM()); right.rotation.y = -PI / 2; right.position.set(2.2, 1.5, 1.5); right.receiveShadow = true; g.add(right);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), std(0xe8e8ea, 0.9)); ceil.rotation.x = PI / 2; ceil.position.y = 2.7; g.add(ceil);
  // bed
  const wood = std(0x6a4630, 0.6);
  g.add(box(1.3, 0.3, 2.15, wood, [0, 0.2, 0]));
  g.add(box(1.36, 1.0, 0.08, wood, [0, 0.5, -1.1]));
  g.add(box(1.24, 0.2, 2.0, std(0xf2f0ea, 0.85), [0, 0.45, 0.02]));
  const pillow = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 10), std(0xf6f6f2, 0.9)); pillow.scale.set(1.25, 0.26, 0.6); pillow.position.set(0, 0.6, -0.82); g.add(pillow);
  // blanket over the legs (from the waist to the foot)
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 1.25, 8, 2, 8), std(0x3a5d9a, 0.85)); blanket.position.set(0, 0.6, 0.42);
  { const p = blanket.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const xx = p.getX(i), yy = p.getY(i); if (yy > 0) p.setY(i, yy + 0.07 * Math.cos(xx * 2.4)); else if (Math.abs(xx) > 0.6) p.setY(i, yy - 0.12); } blanket.geometry.computeVertexNormals(); }
  g.add(blanket);
  // nightstand on the left of the bed head
  g.add(box(0.45, 0.5, 0.4, wood, [-1.0, 0.25, -0.85])); g.add(box(0.47, 0.03, 0.42, std(0x5a3a26, 0.5), [-1.0, 0.515, -0.85]));
  const lamp = new THREE.Group(); lamp.position.set(-1.1, 0.53, -0.95); g.add(lamp);
  lamp.add(cyl(0.06, 0.07, 0.03, std(0x333333, 0.4), [0, 0.015, 0])); lamp.add(cyl(0.01, 0.01, 0.3, std(0x999999, 0.3, { metalness: 0.6 }), [0, 0.17, 0]));
  const shadeM = new THREE.MeshStandardMaterial({ color: 0xf2e4c8, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffc880, emissiveIntensity: on ? 1.2 : 0 });
  lamp.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 0.17, 20, 1, true), shadeM)); lamp.children[2].position.y = 0.36;
  const rk = racket(); rk.rotation.set(-PI / 2, 0, 0.5); rk.position.set(-0.98, 0.535, -0.72); g.add(rk);
  const can = repellent(); can.position.set(-0.86, 0.53, -0.98); g.add(can);
  // window on the right wall, moonlight in
  const frame = std(0xf0f0f0, 0.5);
  const win = new THREE.Group(); win.position.set(2.19, 1.5, -0.2); win.rotation.y = -PI / 2; g.add(win);
  win.add(new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.2), new THREE.MeshBasicMaterial({ color: on ? 0x0a1230 : 0x1a2a5a })));
  for (const [w, h, x, y] of [[1.08, 0.05, 0, 0.6], [1.08, 0.05, 0, -0.6], [0.05, 1.2, 0.52, 0], [0.05, 1.2, -0.52, 0], [1.0, 0.03, 0, 0], [0.03, 1.2, 0, 0]]) win.add(box(w, h, 0.05, frame, [x, y, 0.02]));
  // a poster and a small shelf to dress the back wall
  const poster = textPlane('GOOD NIGHT', { w: 0.5, h: 0.35, fg: '#f2e8d2', bg: '#2c3a5a', font: '900 70px Georgia', px: 512 }); poster.position.set(0.95, 1.55, -1.24); poster.userData.text = false; g.add(poster);
  shadowAll(g); floor.castShadow = false; back.castShadow = left.castShadow = right.castShadow = ceil.castShadow = false;
  return { g, racket: rk, can, lamp, shadeM, pillow, blanket, win };
}

// ---------- the mosquito state ----------
// a tiny house (about 0.5 m tall at scale 1): walls, roof, a lit window and a door
export function tinyHouse({ color = 0xd9a46a, roof = 0x9a3a2a, lit = true, seed = 1 } = {}) {
  const g = new THREE.Group();
  g.add(box(0.4, 0.32, 0.36, std(color, 0.8), [0, 0.16, 0]));
  const rf = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.2, 4), std(roof, 0.7)); rf.rotation.y = PI / 4; rf.position.y = 0.42; rf.scale.set(1, 1, 0.92); g.add(rf);
  g.add(box(0.1, 0.16, 0.01, std(0x5a3a22, 0.7), [0.08, 0.08, 0.182]));
  const w = box(0.09, 0.08, 0.01, new THREE.MeshBasicMaterial({ color: lit ? 0xffd27a : 0x2a3040, toneMapped: !lit }), [-0.09, 0.19, 0.182]); w.userData.noShadow = true; g.add(w);
  shadowAll(g); return g;
}
// the mosquito parliament: white steps, columns, a dome and a flag
export function parliament() {
  const g = new THREE.Group(), wm = std(0xf2efe6, 0.6);
  g.add(box(2.4, 0.12, 1.2, wm, [0, 0.06, 0])); g.add(box(2.2, 0.12, 1.05, wm, [0, 0.18, -0.05]));
  for (let i = 0; i < 6; i++) g.add(cyl(0.06, 0.07, 0.9, wm, [-0.85 + i * 0.34, 0.69, 0.3]));
  g.add(box(2.2, 0.9, 0.7, std(0xe2ddd0, 0.7), [0, 0.69, -0.15]));
  const pd = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 1.2, 0.35, 3), wm); pd.rotation.set(PI / 2, 0, 0); pd.scale.set(1, 0.6, 1); pd.position.set(0, 1.3, 0.3); pd.rotation.z = 0;
  g.add(box(2.3, 0.1, 0.8, wm, [0, 1.19, 0.05]));
  const tri = new THREE.Shape(); tri.moveTo(-1.15, 0); tri.lineTo(1.15, 0); tri.lineTo(0, 0.35); tri.lineTo(-1.15, 0);
  const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: false }), wm); ped.position.set(0, 1.24, 0.35); g.add(ped);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 12, 0, 2 * PI, 0, PI / 2), std(0xd8b850, 0.35, { metalness: 0.5 })); dome.position.set(0, 1.25, -0.2); g.add(dome);
  const sign = textPlane('MOSQUITO PARLIAMENT', { w: 1.5, h: 0.12, fg: '#2a2a2a', font: '900 70px Georgia', px: 1024 }); sign.position.set(0, 1.18, 0.455); g.add(sign);
  g.add(cyl(0.01, 0.01, 0.8, std(0x888888, 0.3, { metalness: 0.7 }), [0, 2.05, -0.2]));
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.26, 10, 1), new THREE.MeshStandardMaterial({ map: flagTex(), side: THREE.DoubleSide, roughness: 0.8 })); flag.position.set(0.22, 2.3, -0.2); g.add(flag); g.userData.flag = flag;
  g.wave = t => { const p = flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.21; p.setZ(i, Math.sin(x * 14 - t * 7) * 0.025 * x * 3); } p.needsUpdate = true; };
  shadowAll(g); return g;
}
// the mosquito flag: red, a white circle with a black mosquito nose and a drop of blood
export function flagTex() { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d');
  x.fillStyle = '#b81d2a'; x.fillRect(0, 0, 256, 160); x.fillStyle = '#fff'; x.beginPath(); x.arc(128, 80, 52, 0, 7); x.fill();
  x.fillStyle = '#1a1a1a'; x.beginPath(); x.ellipse(118, 72, 22, 16, 0, 0, 7); x.fill(); x.fillRect(132, 76, 34, 4);
  x.fillStyle = '#c8102e'; x.beginPath(); x.arc(160, 100, 9, 0, 7); x.fill(); x.beginPath(); x.moveTo(151, 98); x.lineTo(160, 84); x.lineTo(169, 98); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
// a podium with a cluster of news microphones (mosquito scale), the flag emblem on the front
export function podium() {
  const g = new THREE.Group();
  g.add(box(0.36, 0.42, 0.22, std(0x5a3a26, 0.5), [0, 0.21, 0]));
  const em = new THREE.Mesh(new THREE.CircleGeometry(0.08, 24), new THREE.MeshBasicMaterial({ map: flagTex() })); em.position.set(0, 0.26, 0.111); g.add(em);
  g.add(box(0.4, 0.03, 0.26, std(0x4a2e1e, 0.5), [0, 0.43, 0]));
  const cols = [0xd02a2a, 0x2a5ad0, 0x2aa04a, 0xf0c020, 0x222222, 0xe07020];
  for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.18, tip = [Math.sin(a) * 0.08, 0.56 + (i % 2) * 0.03, 0.14 + Math.cos(a) * 0.02];
    g.add(rod([Math.sin(a) * 0.04, 0.44, 0.06], tip, 0.004, std(0x222222, 0.4)));
    g.add(sph(0.018, std(cols[i], 0.8), tip, [1, 1.3, 1])); }
  shadowAll(g); return g;
}
// a news studio: a curved desk and a big screen behind (map = the screen's picture)
export function newsDesk(screenTex) {
  const g = new THREE.Group();
  const desk = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.3, 32, 1, false, -0.7, 1.4), std(0x1c2a48, 0.35, { metalness: 0.3 })); desk.position.set(0, 0.15, -0.35); g.add(desk);
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.02, 32, 1, false, -0.7, 1.4), std(0xe8e8f0, 0.3))); g.children[1].position.set(0, 0.31, -0.35);
  const strip = textPlane('MNN', { w: 0.22, h: 0.08, fg: '#ffffff', bg: '#c8102e', px: 256 }); strip.position.set(0, 0.16, 0.255); g.add(strip);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })); scr.position.set(0, 0.9, -0.9); scr.userData.text = true; g.add(scr);
  g.add(box(1.68, 0.98, 0.04, std(0x111111, 0.4), [0, 0.9, -0.93]));
  shadowAll(g); g.screen = scr; return g;
}
// a chalkboard with lines of text and arrows: chalkboard(['PLAN: SILENT APPROACH', ...])
export function chalkboard(lines, { w = 1.4, h = 0.9 } = {}) {
  const g = new THREE.Group();
  g.add(box(w + 0.08, h + 0.08, 0.04, std(0x6a4630, 0.6), [0, 0, -0.02]));
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d');
  x.fillStyle = '#24382c'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = x.fillStyle = '#eef2e6'; x.lineWidth = 6; x.font = 'bold 64px Comic Sans MS, Arial'; x.textAlign = 'center';
  lines.forEach((l, i) => x.fillText(l, 512, 110 + i * 100));
  // the plan: dots in a curved line to a sleeping head, and a big X
  x.setLineDash([16, 18]); x.beginPath(); x.moveTo(120, c.height - 120); x.quadraticCurveTo(500, c.height - 330, 860, c.height - 160); x.stroke(); x.setLineDash([]);
  x.beginPath(); x.arc(890, c.height - 140, 50, 0, 7); x.stroke(); x.font = 'bold 40px Arial'; x.fillText('Zzz', 900, c.height - 210);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 })); b.userData.text = true; g.add(b);
  shadowAll(g); return g;
}
// a stack of banknotes (green bricks with a $ label)
export function moneyStack(n = 6, seed = 1) {
  const g = new THREE.Group(), r = R(seed), lab = labelTex('$', { bg: '#7fb27a', fg: '#1f4a22', font: '900 180px Georgia', w: 256, h: 128 });
  const ms = [new THREE.MeshStandardMaterial({ color: 0x9cc792, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0x9cc792, roughness: 0.8 }), new THREE.MeshStandardMaterial({ map: lab, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0x9cc792 }), new THREE.MeshStandardMaterial({ map: lab, roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: 0x9cc792 })];
  for (let i = 0; i < n; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.08), ms); b.position.set((r() - 0.5) * 0.02, 0.018 + i * 0.036, (r() - 0.5) * 0.02); b.rotation.y = (r() - 0.5) * 0.3; g.add(b); }
  shadowAll(g); return g;
}
// a mosquito-size helmet on its own (for the lab): 0.1 m wide at scale 1
export function helmetProp(color = 0x4f5e34) {
  const g = new THREE.Group(), hm = std(color, 0.5, { metalness: 0.2 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 12, 0, 2 * PI, 0, PI / 2), hm); dome.scale.set(1.08, 0.75, 1.08); g.add(dome);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 6, 24), hm); rim.rotation.x = PI / 2; g.add(rim);
  shadowAll(g); return g;
}
// a lab bench with beakers that glow
export function labBench() {
  const g = new THREE.Group();
  g.add(box(1.4, 0.05, 0.5, std(0x2a2e34, 0.3), [0, 0.45, 0])); g.add(box(1.3, 0.42, 0.45, std(0xe8ecef, 0.5), [0, 0.21, 0]));
  const cols = [0x40e0a0, 0xe040c0, 0x40a0ff, 0xffd040];
  cols.forEach((c, i) => { const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.DoubleSide }));
    glass.position.set(-0.5 + i * 0.3, 0.555, -0.1); g.add(glass); const liq = cyl(0.046, 0.046, 0.09, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, roughness: 0.2 }), [-0.5 + i * 0.3, 0.52, -0.1]); g.add(liq); });
  shadowAll(g); return g;
}
// a wall calendar showing a big year number
export function calendar(text = 'YEAR 1') {
  const g = new THREE.Group();
  g.add(box(0.5, 0.6, 0.02, std(0xffffff, 0.8)));
  const top = box(0.5, 0.12, 0.025, std(0xc8102e, 0.6), [0, 0.24, 0.005]); g.add(top);
  const p = textPlane(text, { w: 0.46, h: 0.3, fg: '#1a1a1a', font: '900 120px Arial Black, Arial', px: 512 }); p.position.set(0, -0.05, 0.012); g.add(p);
  shadowAll(g); g.page = p; return g;
}
