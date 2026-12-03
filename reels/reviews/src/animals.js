// Pet kit (made in code, reusable; same cartoon style as chimp.js and mozzie.js): a dog, a cat, a cow, a pigeon and a fish
// with expressive faces and moods, a 3D app review card, and a few props.
//   beast({ kind: 'dog' | 'cat' | 'cow', scale, seed, cone }) - stands on y=0 facing +z. b.play(t, beats), beat = { at, legs, do, mood, look, talk }
//     legs: stand walk sit lie; do: idle wag paw type bark beg sleep shock tilt; mood: neutral happy grin sad angry shock proud smug
//     confused scared excited sleepy annoyed groggy disgust; look: [x,y,z] world point or Object3D. b.paw = the front right paw (hold things there).
//   pigeon({ seed }) p.play(t, beats) do: idle flap peck bob; fish({ color }) f.play(t, beats) do: swim idle; both take mood/look/talk.
//   reviewCard({ who, name, color, stars, text, badge }) - a phone review card fixed in front of the camera, always readable above the
//     captions: card.attach(scene, camera, { y, w }); card.set(t, { in, stars: [t0, t1], type: [t0, t1], n }).
//   Props: kibbleBag bowl milkCarton treatBag biscuit phoneProp carModern hookLine ratingBadge(text) clockFace digitalClock(text)
import * as THREE from 'three';

