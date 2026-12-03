// Everyday and wartime things for zach-d-films stories (all made in code, reusable):
//   bat({bomb}) + batFlock(n), bomber() with bay doors and canister(), house() (with an attic vent), hangar(), staffCar(),
//   cage() with a door, crate(label), fire(n), moneyRain(n), desk(), paper(lines), stamp(word), room(), label textures, glasses().
// Every animated thing has update(t) (or a named method) that depends only on t.
import * as THREE from 'three';

const R = seed => { let a = seed * 9301 + 49297; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; };
const std = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
export const shadowAll = o => { o.traverse(c => { if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
const box = (w, h, d, m, p = [0, 0, 0], r = [0, 0, 0]) => { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.position.set(...p); x.rotation.set(...r); return x; };
const cyl = (r0, r1, h, m, p = [0, 0, 0], seg = 16) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); x.position.set(...p); return x; };
const sph = (r, m, p = [0, 0, 0], s = [1, 1, 1], seg = 20) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg / 2), m); x.position.set(...p); x.scale.set(...s); return x; };

// text on a canvas: labelTex('PROJECT X-RAY', { bg, fg, font, w, h, border })
const _lt = {};
export function labelTex(text, { bg = '#d8c9a0', fg = '#1d1a14', font = 'bold 64px Arial Black, Arial', w = 512, h = 256, border = 0, lines = null, align = 'center' } = {}) {
  const key = [text, bg, fg, font, w, h, border, lines && lines.join('|')].join('~'); if (_lt[key]) return _lt[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.fillStyle = fg; g.strokeStyle = fg; g.font = font; g.textAlign = align; g.textBaseline = 'middle';
  if (border) { g.lineWidth = border; g.strokeRect(border, border, w - 2 * border, h - 2 * border); }
  if (lines) { const lh = h / (lines.length + 1); lines.forEach((l, i) => { g.font = i === 0 ? font : font.replace(/\d+px/, m => Math.round(parseInt(m) * 0.55) + 'px'); g.fillText(l, align === 'left' ? 30 : w / 2, lh * (i + 1)); }); }
  else g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return (_lt[key] = t);
}

// ---------- bats ----------
// a cartoon bat facing +z: big eyes, ears, flapping wings; bomb: a tiny incendiary clipped under it.
// b.update(t, { rate, amp }) flaps; b.fold(k) folds the wings (hanging); b.mood('happy' | 'sad' | 'angry' | 'shock'); b.blink(v)
export function bat({ color = 0x4a3a40, wing = 0x2e2428, bomb = false, scale = 1, seed = 1 } = {}) {
  const g = new THREE.Group(), m = std(color, 0.7), wm = new THREE.MeshStandardMaterial({ color: wing, roughness: 0.8, side: THREE.DoubleSide });
  const black = new THREE.MeshBasicMaterial({ color: 0x0c0a0c }), white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const body = sph(0.12, m, [0, 0, 0], [0.85, 1.0, 0.8]); g.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.13, 0.02); g.add(head);
  head.add(sph(0.1, m, [0, 0, 0], [1.1, 0.95, 1]));
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.11, 10), m); ear.position.set(s * 0.06, 0.1, 0); ear.rotation.z = -s * 0.35; head.add(ear);
    const eye = sph(0.034, white, [s * 0.043, 0.012, 0.075], [1, 1.15, 0.6]); head.add(eye);
    const pupil = sph(0.018, black, [s * 0.043, 0.008, 0.096], [1, 1.1, 0.5]); head.add(pupil);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.03, 4, 6), black); brow.rotation.z = Math.PI / 2; brow.position.set(s * 0.043, 0.06, 0.085); head.add(brow);
    g.userData['eye' + s] = { eye, pupil, brow, s };
  }
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.025, 6), white); f.position.set(s * 0.018, -0.045, 0.09); f.rotation.x = Math.PI; head.add(f); } // fangs
  // wings: a scalloped membrane, pivot at the shoulder
  const shape = new THREE.Shape(); shape.moveTo(0, 0.04); shape.lineTo(0.36, 0.1); shape.lineTo(0.44, -0.02);
  shape.quadraticCurveTo(0.36, -0.02, 0.32, -0.1); shape.quadraticCurveTo(0.24, -0.06, 0.2, -0.13); shape.quadraticCurveTo(0.12, -0.07, 0.04, -0.1); shape.lineTo(0, -0.04);
  const wings = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 0.07, 0.03, 0); g.add(p);
    const w = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), wm); w.rotation.x = -Math.PI / 2; if (s < 0) w.scale.x = -1; p.add(w); return p; });
  let bombG = null;
  if (bomb) {
    bombG = new THREE.Group(); bombG.position.set(0, -0.15, 0.0); g.add(bombG); g.userData.bomb = bombG;
    const bb = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.12, 6, 12), std(0x58603e, 0.5, { metalness: 0.3 })); bb.rotation.x = Math.PI / 2; bombG.add(bb);
    for (let i = 0; i < 4; i++) { const f = box(0.004, 0.05, 0.05, std(0x3a3f2a), [0, 0, -0.1]); f.rotation.z = i * Math.PI / 2; f.position.set(Math.sin(i * Math.PI / 2) * 0.03, Math.cos(i * Math.PI / 2) * 0.03, -0.1); bombG.add(f); }
    bombG.add(box(0.01, 0.07, 0.012, std(0xb9a77a), [0, 0.05, 0.01]));                               // the clip
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3a1a })); led.position.set(0, 0.02, 0.09); bombG.add(led); g.userData.led = led;
  }
  g.scale.setScalar(scale); shadowAll(g);
  let fold = 0;
  g.update = (t, { rate = 9, amp = 1 } = {}) => {
    const a = Math.sin(t * rate + seed * 2.1) * 0.9 * amp * (1 - fold);
    wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.z = s * (a - fold * 1.25); w.rotation.y = -s * fold * 0.9; });
    body.position.y = -Math.cos(t * rate + seed * 2.1) * 0.02 * amp * (1 - fold);
    if (g.userData.led) g.userData.led.visible = Math.sin(t * 8) > 0;
  };
  g.fold = k => { fold = k; g.update(0, { amp: 0 }); };
  g.mood = (name = 'happy') => {
    for (const s of [-1, 1]) { const E = g.userData['eye' + s];
      E.brow.rotation.z = Math.PI / 2 + s * ({ sad: -0.5, angry: 0.55, shock: 0, happy: -0.1 }[name] || 0);
      E.brow.position.y = name === 'shock' ? 0.075 : 0.06; E.pupil.scale.setScalar(name === 'shock' ? 0.55 : 1); E.pupil.position.y = name === 'sad' ? -0.004 : 0.008; }
  };
  g.blink = v => { for (const s of [-1, 1]) { const E = g.userData['eye' + s]; E.eye.scale.y = 1.15 * Math.max(0.08, 1 - v); E.pupil.visible = v < 0.5; } };
  g.mood('happy'); g.update(0);
  return g;
}
// a flock: n bats around a moving centre; update(t, centre [x,y,z], { spread }) - each bat wanders, faces where it flies
export function batFlock(n = 40, { spread = [6, 3, 6], seed = 5, bombs = true, scale = 1 } = {}) {
  const g = new THREE.Group(), r = R(seed), B = [];
  for (let i = 0; i < n; i++) { const b = bat({ bomb: bombs, seed: i, scale: scale * (0.8 + r() * 0.4) }); g.add(b);
    B.push({ b, o: [(r() - 0.5) * spread[0], (r() - 0.5) * spread[1], (r() - 0.5) * spread[2]], f: [0.6 + r(), 0.5 + r(), 0.7 + r()], p: r() * 6, rate: 8 + r() * 5 }); }
  g.bats = B.map(x => x.b);
  g.update = (t, c = [0, 0, 0], { heading = [0, 0, 1], wander = 1 } = {}) => {
    const h = new THREE.Vector3(...heading).normalize();
    B.forEach(x => {
      const p = [c[0] + x.o[0] + Math.sin(t * x.f[0] + x.p) * 0.8 * wander, c[1] + x.o[1] + Math.sin(t * x.f[1] * 1.3 + x.p) * 0.4 * wander, c[2] + x.o[2] + Math.cos(t * x.f[2] + x.p) * 0.8 * wander];
      x.b.position.set(...p); x.b.lookAt(p[0] + h.x + Math.cos(t * x.f[0] + x.p) * 0.3 * wander, p[1] + h.y, p[2] + h.z);
      x.b.update(t, { rate: x.rate });
    });
  };
  return g;
}