const PI = Math.PI, S = Math.sin;
const R = seed => { let a = seed * 9301 + 49297; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; };
const std = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const basic = color => new THREE.MeshBasicMaterial({ color });
const sph = (r, m, p = [0, 0, 0], s = [1, 1, 1], seg = 24) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg / 2), m); x.position.set(...p); x.scale.set(...s); return x; };
const box = (w, h, d, m, p = [0, 0, 0], r = [0, 0, 0]) => { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.position.set(...p); x.rotation.set(...r); return x; };
const cyl = (r0, r1, h, m, p = [0, 0, 0], seg = 16, rot = [0, 0, 0]) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); x.position.set(...p); x.rotation.set(...rot); return x; };
const cap = (r, len, m, p = [0, 0, 0], rot = [0, 0, 0]) => { const x = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 12), m); x.position.set(...p); x.rotation.set(...rot); return x; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const shadowAll = o => { o.traverse(c => { if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
function canvasTex(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// ---------- a cartoon face on a head group: eyes look, lids blink, brows and mouth make the mood ----------
const MOOD = { // brow angle, brow lift, pupil size, lid, mouth width, mouth open, teeth
  neutral: [0, 0, 1, 0.12, 1, 0.25, 0], happy: [-0.15, 0.1, 1, 0.08, 1.4, 0.55, 1], grin: [-0.2, 0.15, 1, 0.2, 1.7, 0.7, 1], sad: [-0.5, 0.1, 1, 0.35, 0.8, 0.2, 0],
  angry: [0.55, -0.15, 0.8, 0.35, 1.1, 0.45, 1], shock: [-0.1, 0.35, 0.55, 0, 0.9, 1.3, 0], proud: [-0.2, 0.1, 1, 0.45, 1.3, 0.35, 0], smug: [0.3, 0, 1, 0.5, 1.4, 0.3, 0],
  confused: [0.4, 0.15, 0.9, 0.1, 0.8, 0.3, 0], scared: [-0.55, 0.3, 0.55, 0, 1.0, 0.8, 1], excited: [-0.3, 0.3, 1.1, 0, 1.6, 1.0, 1], sleepy: [0, -0.1, 1, 0.92, 0.9, 0.15, 0],
  annoyed: [0.35, -0.1, 0.9, 0.5, 1.0, 0.15, 0], groggy: [-0.25, 0, 1, 0.62, 0.9, 0.35, 0], disgust: [0.45, -0.05, 0.85, 0.4, 1.2, 0.3, 1], suspicious: [0.45, -0.05, 0.75, 0.55, 0.8, 0.12, 0],
};
function makeFace(head, { r, ey = 0, sep, eyeR, lidM, browM, mouthY, mouthZ = null, mouthW = 1, seed = 1, browW = 1 }) {
  const black = basic(0x0b0a0a), white = basic(0xffffff), E = [];
  const zOn = (x, y) => Math.sqrt(Math.max(0, r * r - x * x - y * y));
  for (const s of [-1, 1]) {
    const x = s * sep, z = zOn(x, ey) * 0.9;
    const eye = sph(eyeR, white, [x, ey, z], [1, 1.12, 0.7]); head.add(eye);
    const pupil = sph(eyeR * 0.56, black, [x, ey, z + eyeR * 0.5], [1, 1.1, 0.5]); head.add(pupil);
    const glint = sph(eyeR * 0.17, white, [x + eyeR * 0.2, ey + eyeR * 0.28, z + eyeR * 0.78]); head.add(glint);
    const lid = sph(eyeR * 1.05, lidM, [x, ey, z], [1.04, 1.14, 0.74]); head.add(lid);
    const brow = cap(eyeR * 0.24, eyeR * 1.2 * browW, browM, [x, ey + eyeR * 1.45, z + eyeR * 0.3]); brow.rotation.z = PI / 2; head.add(brow);
    E.push({ eye, pupil, glint, lid, brow, s, x, z });
  }
  const mz = mouthZ ?? zOn(0, mouthY) * 0.98;
  const mouth = sph(eyeR * 1.1 * mouthW, basic(0x3a1010), [0, mouthY, mz], [1.2, 0.22, 0.45]); head.add(mouth);
  const tongue = sph(eyeR * 0.6 * mouthW, std(0xe86a7a, 0.5), [0, mouthY - eyeR * 0.12, mz + 0.002], [1.1, 0.35, 0.5]); head.add(tongue);
  const teeth = box(eyeR * 1.5 * mouthW, eyeR * 0.35, 0.004, white, [0, mouthY + eyeR * 0.13, mz + eyeR * 0.3]); head.add(teeth);
  let mood = 'happy', blink = 0, lx = 0, ly = 0, talkV = 0, derp = 0;
  const F = {
    lay() {
      const M = MOOD[mood] || MOOD.neutral;
      for (const e of E) {
        e.brow.rotation.z = PI / 2 + e.s * M[0]; e.brow.position.y = ey + eyeR * (1.45 + M[1]) + (mood === 'confused' && e.s > 0 ? eyeR * 0.3 : 0);
        const ps = M[2], dx = (derp ? -e.s * 0.35 : lx * 0.32) * eyeR, dy = ly * 0.28 * eyeR;
        e.pupil.scale.set(ps, ps * 1.1, 0.5); e.pupil.position.set(e.x + dx, ey + dy, e.z + eyeR * 0.5);
        e.glint.position.set(e.x + dx + eyeR * 0.2 * ps, ey + dy + eyeR * 0.28, e.z + eyeR * 0.78);
        const cl = Math.max(blink, M[3]);
        e.lid.scale.y = 1.14 * Math.max(0.01, cl); e.lid.position.y = ey + eyeR * 1.15 * (1 - cl); e.pupil.visible = e.glint.visible = cl < 0.85;
      }
      const tv = talkV; mouth.scale.set(1.2 * M[4] * (1 - tv * 0.2), Math.max(0.14, M[5] * 0.4 + tv * 0.9), 0.45);
      teeth.visible = M[6] > 0 && tv < 0.5; teeth.scale.x = M[4] * 0.8; tongue.visible = mouth.scale.y > 0.45; tongue.position.y = mouthY - mouth.scale.y * eyeR * 0.5;
    },
    set(o) { if (o.mood) mood = o.mood; if (o.blink != null) blink = o.blink; if (o.lx != null) lx = clamp(o.lx, -1, 1); if (o.ly != null) ly = clamp(o.ly, -1, 1); if (o.talk != null) talkV = o.talk; if (o.derp != null) derp = o.derp; F.lay(); },
    get mood() { return mood; },
  };
  F.lay(); return F;
}
// a beat list driver shared by the creatures: picks the current beat, makes the head look, blinks and flaps the mouth
function beatAt(beats, t) { let i = 0; while (i < beats.length - 1 && t >= beats[i + 1].at) i++; return { b: beats[i], i, u: t - beats[i].at, prev: beats[i - 1] }; }
const _v = new THREE.Vector3(), _w = new THREE.Vector3();
function lookAngles(g, head, tg) { const T = tg.isObject3D ? tg.getWorldPosition(_w) : _w.set(...tg); g.updateMatrixWorld(true); const hp = head.getWorldPosition(new THREE.Vector3()); g.worldToLocal(_v.copy(T)); const hl = g.worldToLocal(hp);
  const dx = _v.x - hl.x, dy = _v.y - hl.y, dz = _v.z - hl.z; return { yaw: Math.atan2(dx, dz), pit: -Math.atan2(dy, Math.hypot(dx, dz)) }; }
const talkWave = (t, seed) => clamp(0.5 + 0.5 * S(t * 15 + seed) * S(t * 5.3 + 1.1 * seed));
const blinkAt = (t, seed) => { const bl = (t * 0.9 + seed * 0.37) % 3.1; return bl < 0.12 ? S(bl / 0.12 * PI) : 0; };

// ---------- dog, cat, cow: one four-legged rig ----------
const BEAST = {
  dog: { fur: 0xc8873e, fur2: 0xf4e6cc, len: 0.46, rB: 0.14, hip: 0.34, legL: 0.3, legR: 0.055, headR: 0.15, neck: [0, 0.16, 0.2], sep: 0.058, eyeR: 0.036, ears: 'flop', snout: 'dog', tail: 'wag' },
  cat: { fur: 0xd9d2c6, fur2: 0xfbf8f2, len: 0.34, rB: 0.1, hip: 0.22, legL: 0.2, legR: 0.035, headR: 0.12, neck: [0, 0.12, 0.15], sep: 0.048, eyeR: 0.034, ears: 'point', snout: 'cat', tail: 'up', stripes: 0x9a8a78 },
  cow: { fur: 0xf6f4ee, fur2: 0xf3b8b8, len: 0.95, rB: 0.32, hip: 0.72, legL: 0.66, legR: 0.08, headR: 0.25, neck: [0, 0.3, 0.48], sep: 0.1, eyeR: 0.055, ears: 'side', snout: 'cow', tail: 'rope', spots: 0x1d1b1b },
};
export function beast({ kind = 'dog', scale = 1, seed = 1, cone = false, collar = null } = {}) {
  const K = BEAST[kind], r = R(seed), g = new THREE.Group();
  const FUR = std(K.fur, 0.95), FUR2 = std(K.fur2, 0.9), DARK = std(0x2a1d18, 0.6), PINK = std(0xe89aa0, 0.6);
  const torso = new THREE.Group(); torso.position.set(0, K.hip, -K.len / 2); g.add(torso);   // pivot at the hips
  const body = cap(K.rB, K.len, FUR, [0, 0, K.len / 2], [PI / 2, 0, 0]); torso.add(body);
  torso.add(sph(K.rB * 0.82, FUR2, [0, -K.rB * 0.22, K.len * 0.75], [0.9, 0.9, 1.1]));   // pale chest and belly
  if (K.spots) for (let i = 0; i < 7; i++) { const a = r() * PI * 1.6 - PI * 0.8, zz = r() * K.len; torso.add(sph(K.rB * (0.28 + r() * 0.15), std(K.spots, 0.9), [Math.sin(a) * K.rB * 0.93, Math.cos(a) * K.rB * 0.93, zz], [1, 1, 1.3])); }
  if (K.stripes) for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.TorusGeometry(K.rB * 1.01, 0.008, 6, 20, PI), std(K.stripes, 0.9)); s.position.z = 0.06 + i * 0.07; s.rotation.z = 0; torso.add(s); }
  // neck and head (head origin at its centre; face toward +z)
  const neck = new THREE.Group(); neck.position.set(K.neck[0], K.neck[1] * 0.4, K.len + K.neck[2] * 0.15); torso.add(neck);
  const head = new THREE.Group(); head.position.set(0, K.neck[1], K.neck[2] * 0.5); neck.add(head);
  neck.add(cap(K.rB * 0.55, K.neck[1] * 0.6, FUR, [0, K.neck[1] * 0.45, K.neck[2] * 0.2], [-0.5, 0, 0]));
  const hr = K.headR; head.add(sph(hr, FUR, [0, 0, 0], kind === 'cow' ? [0.95, 1, 1] : [1.05, 0.95, 0.95]));
  let mouthY = -hr * 0.45, mouthZ = null;
  if (K.snout === 'dog') { head.add(sph(hr * 0.55, FUR2, [0, -hr * 0.32, hr * 0.78], [1.05, 0.75, 0.9])); head.add(sph(hr * 0.17, DARK, [0, -hr * 0.12, hr * 1.25], [1.3, 0.9, 0.9])); mouthY = -hr * 0.55; mouthZ = hr * 1.12; }
  if (K.snout === 'cat') { head.add(sph(hr * 0.42, FUR2, [0, -hr * 0.35, hr * 0.72], [1.2, 0.75, 0.75])); head.add(sph(hr * 0.09, PINK, [0, -hr * 0.17, hr * 1.0], [1.3, 0.8, 0.8]));
    const wm = basic(0x222222); for (const s of [-1, 1]) for (const k of [-1, 0, 1]) { const w = cyl(0.0015, 0.0015, hr * 0.9, wm, [s * hr * 0.55, -hr * 0.3 + k * 0.012, hr * 0.85], 4, [0, 0, s * (PI / 2 + k * 0.15)]); w.userData.noShadow = true; head.add(w); } mouthY = -hr * 0.5; mouthZ = hr * 0.97; }
  if (K.snout === 'cow') { head.add(sph(hr * 0.62, PINK, [0, -hr * 0.5, hr * 0.62], [1.1, 0.72, 0.85])); for (const s of [-1, 1]) head.add(sph(hr * 0.08, DARK, [s * hr * 0.22, -hr * 0.42, hr * 1.12], [1, 1.3, 0.6])); mouthY = -hr * 0.78; mouthZ = hr * 1.07;
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.ConeGeometry(hr * 0.12, hr * 0.5, 10), std(0xe8dcc0, 0.5)); h.position.set(s * hr * 0.6, hr * 0.78, -hr * 0.1); h.rotation.z = -s * 0.7; head.add(h); }
    head.add(sph(hr * 0.35, std(K.spots, 0.9), [hr * 0.45, hr * 0.45, hr * 0.55], [1, 1, 0.5])); }
  if (K.ears === 'flop') for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * hr * 0.82, hr * 0.45, -hr * 0.05); head.add(e); e.add(sph(hr * 0.32, std(0x7a4a22, 0.95), [s * hr * 0.12, -hr * 0.45, 0], [0.45, 1.25, 0.85])); e.rotation.z = s * 0.25; }
  if (K.ears === 'point') for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.ConeGeometry(hr * 0.38, hr * 0.7, 4), FUR); e.position.set(s * hr * 0.55, hr * 0.85, -hr * 0.05); e.rotation.z = -s * 0.35; head.add(e); const ei = new THREE.Mesh(new THREE.ConeGeometry(hr * 0.22, hr * 0.45, 4), PINK); ei.position.set(s * hr * 0.55, hr * 0.8, hr * 0.06); ei.rotation.z = -s * 0.35; head.add(ei); }
  if (K.ears === 'side') for (const s of [-1, 1]) { const e = sph(hr * 0.28, FUR, [s * hr * 1.05, hr * 0.3, -hr * 0.1], [1.4, 0.55, 0.8]); e.rotation.z = -s * 0.3; head.add(e); }
  const F = makeFace(head, { r: hr, ey: hr * 0.22, sep: K.sep, eyeR: K.eyeR, lidM: FUR, browM: DARK, mouthY, mouthZ, mouthW: kind === 'cow' ? 1.6 : 0.9, seed });
  const faceO = new THREE.Object3D(); faceO.position.set(0, 0, hr * 0.9); head.add(faceO); faceO.userData.face = true;
  { const fb = new THREE.Mesh(new THREE.SphereGeometry(hr * 0.8, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); fb.position.z = -hr * 0.3; fb.userData.noShadow = true; faceO.add(fb); }
  if (collar) { const c = new THREE.Mesh(new THREE.TorusGeometry(K.rB * 0.6, 0.012, 8, 24), std(collar, 0.5)); c.position.set(0, K.neck[1] * 0.3, K.neck[2] * 0.15); c.rotation.x = PI / 2 - 0.5; neck.add(c); const tag = cyl(0.018, 0.018, 0.004, std(0xe8c050, 0.3, { metalness: 0.7 }), [0, K.neck[1] * 0.3 - 0.03, K.neck[2] * 0.15 + K.rB * 0.6], 16, [PI / 2, 0, 0]); neck.add(tag); }
  // the vet's cone: a plastic cone around the head, open to the front
  let coneM = null; if (cone) { coneM = new THREE.Mesh(new THREE.CylinderGeometry(hr * 2.0, hr * 0.85, hr * 1.5, 28, 1, true), std(0xeef4fa, 0.25, { side: THREE.DoubleSide, transparent: true, opacity: 0.82 })); coneM.rotation.x = PI / 2; coneM.position.set(0, 0, hr * 0.35); coneM.userData.noShadow = true; head.add(coneM);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(hr * 2.0, 0.006, 6, 32), std(0xb8c8d8, 0.4)); rim.position.set(0, 0, hr * 1.1); head.add(rim); }
  // legs: hip groups with an upper and a lower part
  const legs = [];
  for (const [fx, fz] of [[-1, 1], [1, 1], [-1, 0], [1, 0]]) {
    const hp = new THREE.Group(); hp.position.set(fx * K.rB * 0.62, -K.rB * 0.2, fz ? K.len * 0.92 : K.len * 0.05); torso.add(hp);
    hp.add(cap(K.legR * 1.25, K.legL * 0.42, FUR, [0, -K.legL * 0.25, 0]));
    const kn = new THREE.Group(); kn.position.y = -K.legL * 0.5; hp.add(kn); kn.add(cap(K.legR, K.legL * 0.38, fz ? FUR2 : FUR, [0, -K.legL * 0.22, 0]));
    const paw = new THREE.Group(); paw.position.y = -K.legL * 0.48 + K.rB * 0.2 - K.rB * 0.2; kn.add(paw);
    paw.add(kind === 'cow' ? cyl(K.legR * 1.1, K.legR * 1.2, K.legL * 0.1, DARK, [0, 0, 0]) : sph(K.legR * 1.35, FUR2, [0, 0, K.legR * 0.4], [1, 0.6, 1.3]));
    legs.push({ hp, kn, paw, fx, fz });
  }
  // tail
  const tail = new THREE.Group(); tail.position.set(0, K.rB * 0.4, -K.rB * 0.6); torso.add(tail);
  if (K.tail === 'wag') { tail.add(cap(0.025, 0.2, FUR, [0, 0.11, -0.03], [-0.3, 0, 0])); tail.add(sph(0.03, FUR2, [0, 0.22, -0.07])); }
  if (K.tail === 'up') { for (let i = 0; i < 6; i++) tail.add(sph(0.022, FUR, [0, 0.04 + i * 0.05, -0.04 * Math.sin(i * 0.5)])); tail.add(sph(0.024, std(K.stripes, 0.9), [0, 0.32, -0.01])); }
  if (K.tail === 'rope') { tail.add(cyl(0.012, 0.012, 0.6, FUR, [0, -0.3, -0.03])); tail.add(sph(0.045, DARK, [0, -0.62, -0.03], [1, 1.6, 1])); }
  g.scale.setScalar(scale); shadowAll(g); if (coneM) coneM.castShadow = false;
  g.userData.tag = 'person';
  g.head = head; g.neck = neck; g.torso = torso; g.face = faceO; g.paw = legs[0].paw; g.pawL = legs[1].paw; g.tail = tail; g.legs = legs; g.kind = kind; g.F = F;
  const hipH = K.hip;
  // one pose: legs, torso pitch, head turn, a front paw lifted
  g.set = (t, { legs: lg = 'stand', paw = 0, pawW = 0, wag = 0, head: hd = [0, 0, 0], torso: tp = 0, bounce = 0 } = {}) => {
    let tx = 0, ty = hipH, tz = -K.len / 2, pitch = tp; const L = legs;
    for (const l of L) { l.hp.rotation.set(0, 0, 0); l.kn.rotation.set(0, 0, 0); l.kn.scale.set(1, 1, 1); }
    if (lg === 'walk' || lg === 'trot') { const sp = lg === 'trot' ? 11 : 7, w = t * sp; L.forEach((l, i) => { const ph = (i === 0 || i === 3) ? 0 : PI; l.hp.rotation.x = 0.45 * S(w + ph); l.kn.rotation.x = 0.5 * Math.max(0, S(w + ph + 1.2)); }); ty += 0.015 * Math.abs(Math.cos(w)) + bounce; }
    if (lg === 'sit') { pitch -= 0.62; ty = hipH * 0.42; const back = L.slice(2), front = L.slice(0, 2);
      for (const l of back) { l.hp.rotation.x = -1.25 + 0.62; l.kn.rotation.x = 1.7; } for (const l of front) { l.hp.rotation.x = 0.62; l.kn.scale.y = 1.25; } }
    if (lg === 'lie') { ty = K.rB * 0.95; for (const l of L) { l.hp.rotation.x = l.fz ? -1.35 : 1.35; l.kn.rotation.x = l.fz ? 0.2 : -0.2; } }
    if (lg === 'side') { ty = K.rB * 0.95; }   // lying on its side (torso rolled in the shot)
    // the front right paw: raise to "type" or wave
    if (paw > 0) { const l = L[0]; l.hp.rotation.x = lerp(l.hp.rotation.x, -1.25 + (lg === 'sit' ? 0.62 : 0), paw) + pawW; l.kn.rotation.x = lerp(l.kn.rotation.x, -0.5, paw); l.kn.scale.y = 1; }
    torso.position.set(tx, ty, tz + (lg === 'sit' ? K.len * 0.1 : 0)); torso.rotation.x = pitch;
    neck.rotation.x = -pitch * 0.85;
    head.rotation.set(hd[0], hd[1], hd[2]);
    tail.rotation.set(K.tail === 'rope' ? 0.15 : -0.4, 0, (K.tail === 'up' ? 0.25 : 0.9) * wag * S(t * 18) + (K.tail === 'up' ? 0.15 * S(t * 2) : 0));
    return g;
  };
  // beats: { at, legs, do, mood, look, talk, head }
  g.play = (t, beats) => {
    const { b, u } = beatAt(beats, t), D = b.do || 'idle';
    let o = { legs: b.legs || 'stand', wag: 0, paw: 0, pawW: 0, head: [0.04 * S(t * 0.9), 0.1 * S(t * 0.55), 0.04 * S(t * 0.7)], torso: 0.015 * S(t * 1.7), bounce: 0 };
    if (D === 'wag') { o.wag = 1; o.head[2] += 0.12 * S(t * 4); }
    if (D === 'excited') { o.wag = 1.2; o.bounce = 0.03 * Math.abs(S(t * 9)); o.head[0] -= 0.15; }
    if (D === 'paw') { o.paw = clamp(u / 0.25); o.pawW = 0.15 * S(t * 9); }
    if (D === 'type') { o.paw = 1; o.pawW = 0.12 + 0.1 * Math.abs(S(t * 16)); o.head = [0.35, 0.05 * S(t * 2), 0]; }
    if (D === 'bark') { o.head[0] -= 0.15 + 0.12 * Math.abs(S(t * 12)); o.torso -= 0.03 * Math.abs(S(t * 12)); }
    if (D === 'beg') { o.paw = 1; o.pawW = 0.1 * S(t * 7); o.head[2] = 0.25; o.wag = 0.6; }
    if (D === 'sleep') { o.head = [0.55, 0.15, 0.25]; o.torso += 0.02 * S(t * 2); }
    if (D === 'shock') { o.head[0] = -0.25; o.torso -= 0.08; o.wag = 0; o.bounce = 0.04 * Math.exp(-u * 6); }
    if (D === 'tilt') { o.head[2] = 0.32; }
    if (D === 'lookDown') { o.head = [0.7, 0, 0]; }
    if (b.head) o.head = o.head.map((v, i) => v + b.head[i]);
    let lx = 0, ly = 0;
    if (b.look) { g.set(t, o); const { yaw, pit } = lookAngles(g, head, b.look); o.head[1] += clamp(yaw * 0.6, -0.8, 0.8); o.head[0] += clamp(pit * 0.55, -0.5, 0.5); lx = clamp(yaw * 1.4, -1, 1); ly = clamp(-pit * 1.6, -1, 1); }
    g.set(t, o);
    F.set({ mood: b.mood || F.mood, lx, ly, talk: b.talk ? talkWave(t, seed) : 0, blink: D === 'sleep' ? 1 : blinkAt(t, seed), derp: b.derp ? 1 : 0 });
    return g;
  };
  g.set(0); return g;
}
const lerp = (a, b, k) => a + (b - a) * k;

// ---------- pigeon ----------
export function pigeon({ seed = 1, scale = 1 } = {}) {
  const g = new THREE.Group(), GREY = std(0x8d96a6, 0.85), DARKG = std(0x5a6272, 0.85), NECK = std(0x4a8a7a, 0.35, { metalness: 0.3 }), PURP = std(0x7a4a8a, 0.35, { metalness: 0.3 }), PINK = std(0xd8707a, 0.6);
  const rig = new THREE.Group(); rig.position.y = 0.12; g.add(rig);
  rig.add(sph(0.1, GREY, [0, 0, 0], [0.85, 0.8, 1.2]));
  rig.add(sph(0.07, NECK, [0, 0.08, 0.05], [0.85, 0.9, 0.8])); rig.add(sph(0.05, PURP, [0, 0.05, 0.07], [0.85, 0.6, 0.6]));
  const head = new THREE.Group(); head.position.set(0, 0.15, 0.08); rig.add(head);
  head.add(sph(0.06, GREY, [0, 0, 0]));
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.05, 8), std(0x3a3638, 0.5)); beak.rotation.x = PI / 2; beak.position.set(0, -0.012, 0.075); head.add(beak); head.add(sph(0.012, std(0xf2f0ea, 0.7), [0, 0.0, 0.06]));
  const F = makeFace(head, { r: 0.06, ey: 0.012, sep: 0.026, eyeR: 0.019, lidM: GREY, browM: std(0x202020, 0.6), mouthY: -0.03, mouthZ: 0.052, mouthW: 0.7, seed });
  const faceO = new THREE.Object3D(); faceO.position.set(0, 0, 0.05); head.add(faceO); faceO.userData.face = true; { const fb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); fb.userData.noShadow = true; faceO.add(fb); }
  const wings = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 0.07, 0.03, 0.0); rig.add(p); const w = sph(0.08, DARKG, [s * 0.02, -0.01, -0.04], [0.25, 0.6, 1.3]); p.add(w); for (let i = 0; i < 2; i++) p.add(box(0.008, 0.02, 0.05, std(0x2a2e38, 0.8), [s * 0.03, -0.03 + i * 0.03, -0.12])); return p; });
  const tail = new THREE.Group(); tail.position.set(0, 0.0, -0.11); rig.add(tail); tail.add(box(0.09, 0.012, 0.1, DARKG, [0, 0, -0.04], [0.25, 0, 0]));
  for (const s of [-1, 1]) { rig.add(cyl(0.006, 0.006, 0.07, PINK, [s * 0.03, -0.1, 0.01])); rig.add(box(0.03, 0.006, 0.035, PINK, [s * 0.03, -0.135, 0.02])); }
  g.scale.setScalar(scale); shadowAll(g); g.userData.tag = 'person';
  g.head = head; g.face = faceO; g.rig = rig; g.F = F;
  g.play = (t, beats) => {
    const { b, u } = beatAt(beats, t), D = b.do || 'idle';
    let hz = 0.02 * S(t * 7), hx = 0, flap = 0, ry = 0;
    if (D === 'bob' || D === 'walk') { hz = 0.035 * Math.max(0, S(t * 9)); }
    if (D === 'peck') { hx = 0.6 * Math.max(0, S(t * 8)); }
    if (D === 'flap') flap = 1;
    if (D === 'squat') { rig.position.y = 0.11; ry = -0.25; }
    else rig.position.y = 0.12 + (flap ? 0.02 * S(t * 30) : 0);
    rig.rotation.x = ry + (D === 'squat' ? 0.05 * S(t * 20) : 0);
    head.position.z = 0.08 + hz; head.rotation.set(hx + (b.head?.[0] || 0), b.head?.[1] || 0, b.head?.[2] || 0);
    wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.z = s * flap * (0.4 + 0.9 * S(t * 32)); });
    tail.rotation.x = D === 'squat' ? -0.5 : 0.05 * S(t * 3);
    let lx = 0, ly = 0; if (b.look) { const { yaw, pit } = lookAngles(g, head, b.look); head.rotation.y += clamp(yaw * 0.7, -1, 1); head.rotation.x += clamp(pit * 0.6, -0.6, 0.6); lx = clamp(yaw * 1.4, -1, 1); ly = clamp(-pit * 1.6, -1, 1); }
    F.set({ mood: b.mood || F.mood, lx, ly, talk: b.talk ? talkWave(t, seed) : 0, blink: blinkAt(t, seed) });
    return g;
  };
  g.play(0, [{ at: 0 }]); return g;
}