// ---------- vehicles and buildings ----------
// a twin-engine bomber facing +z: props spin with t; bay(k) opens the bomb bay
export function bomber({ color = 0x5b6440 } = {}) {
  const g = new THREE.Group(), m = std(color, 0.55, { metalness: 0.3 }), dk = std(0x2b2e24, 0.6), gl = std(0x9fc4d8, 0.1, { metalness: 0.5 });
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.75, 9, 10, 20), m); fus.rotation.x = Math.PI / 2; g.add(fus);
  g.add(sph(0.62, gl, [0, 0.15, 5.1], [1, 0.9, 1.2]));
  g.add(box(19, 0.18, 2.4, m, [0, 0.1, 0.8])); for (const s of [-1, 1]) { g.add(box(5.5, 0.12, 1.4, m, [s * 2.4, 0.7, -5.2])); g.add(box(0.12, 2.0, 1.4, m, [s * 4.9, 1.4, -5.3])); }
  const props = [];
  for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 2.6, 8, 14), m); n.rotation.x = Math.PI / 2; n.position.set(s * 3.4, 0, 1.4); g.add(n);
    const p = new THREE.Group(); p.position.set(s * 3.4, 0, 3.05); g.add(p); for (let i = 0; i < 3; i++) { const bl = box(0.18, 1.7, 0.05, dk, [0, 0.85, 0]); const h = new THREE.Group(); h.rotation.z = i * 2.094; h.add(bl); p.add(h); }
    props.push(p); }
  const doors = [-1, 1].map(s => { const d = new THREE.Group(); d.position.set(s * 0.45, -0.68, 0.5); g.add(d); d.add(box(0.5, 0.06, 2.6, dk, [-s * 0.25, 0, 0])); return d; });
  g.update = t => props.forEach(p => { p.rotation.z = t * 40; });
  g.bay = k => doors.forEach((d, i) => { d.rotation.z = (i ? 1 : -1) * -1.3 * k; });
  return shadowAll(g);
}
// a bat canister with a little parachute (open: 0..1)
export function canister({ open = 0 } = {}) {
  const g = new THREE.Group(), m = std(0x6a6f5a, 0.5, { metalness: 0.4 });
  g.add(cyl(0.28, 0.28, 1.4, m, [0, 0, 0], 16)); g.add(sph(0.28, m, [0, -0.7, 0])); for (let i = 0; i < 4; i++) { const f = box(0.02, 0.4, 0.35, m, [0, 0.8, 0]); f.rotation.y = i * Math.PI / 2; g.add(f); }
  const chute = new THREE.Mesh(new THREE.SphereGeometry(1.2, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2.4), std(0xe8e2d0, 0.9, { side: THREE.DoubleSide })); chute.position.y = 2.6; g.add(chute);
  g.open = k => { chute.scale.set(0.1 + k * 0.9, 0.1 + k * 0.9, 0.1 + k * 0.9); chute.visible = k > 0.02; };
  g.open(open); return shadowAll(g);
}
// a house with a pitched roof and a dark attic vent in the gable (front = +z); lit windows at night: house({ lit: true })
export function house({ w = 6, d = 7, h = 3.2, wall = 0xd9cbb0, roof = 0x4a4e57, lit = false, seed = 1 } = {}) {
  const g = new THREE.Group(), wm = std(wall, 0.9), rm = std(roof, 0.75), dark = new THREE.MeshBasicMaterial({ color: 0x0a0806 });
  const win = lit ? new THREE.MeshStandardMaterial({ color: 0xffd38a, emissive: 0xffb050, emissiveIntensity: 1.4 }) : std(0x2b3440, 0.2, { metalness: 0.3 });
  g.add(box(w, h, d, wm, [0, h / 2, 0]));
  const rh = w * 0.42, sl = Math.hypot(w / 2, rh);
  for (const s of [-1, 1]) g.add(box(sl + 0.3, 0.14, d + 0.6, rm, [s * w / 4, h + rh / 2, 0], [0, 0, -s * Math.atan2(rh, w / 2)]));
  const gs = new THREE.Shape(); gs.moveTo(-w / 2, 0); gs.lineTo(w / 2, 0); gs.lineTo(0, rh); gs.closePath();
  for (const z of [d / 2, -d / 2]) { const gm = new THREE.Mesh(new THREE.ShapeGeometry(gs), wm); gm.position.set(0, h, z); if (z < 0) gm.rotation.y = Math.PI; g.add(gm); }
  const vent = box(0.7, 0.45, 0.05, dark, [0, h + rh * 0.4, d / 2 + 0.02]); g.add(vent); g.userData.vent = vent;
  const r = R(seed); for (let i = 0; i < 2; i++) g.add(box(0.9, 1.0, 0.05, (lit && r() > 0.3) ? win : std(0x2b3440, 0.2), [(i ? 1 : -1) * w * 0.25, h * 0.55, d / 2 + 0.02]));
  g.add(box(0.9, 1.9, 0.05, std(0x5a3d26), [0, 0.95, d / 2 + 0.02]));
  return shadowAll(g);
}
// a curved hangar open at the front (+z); its roof can burn (put fire() on it)
export function hangar({ w = 16, d = 20, color = 0x8a8f86 } = {}) {
  const g = new THREE.Group(), m = std(color, 0.6, { metalness: 0.4, side: THREE.DoubleSide });
  const arch = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, d, 40, 1, true, -Math.PI / 2, Math.PI), m); arch.rotation.z = Math.PI / 2; arch.rotation.y = Math.PI / 2; arch.position.y = 0; g.add(arch);
  for (let z = -d / 2; z <= d / 2; z += 2.5) { const rib = new THREE.Mesh(new THREE.TorusGeometry(w / 2 + 0.05, 0.08, 6, 40, Math.PI), std(0x5d625a)); rib.position.z = z; g.add(rib); }
  const back = new THREE.Mesh(new THREE.CircleGeometry(w / 2, 40, 0, Math.PI), m); back.position.z = -d / 2; g.add(back);
  return shadowAll(g);
}
// a 1940s staff car facing +z
export function staffCar({ color = 0x4f5a36 } = {}) {
  const g = new THREE.Group(), m = std(color, 0.5, { metalness: 0.3 }), dk = std(0x161616, 0.7), gl = std(0x8fb2c4, 0.1, { metalness: 0.5 });
  g.add(box(1.8, 0.7, 4.2, m, [0, 0.75, 0])); g.add(box(1.6, 0.6, 1.9, m, [0, 1.4, -0.4])); g.add(box(1.5, 0.45, 0.05, gl, [0, 1.45, 0.56], [-0.3, 0, 0]));
  const hood = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.2, 6, 12), m); hood.rotation.x = Math.PI / 2; hood.position.set(0, 0.95, 1.4); hood.scale.set(1.3, 0.8, 1); g.add(hood);
  for (const [x, z] of [[-0.9, 1.3], [0.9, 1.3], [-0.9, -1.3], [0.9, -1.3]]) { const w = cyl(0.42, 0.42, 0.3, dk, [x, 0.42, z], 18); w.rotation.z = Math.PI / 2; g.add(w); }
  for (const s of [-1, 1]) g.add(sph(0.14, std(0xfff4d8, 0.2, { emissive: 0x332a10 }), [s * 0.6, 1.0, 2.1]));
  g.add(box(0.25, 0.25, 0.04, std(0xffffff), [0.75, 1.2, -0.4], [0, 0, 0])); // a white star patch
  return shadowAll(g);
}
// a wire cage; door(k) swings it open (0..1). The front (+z) has the door.
export function cage({ w = 1.4, h = 1.0, d = 1.0 } = {}) {
  const g = new THREE.Group(), m = std(0x9c9a92, 0.4, { metalness: 0.7 }), f = std(0x6a5a44, 0.8);
  g.add(box(w, 0.06, d, f, [0, 0.03, 0])); g.add(box(w, 0.04, d, f, [0, h, 0]));
  const bars = (x0, z0, x1, z1, n) => { for (let i = 0; i <= n; i++) { const k = i / n; g.add(cyl(0.01, 0.01, h, m, [x0 + (x1 - x0) * k, h / 2, z0 + (z1 - z0) * k], 5)); } };
  bars(-w / 2, -d / 2, w / 2, -d / 2, 14); bars(-w / 2, -d / 2, -w / 2, d / 2, 10); bars(w / 2, -d / 2, w / 2, d / 2, 10);
  const door = new THREE.Group(); door.position.set(-w / 2, 0, d / 2); g.add(door);
  for (let i = 0; i <= 14; i++) door.add(cyl(0.01, 0.01, h, m, [i / 14 * w, h / 2, 0], 5));
  door.add(box(w, 0.03, 0.03, m, [w / 2, 0.05, 0])); door.add(box(w, 0.03, 0.03, m, [w / 2, h - 0.05, 0]));
  g.door = k => { door.rotation.y = -k * 1.9; };
  return shadowAll(g);
}
// a wooden crate with a stencilled label on its front (+z)
export function crate(label = 'PROJECT X-RAY', { s = 1, sub = null } = {}) {
  const g = new THREE.Group(), m = std(0x9a7a4c, 0.85);
  g.add(box(s * 1.4, s, s, m, [0, s / 2, 0]));
  for (const y of [0.08, 0.92]) g.add(box(s * 1.44, s * 0.1, s * 1.04, std(0x7a5d36), [0, s * y, 0]));
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(s * 1.2, s * 0.55), new THREE.MeshStandardMaterial({ map: labelTex(label, { bg: null, fg: '#1a1a14', font: 'bold 70px Arial Black, Arial', lines: sub ? [label, sub] : null }), transparent: true, roughness: 0.9 }));
  lab.position.set(0, s * 0.5, s / 2 + 0.006); g.add(lab);
  return shadowAll(g);
}
// fire: flickering flame tongues and glow; update(t). Size by scale. Grows with grow(k).
export function fire(n = 7, { spread = 1.2, h = 1.6, seed = 3 } = {}) {
  const g = new THREE.Group(), r = R(seed), F = [];
  const mk = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < n; i++) {
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1, 10, 1, true), mk(0xff5a14)), inner = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.7, 10, 1, true), mk(0xffd060));
    const f = new THREE.Group(); f.add(outer, inner); inner.position.y = -0.12; f.position.set((r() - 0.5) * spread, 0, (r() - 0.5) * spread * 0.6); g.add(f);
    F.push({ f, p: r() * 6, s: 0.6 + r() * 0.8 });
  }
  const glow = new THREE.PointLight(0xff7a2a, 6, 9, 1.6); glow.position.y = h * 0.6; g.add(glow);
  let grow = 1;
  g.update = t => { F.forEach(x => { const k = x.s * h * grow * (0.8 + 0.25 * Math.sin(t * 13 + x.p) + 0.12 * Math.sin(t * 29 + x.p * 2));
    x.f.scale.set(x.s * (0.9 + 0.15 * Math.sin(t * 17 + x.p)) * grow, k, x.s * grow); x.f.position.y = k / 2; x.f.rotation.z = Math.sin(t * 5 + x.p) * 0.12; });
    glow.intensity = 6 * grow * (0.85 + 0.2 * Math.sin(t * 21)); g.visible = grow > 0.01; };
  g.grow = k => { grow = k; };
  return g;
}
// money bundles raining down into a pile at the origin; update(t)
export function moneyRain(n = 60, { area = 1.6, seed = 7, rate = 18, h = 5 } = {}) {
  const g = new THREE.Group(), r = R(seed), M = std(0x6f9a5c, 0.8), band = std(0xe8e0c8, 0.8), B = [];
  const tex = labelTex('$', { bg: '#7fae6a', fg: '#2f4a2a', font: 'bold 150px Georgia', w: 256, h: 128 });
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
  for (let i = 0; i < n; i++) { const b = new THREE.Group(); b.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.2), [M, M, top, M, M, M])); b.add(box(0.07, 0.085, 0.205, band)); g.add(shadowAll(b));
    const land = [(r() - 0.5) * area * (1 - i / n * 0.5), 0.04 + Math.floor(i / 9) * 0.06 + r() * 0.03, (r() - 0.5) * area * 0.6 * (1 - i / n * 0.5)];
    B.push({ b, t0: i / rate, land, spin: [(r() - 0.5) * 8, (r() - 0.5) * 8, (r() - 0.5) * 8], ry: r() * 6 }); }
  g.update = t => B.forEach(x => { const u = t - x.t0; x.b.visible = u > 0; if (u <= 0) return; const fall = Math.max(0, 1 - u / 0.55);
    x.b.position.set(x.land[0], x.land[1] + fall * fall * h, x.land[2]); x.b.rotation.set(x.spin[0] * fall, x.ry + x.spin[1] * fall, x.spin[2] * fall); });
  return g;
}
export function desk({ w = 2.4, d = 1.2, h = 0.85 } = {}) {
  const g = new THREE.Group(), m = std(0x6b4a2e, 0.6);
  g.add(box(w, 0.08, d, m, [0, h, 0])); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.08, h, 0.08, m, [x * (w / 2 - 0.08), h / 2, z * (d / 2 - 0.08)]));
  g.add(box(w - 0.2, 0.4, 0.05, std(0x5a3d26), [0, h - 0.25, -d / 2 + 0.06]));
  return shadowAll(g);
}
// a file on a desk: paper(['PROJECT X-RAY', 'TOP SECRET']) lying flat, top facing +y
export function paper(lines = ['PROJECT X-RAY', 'TOP SECRET'], { w = 0.6, h = 0.8 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: labelTex(lines[0], { bg: '#efe6cf', fg: '#2a2620', font: 'bold 54px Courier New', w: 384, h: 512, lines }), roughness: 0.9 });
  const p = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, h), [std(0xefe6cf), std(0xefe6cf), m, std(0xefe6cf), std(0xefe6cf), std(0xefe6cf)]);
  return shadowAll(p);
}
// a rubber stamp and its red mark: s.press(k) moves the stamp down (k 0..1) and the mark appears when it lands
export function stamp(word = 'CANCELED', { w = 0.5 } = {}) {
  const g = new THREE.Group(), ink = '#c4161c';
  const st = new THREE.Group(); g.add(st);
  st.add(box(w, 0.06, w * 0.45, std(0x2a2a2a), [0, 0.03, 0])); st.add(box(w * 0.9, 0.12, w * 0.4, std(0x7a4a2a, 0.6), [0, 0.12, 0])); st.add(cyl(0.05, 0.06, 0.3, std(0x7a4a2a, 0.6), [0, 0.33, 0], 12)); st.add(sph(0.09, std(0x9a5a3a, 0.5), [0, 0.52, 0]));
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.4), new THREE.MeshBasicMaterial({ map: labelTex(word, { bg: null, fg: ink, font: 'bold 92px Arial Black, Arial', w: 512, h: 200, border: 12 }), transparent: true, opacity: 0.92 }));
  mark.rotation.x = -Math.PI / 2; mark.rotation.z = 0.12; mark.position.y = 0.012; g.add(mark);
  g.press = k => { const down = k < 0.5 ? 1 - Math.sin(k * Math.PI) : 1 - Math.sin(k * Math.PI);
    st.position.y = 0.6 * (k < 0.45 ? 1 - k / 0.45 : (k - 0.55) / 0.45 * (k > 0.55 ? 1 : 0)); mark.visible = k >= 0.45; st.visible = k < 1; };
  shadowAll(st); g.press(0);
  return g;
}
// an indoor room: floor, back and side walls, a window on the left wall with daylight; open toward +z
export function room({ w = 8, d = 7, h = 3.2, wall = 0xd8cdb4, floor = 0x7a5a3c, windowSide = -1 } = {}) {
  const g = new THREE.Group(), wm = std(wall, 0.92), fm = std(floor, 0.7);
  g.add(box(w, 0.1, d, fm, [0, -0.05, 0])); g.add(box(w, h, 0.1, wm, [0, h / 2, -d / 2]));
  for (const s of [-1, 1]) g.add(box(0.1, h, d, wm, [s * w / 2, h / 2, 0]));
  g.add(box(w, 0.25, 0.12, std(0x6b4a2e), [0, 0.12, -d / 2 + 0.06]));
  const win = box(0.06, 1.3, 1.8, new THREE.MeshStandardMaterial({ color: 0xdfeefa, emissive: 0xcfe4f6, emissiveIntensity: 1.2 }), [windowSide * (w / 2 - 0.04), 1.8, -0.5]); g.add(win);
  return shadowAll(g);
}
// round glasses for a character: s.j.head.add(glasses())
export function glasses() {
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x111114 });
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 6, 24), m); r.position.set(s * 0.068, 0.225, 0.185); g.add(r); }
  g.add(box(0.04, 0.006, 0.006, m, [0, 0.235, 0.192]));
  return g;
}