// ---------- fish ----------
export function fish({ color = 0xff8a2a, seed = 1, scale = 1 } = {}) {
  const g = new THREE.Group(), M = std(color, 0.4), FIN = std(new THREE.Color(color).offsetHSL(0, 0, -0.1).getHex(), 0.5, { side: THREE.DoubleSide }), BELLY = std(0xffe0b0, 0.5);
  const rig = new THREE.Group(); g.add(rig);
  const head = new THREE.Group(); rig.add(head);
  head.add(sph(0.12, M, [0, 0, 0], [0.75, 0.95, 1.25])); head.add(sph(0.09, BELLY, [0, -0.04, 0.02], [0.7, 0.6, 1.1]));
  for (let i = 0; i < 2; i++) head.add(sph(0.125, std(0xffffff, 0.5), [0, 0, -0.03 - i * 0.07], [0.76, 0.96, 0.08]));
  const F = makeFace(head, { r: 0.13, ey: 0.03, sep: 0.045, eyeR: 0.033, lidM: M, browM: std(0x2a1a10, 0.6), mouthY: -0.035, mouthZ: 0.145, mouthW: 0.8, seed });
  for (const s of [-1, 1]) { const lip = cap(0.012, 0.03, std(0xf06a5a, 0.5), [0, -0.035 + s * 0.012, 0.146]); lip.rotation.z = PI / 2; head.add(lip); }
  const faceO = new THREE.Object3D(); faceO.position.set(0, 0, 0.12); head.add(faceO); faceO.userData.face = true; { const fb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); fb.userData.noShadow = true; faceO.add(fb); }
  const tailG = new THREE.Group(); tailG.position.z = -0.14; rig.add(tailG);
  const ts = new THREE.Shape(); ts.moveTo(0, 0); ts.lineTo(-0.12, 0.1); ts.quadraticCurveTo(-0.09, 0, -0.12, -0.1); ts.lineTo(0, 0);
  const tm = new THREE.Mesh(new THREE.ShapeGeometry(ts, 8), FIN); tm.rotation.y = PI / 2; tailG.add(tm);
  const dorsal = new THREE.Mesh(new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-0.08, 0); s.quadraticCurveTo(0, 0.1, 0.08, 0); return s; })(), 8), FIN); dorsal.rotation.y = PI / 2; dorsal.position.y = 0.1; rig.add(dorsal);
  const fins = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 0.085, -0.03, 0.0); rig.add(p); p.add(sph(0.04, FIN, [s * 0.02, 0, -0.03], [0.15, 0.6, 1])); return p; });
  g.scale.setScalar(scale); shadowAll(g); g.userData.tag = 'person';
  g.head = head; g.face = faceO; g.F = F; g.rig = rig;
  g.play = (t, beats) => {
    const { b } = beatAt(beats, t), D = b.do || 'idle', sp = D === 'swim' ? 12 : D === 'dart' ? 22 : 5;
    tailG.rotation.y = 0.45 * S(t * sp); rig.rotation.y = -0.06 * S(t * sp); fins.forEach((f, i) => f.rotation.y = (i ? 1 : -1) * (0.3 + 0.3 * S(t * 6 + i)));
    rig.position.y = 0.01 * S(t * 2.1 + seed); rig.rotation.x = b.pitch || 0;
    let lx = 0, ly = 0; if (b.look) { const { yaw, pit } = lookAngles(g, head, b.look); lx = clamp(yaw * 1.6, -1, 1); ly = clamp(-pit * 1.8, -1, 1); }
    F.set({ mood: b.mood || F.mood, lx, ly, talk: b.talk ? talkWave(t, seed) : 0, blink: blinkAt(t, seed) });
    return g;
  };
  g.play(0, [{ at: 0 }]); return g;
}

// ---------- the review card: a phone app card held in front of the camera ----------
const rr = (x, X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
function starPath(x, cx, cy, R0, r0) { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rad = i % 2 ? r0 : R0; x.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); } x.closePath(); }
function wrap(x, text, maxW) { const out = []; for (const para of text.split('\n')) { let line = ''; for (const w of para.split(' ')) { const tr = line ? line + ' ' + w : w; if (x.measureText(tr).width > maxW && line) { out.push(line); line = w; } else line = tr; } out.push(line); } return out; }
const ICON = { dog: '#c8873e', cat: '#b8a890', cow: '#2a2a2a', pigeon: '#6a7a90', fish: '#ff8a2a', mosquito: '#5a6a3a', chimp: '#5a3a22' };
export function reviewCard({ who = 'dog', name = 'Buddy', stars = 1, text = '', badge = 'Verified customer', W = 1024, lines = 4 } = {}) {
  const H = 250 + lines * 74;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; let last = '';
  const draw = (n, chars, stamp) => {
    const key = `${n.toFixed(2)}|${chars}|${stamp}`; if (key === last) return; last = key;
    x.clearRect(0, 0, W, H); x.fillStyle = '#ffffff'; rr(x, 6, 6, W - 12, H - 12, 46); x.fill();
    x.fillStyle = ICON[who] || '#888'; x.beginPath(); x.arc(92, 92, 56, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.font = '900 62px Arial Black, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(who[0].toUpperCase(), 92, 96);
    x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = '#16181d'; x.font = '900 54px Arial Black, Arial'; x.fillText(name, 172, 88);
    x.fillStyle = '#6b7280'; x.font = '600 34px Arial'; x.fillText(badge, 174, 134);
    for (let i = 0; i < 5; i++) { const k = clamp(n - i), cx = 92 + i * 92, cy = 200, s = 1 + 0.35 * S(PI * clamp(k * 1.25));
      starPath(x, cx, cy, 38 * s, 16 * s); x.fillStyle = k > 0.5 ? '#ffb400' : '#d9dce1'; x.fill(); }
    x.fillStyle = '#16181d'; x.font = '700 56px Arial'; const full = text.slice(0, chars), L = wrap(x, full, W - 120);
    L.slice(0, lines).forEach((l, i) => x.fillText(l, 60, 300 + i * 72));
    if (chars < text.length && chars > 0) { const lastL = L[Math.min(L.length, lines) - 1] || ''; const cw = x.measureText(lastL).width; x.fillStyle = '#ffb400'; x.fillRect(64 + cw, 300 + (Math.min(L.length, lines) - 1) * 72 - 46, 6, 54); }
    if (stamp > 0) { x.save(); x.translate(W - 210, 150); x.rotate(-0.22); x.globalAlpha = clamp(stamp * 1.5); const sc = 1 + 1.2 * (1 - clamp(stamp * 2)); x.scale(sc, sc);
      x.strokeStyle = '#d0202e'; x.lineWidth = 12; rr(x, -170, -62, 340, 124, 18); x.stroke(); x.fillStyle = '#d0202e'; x.font = '900 56px Arial Black, Arial'; x.textAlign = 'center'; x.fillText(stamp > 0 ? (stars <= 1 ? '1 STAR' : stars + ' STARS') : '', 0, 22); x.restore(); }
    tex.needsUpdate = true;
  };
  const g = new THREE.Group(), aspect = H / W;
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.05, aspect + 0.05, 0.04), new THREE.MeshBasicMaterial({ color: 0x111318, depthTest: false, depthWrite: false, toneMapped: false }));
  back.position.z = -0.03; back.renderOrder = 998; g.add(back);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1, aspect), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  face.renderOrder = 999; g.add(face); face.userData.text = true; back.userData.noShadow = face.userData.noShadow = true;
  let cam = null, Y = 0.5, Wf = 0.84;
  g.attach = (scene, camera, { y = 0.5, w = 0.84 } = {}) => { cam = camera; Y = y; Wf = w; if (!camera.parent) scene.add(camera); camera.add(g); return g; };
  // o.in: pop-in time; o.stars [t0, t1] fill; o.type [t0, t1] typing; o.stamp: time of the red stamp; o.n: final star count
  g.set = (t, o = {}) => {
    const tin = o.in ?? 0, k = clamp((t - tin) / 0.3), pop = k <= 0 ? 0 : 1 + 0.12 * S(PI * k) * (1 - k);
    g.visible = t >= tin && (o.out == null || t < o.out);
    const n = o.n ?? stars, [s0, s1] = o.stars || [tin + 0.15, tin + 0.15 + 0.12 * n], sf = s1 > s0 ? clamp((t - s0) / (s1 - s0)) * n : n;
    const n2 = o.drop ? (t > o.drop[0] ? lerp(n, o.drop[1], clamp((t - o.drop[0]) / 0.3)) : sf) : sf;
    const [y0, y1] = o.type || [tin + 0.2, tin + 1.5], ch = Math.round(clamp((t - y0) / (y1 - y0)) * text.length);
    draw(n2, ch, o.stamp != null ? clamp((t - o.stamp) / 0.35) : 0);
    if (cam) { const d = 0.5, hh = d * Math.tan(cam.fov * PI / 360), ww = hh * cam.aspect, s = 2 * ww * Wf;
      g.position.set(0, Y * hh, -d); g.scale.setScalar(s * pop); g.rotation.set(-0.06 + 0.02 * S(t * 1.3), 0.08 * S(t * 0.9), 0.012 * S(t * 1.1)); }
    return g;
  };
  g.draw = draw; return g;
}

// ---------- props ----------
export function phoneProp(glow = '#ffffff') { const g = new THREE.Group(); g.add(box(0.075, 0.15, 0.01, std(0x16161a, 0.3))); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.138), new THREE.MeshBasicMaterial({ color: glow, toneMapped: false }));
  s.position.z = 0.0055; g.add(s); for (let i = 0; i < 5; i++) { const st = box(0.009, 0.009, 0.002, basic(i < 1 ? 0xffb400 : 0xd0d0d0), [-0.022 + i * 0.011, 0.04, 0.007]); g.add(st); } g.userData.grip = { at: [0, 0, 0], axis: [0, 1, 0], r: 0.03 }; return shadowAll(g); }
export function bowl(color = 0xd03a3a) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.07, 28, 1, true), std(color, 0.4, { side: THREE.DoubleSide })); b.position.y = 0.035; g.add(b); g.add(cyl(0.1, 0.1, 0.01, std(color, 0.4), [0, 0.005, 0], 28));
  const food = new THREE.Group(); g.add(food); const fm = std(0x8a5a2a, 0.8); for (let i = 0; i < 40; i++) { const a = i * 2.4, d = 0.1 * Math.sqrt(i / 40); food.add(sph(0.014, fm, [Math.cos(a) * d, 0.012 + (i % 3) * 0.008, Math.sin(a) * d], [1, 0.7, 1], 8)); } g.food = food; return shadowAll(g); }
export function kibbleBag() { const g = new THREE.Group(); const t = canvasTex(256, 384, (x, w, h) => { x.fillStyle = '#d8402a'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd040'; x.font = '900 64px Arial Black, Arial'; x.textAlign = 'center'; x.fillText('DOG', w / 2, 110); x.fillText('FOOD', w / 2, 180); x.fillStyle = '#fff'; x.beginPath(); x.arc(w / 2, 280, 60, 0, 7); x.fill(); x.fillStyle = '#c8873e'; x.beginPath(); x.arc(w / 2, 285, 40, 0, 7); x.fill(); });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.09), [std(0xd8402a), std(0xd8402a), std(0xd8402a), std(0xd8402a), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), std(0xd8402a)]); g.add(m); g.userData.grip = { at: [0, 0.12, 0], axis: [1, 0, 0], r: 0.03 }; return shadowAll(g); }
export function milkCarton() { const g = new THREE.Group(); const t = canvasTex(256, 384, (x, w, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); x.fillStyle = '#2a6ad8'; x.fillRect(0, 0, w, 60); x.font = '900 80px Arial Black, Arial'; x.textAlign = 'center'; x.fillText('MILK', w / 2, 170); x.fillStyle = '#111'; for (const [cx, cy, r] of [[70, 260, 30], [180, 300, 40], [120, 340, 20]]) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); } });
  const fm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.08), [fm, fm, std(0xffffff), std(0xffffff), fm, fm])); const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.057, 0.05, 4), std(0x2a6ad8, 0.5)); roof.rotation.y = PI / 4; roof.position.y = 0.125; g.add(roof);
  g.userData.grip = { at: [0, 0, 0], axis: [0, 1, 0], r: 0.04 }; return shadowAll(g); }
export function treatBag(color = 0x2a9ad8) { const g = new THREE.Group(); const t = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#' + color.toString(16).padStart(6, '0'); x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = '900 60px Arial Black, Arial'; x.textAlign = 'center'; x.fillText('TREATS', w / 2, 120); x.fillStyle = '#ffd040'; starPath(x, w / 2, 185, 40, 17); x.fill(); });
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 }); g.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.07), [std(color), std(color), std(color), std(color), m, m])); g.position.y = 0; const h = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 16, PI), std(0xf2f2f2, 0.6)); h.position.y = 0.1; g.add(h);
  g.userData.grip = { at: [0, 0.14, 0], axis: [1, 0, 0], r: 0.01 }; return shadowAll(g); }
export function biscuit() { const g = new THREE.Group(), m = std(0xd8a050, 0.8); g.add(cap(0.018, 0.05, m, [0, 0, 0], [0, 0, PI / 2])); for (const s of [-1, 1]) for (const k of [-1, 1]) g.add(sph(0.022, m, [s * 0.04, k * 0.014, 0])); g.userData.grip = { at: [0, 0, 0], axis: [1, 0, 0], r: 0.02 }; return shadowAll(g); }
export function carModern(color = 0xd8262a) {
  const g = new THREE.Group(), P = std(color, 0.25, { metalness: 0.5 }), Gl = std(0x1a2a3a, 0.05, { metalness: 0.9 }), T = std(0x141414, 0.8), C = std(0xd8d8d8, 0.2, { metalness: 0.9 });
  g.add(box(1.8, 0.5, 4.2, P, [0, 0.55, 0])); const cab = box(1.6, 0.48, 2.1, P, [0, 1.02, -0.2]); g.add(cab);
  const ws = box(1.5, 0.05, 0.75, Gl, [0, 1.06, 0.98], [-0.95, 0, 0]); g.add(ws); g.windshield = ws;
  g.add(box(1.5, 0.4, 0.05, Gl, [0, 1.04, -1.27], [0.4, 0, 0])); for (const s of [-1, 1]) g.add(box(0.03, 0.36, 1.8, Gl, [s * 0.81, 1.04, -0.2]));
  for (const [x, z] of [[-0.85, 1.35], [0.85, 1.35], [-0.85, -1.35], [0.85, -1.35]]) { g.add(cyl(0.36, 0.36, 0.25, T, [x, 0.36, z], 24, [0, 0, PI / 2])); g.add(cyl(0.2, 0.2, 0.26, C, [x, 0.36, z], 16, [0, 0, PI / 2])); }
  for (const s of [-1, 1]) { g.add(box(0.35, 0.1, 0.03, basic(0xfff4d0), [s * 0.6, 0.62, 2.1])); g.add(box(0.35, 0.1, 0.03, basic(0xd01020), [s * 0.6, 0.62, -2.1])); }
  g.userData.tag = 'car'; return shadowAll(g);
}
export function hookLine({ len = 2 } = {}) { const g = new THREE.Group(), met = std(0xb8bcc4, 0.2, { metalness: 0.9 });
  g.add(cyl(0.0015, 0.0015, len, basic(0xe8e8e8), [0, len / 2 + 0.06, 0], 4)); g.add(cyl(0.004, 0.004, 0.08, met, [0, 0.03, 0], 8));
  const curve = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 16, PI * 1.3), met); curve.rotation.z = PI; curve.position.set(0.022, -0.01, 0); g.add(curve);
  const worm = new THREE.Group(); const wm = std(0xd86a7a, 0.6); for (let i = 0; i < 7; i++) worm.add(sph(0.011, wm, [0.01 * Math.sin(i), -0.01 - i * 0.012, 0.02 * Math.cos(i * 0.9)], [1, 1, 1], 10)); g.add(worm); g.worm = worm;
  const bob = sph(0.03, std(0xe82a2a, 0.4), [0, len + 0.06, 0]); g.add(bob); return shadowAll(g); }
// a big 3D rating badge ("4.9 ★") on a stand; badge.set(text, color)
export function ratingBadge({ w = 0.7, h = 0.32 } = {}) { const g = new THREE.Group(); let last = '';
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const x = c.getContext('2d'); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false })); m.userData.text = true; m.userData.noShadow = true; g.add(m);
  g.set = (txt, col = '#ffb400') => { const k = txt + col; if (k === last) return g; last = k; x.clearRect(0, 0, c.width, c.height); x.fillStyle = 'rgba(16,18,24,0.92)'; rr(x, 4, 4, c.width - 8, c.height - 8, 40); x.fill();
    x.fillStyle = col; x.font = `900 ${Math.round(c.height * 0.62)}px Arial Black, Arial`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, c.width * 0.42, c.height * 0.54); starPath(x, c.width * 0.82, c.height * 0.5, c.height * 0.3, c.height * 0.13); x.fill(); tex.needsUpdate = true; return g; };
  g.set('5.0'); return g; }
export function digitalClock(text = '4:00 AM') { const g = new THREE.Group(); g.add(box(0.36, 0.14, 0.1, std(0x1a1a1e, 0.4), [0, 0.07, 0]));
  const t = canvasTex(512, 192, (x, w, h) => { x.fillStyle = '#080808'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff3030'; x.font = '900 120px Courier New, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 6); });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.11), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); s.position.set(0, 0.07, 0.051); s.userData.text = true; g.add(s); return shadowAll(g); }
export function clockFace(r = 0.2) { const g = new THREE.Group(); g.add(cyl(r, r, 0.04, std(0xf6f6f2, 0.5), [0, 0, 0], 32, [PI / 2, 0, 0])); const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.015, 8, 32), std(0x222222, 0.4)); g.add(rim);
  const hm = basic(0x111111); const hh = box(0.012, r * 0.5, 0.01, hm, [0, r * 0.25, 0.025]), mh = box(0.008, r * 0.8, 0.01, hm, [0, r * 0.4, 0.03]); const H = new THREE.Group(), Mi = new THREE.Group(); H.add(hh); Mi.add(mh); H.position.z = Mi.position.z = 0; g.add(H, Mi);
  for (let i = 0; i < 12; i++) g.add(box(0.01, 0.03, 0.01, hm, [Math.sin(i * PI / 6) * r * 0.85, Math.cos(i * PI / 6) * r * 0.85, 0.025], [0, 0, -i * PI / 6]));
  g.setTime = m => { Mi.rotation.z = -m / 60 * 2 * PI; H.rotation.z = -m / 720 * 2 * PI; }; return shadowAll(g); }
export { shadowAll as shadowPets };
