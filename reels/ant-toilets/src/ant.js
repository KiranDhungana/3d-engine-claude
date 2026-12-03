// Ant world kit (made in code, reusable; the face rig is adapted from reels/mosquito/src/mozzie.js). Everything animated is a function of t.
//   ant({ kind, scale, seed }) - cartoon ant facing +z, standing on y=0, ~0.32 m long at scale 1 (a real worker is ~4 mm: scale 0.013).
//     a.update(t, { walk, ant, bob }) walk = steps per second (0 stands); a.mood('happy'|'sad'|'angry'|'shock'|'proud'|'derp'|'scared'|'smug');
//     a.blink(v); a.look(x, y); a.talk(v); a.dye(color, k) colours the see-through belly; a.jaw = where carried things go.
//     kinds: hero (warm brown, big eyes) worker dead (grey, on its back, X eyes)
//   nest({ seed }) - an ant-farm cutaway of soil: top at y=0, chambers N.C[name] = { x, y, rx, ry, floor }, tunnels N.T, N.path(name)
//   specks({ color, n, seed, w }) - a tidy pile of tiny clean specks: s.grow(k)
//   crumb(seed), seedFood(), riceGrain(), ruler(mm), sign(text), pipette(color), drop(color), textPlane(...)
import * as THREE from 'three';
import { labelTex } from './things.js';

const PI = Math.PI;
const R = seed => { let a = seed * 9301 + 49297; return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646; };
const std = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const basic = color => new THREE.MeshBasicMaterial({ color });
const sph = (r, m, p = [0, 0, 0], s = [1, 1, 1], seg = 20) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg / 2), m); x.position.set(...p); x.scale.set(...s); return x; };
const box = (w, h, d, m, p = [0, 0, 0], r = [0, 0, 0]) => { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.position.set(...p); x.rotation.set(...r); return x; };
const cyl = (r0, r1, h, m, p = [0, 0, 0], seg = 16) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); x.position.set(...p); return x; };
function rod(a, b, r, m, r2 = r) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A); const x = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, d.length(), 8), m);
  x.position.copy(A).add(B).multiplyScalar(0.5); x.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return x; }
export const shadowAll = o => { o.traverse(c => { if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; } }); return o; };

export function textPlane(text, { w = 1, h = 0.3, fg = '#ffffff', bg = null, font = null, lines = null, px = 512, side = THREE.FrontSide } = {}) {
  if (!font) { const ch = px * h / w, fs = Math.floor(Math.min(ch * 0.74, px * 0.9 / (0.74 * Math.max(1, String(text).length)))); font = `900 ${fs}px Arial Black, Arial`; }
  const tex = labelTex(text, { bg, fg, font, w: px, h: Math.round(px * h / w), lines });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: !bg, toneMapped: false, side }));
  m.userData.text = true; m.userData.noShadow = true; return m;
}

// ---------- the ant ----------
const LOOK = { hero: { body: 0x5a2c1a, sheen: 0.32, eyes: 1.12 }, worker: { body: 0x2c201b, sheen: 0.38, eyes: 1 }, dead: { body: 0x6a625c, sheen: 0.8, eyes: 1 } };
export function ant({ kind = 'worker', scale = 1, seed = 1 } = {}) {
  const L = LOOK[kind] || LOOK.worker, g = new THREE.Group(), r = R(seed);
  const m = std(L.body, L.sheen, { metalness: 0.05 }), dark = std(0x1a1210, 0.5), black = basic(0x0b0a0a), white = basic(0xffffff);
  const rig = new THREE.Group(); g.add(rig);
  // mesosoma (thorax), petiole node, gaster (the belly: see-through so the dye shows)
  rig.add(sph(0.036, m, [0, 0.078, 0.02], [0.85, 0.85, 1.55]));
  rig.add(sph(0.016, m, [0, 0.085, -0.045], [1, 1.3, 0.9]));
  const gm = std(L.body, L.sheen, { emissive: 0x000000, emissiveIntensity: 1 });
  const gaster = sph(0.062, gm, [0, 0.088, -0.115], [0.95, 0.85, 1.22]); rig.add(gaster);
  for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.052 - i * 0.008, 0.0032, 6, 24), dark); b.position.set(0, 0.088, -0.095 - i * 0.03); b.scale.set(0.95, 0.88, 1); rig.add(b); }
  // head with big cartoon eyes (the mosquito face at 0.74 size), mandibles, elbowed antennae
  const head = new THREE.Group(); head.position.set(0, 0.1, 0.095); head.rotation.x = 0.15; rig.add(head);
  head.add(sph(0.058, m, [0, 0, 0], [1.05, 0.95, 0.95]));
  const fh = new THREE.Group(); fh.scale.setScalar(0.74); head.add(fh);
  const E = [], es = L.eyes;
  for (const s of [-1, 1]) {
    const eye = sph(0.045 * es, white, [s * 0.042, 0.025, 0.05], [1, 1.12, 0.75]); fh.add(eye);
    const pupil = sph(0.024 * es, black, [s * 0.042, 0.022, 0.083], [1, 1.1, 0.5]); fh.add(pupil);
    const glint = sph(0.007 * es, white, [s * 0.042 + 0.008, 0.032, 0.095]); fh.add(glint);
    const lid = sph(0.047 * es, m, [s * 0.042, 0.025, 0.05], [1.02, 1.14, 0.78]); lid.scale.y = 0.01; lid.position.y = 0.075; fh.add(lid);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, 0.04, 4, 6), black); brow.rotation.z = PI / 2; brow.position.set(s * 0.042, 0.085, 0.07); fh.add(brow);
    const x1 = box(0.05, 0.008, 0.004, black, [s * 0.042, 0.025, 0.092], [0, 0, 0.785]), x2 = box(0.05, 0.008, 0.004, black, [s * 0.042, 0.025, 0.092], [0, 0, -0.785]); x1.visible = x2.visible = false; fh.add(x1, x2);
    E.push({ eye, pupil, glint, lid, brow, s, x1, x2 });
  }
  const mouth = sph(0.018, basic(0x3a0c10), [0, -0.038, 0.072], [1.3, 0.25, 0.5]); fh.add(mouth);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.03, 0.06); head.add(jaw);
  const mand = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 0.022, 0, 0); jaw.add(p);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.04, 6), dark); c.rotation.set(PI / 2, 0, 0); c.position.set(-s * 0.006, 0, 0.018); p.add(c); p.rotation.y = s * 0.35; return p; });
  const antennae = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.022, 0.035, 0.035); head.add(a);
    a.add(rod([0, 0, 0], [s * 0.03, 0.075, 0.0], 0.0032, dark)); const el = new THREE.Group(); el.position.set(s * 0.03, 0.075, 0); a.add(el);
    el.add(rod([0, 0, 0], [s * 0.02, 0.02, 0.075], 0.0026, dark, 0.0034)); el.add(sph(0.006, dark, [s * 0.02, 0.02, 0.077])); return { a, el, s }; });
  // six legs: femur up and out, tibia down to the ground; front ones reach forward, back ones back
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const hip = new THREE.Group(); hip.position.set(s * 0.02, 0.07, 0.045 - i * 0.028); rig.add(hip);
    const up = new THREE.Group(); hip.add(up); up.add(rod([0, 0, 0], [s * 0.075, 0.045, 0], 0.0055, m));
    const knee = new THREE.Group(); knee.position.set(s * 0.075, 0.045, 0); up.add(knee);
    knee.add(sph(0.007, m)); knee.add(rod([0, 0, 0], [s * 0.05, -0.11, 0], 0.0045, m, 0.003)); knee.add(rod([s * 0.05, -0.11, 0], [s * 0.07, -0.118, 0], 0.0026, dark));
    legs.push({ hip, up, knee, s, i, base: s * [-0.65, 0, 0.6][i], grp: (i + (s > 0 ? 1 : 0)) % 2 });
  }
  // the face anchor the frame check uses as a head (invisible sphere)
  const faceO = new THREE.Object3D(); faceO.position.set(0, 0.01, 0.02); head.add(faceO); faceO.userData.face = true;
  { const fb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); fb.userData.noShadow = true; faceO.add(fb); }
  g.scale.setScalar(scale); shadowAll(g); g.userData.tag = 'person';

  let mood = 'happy', blink = 0, lx = 0, ly = 0, dead = kind === 'dead';
  const lay = () => {
    for (const e of E) {
      const ang = { sad: -0.45, angry: 0.5, shock: 0, happy: -0.12, proud: -0.25, scared: -0.5, derp: 0.2, smug: 0.3 }[mood] || 0;
      e.brow.rotation.z = PI / 2 + e.s * (mood === 'smug' ? (e.s > 0 ? -0.35 : 0.25) : ang); e.brow.position.y = ({ shock: 0.1, scared: 0.098, sad: 0.088 }[mood] || 0.085) + (mood === 'smug' && e.s > 0 ? 0.012 : 0);
      const ps = mood === 'shock' || mood === 'scared' ? 0.55 : mood === 'angry' ? 0.8 : 1;
      const dx = mood === 'derp' ? -e.s * 0.014 : lx * 0.012, dy = ly * 0.01 + (mood === 'sad' ? -0.006 : 0);
      e.pupil.scale.set(ps, ps * 1.1, 0.5); e.pupil.position.set(e.s * 0.042 + dx, 0.022 + dy, 0.083);
      e.glint.position.set(e.s * 0.042 + dx + 0.008 * ps, 0.032 + dy, 0.095);
      const cl = Math.max(blink, { angry: 0.32, proud: 0.35, sad: 0.25, derp: 0.3, smug: 0.4 }[mood] || 0);
      e.lid.scale.y = 1.14 * Math.max(0.01, cl); e.lid.position.y = 0.025 + 0.05 * (1 - cl);
      e.pupil.visible = e.glint.visible = cl < 0.85 && !dead; e.x1.visible = e.x2.visible = dead; e.brow.visible = !dead;
    }
  };
  g.mood = n => { mood = n; mouth.scale.set(n === 'shock' || n === 'scared' ? 0.8 : n === 'happy' || n === 'proud' || n === 'derp' ? 1.5 : n === 'smug' ? 1.2 : 1.0, n === 'shock' ? 1.0 : n === 'happy' || n === 'derp' ? 0.45 : 0.22, 0.5); lay(); return g; };
  g.blink = v => { blink = v; lay(); return g; };
  g.look = (x, y) => { lx = x; ly = y; lay(); return g; };
  g.talk = v => { mouth.scale.y = 0.25 + v * 0.9; mouth.scale.x = 1.2 - v * 0.2; return g; };
  const base = new THREE.Color(L.body), tmp = new THREE.Color();
  g.dye = (color, k = 1) => { tmp.set(color); gm.color.copy(base).lerp(tmp, Math.min(1, k * 0.85)); gm.emissive.copy(tmp).multiplyScalar(0.55 * k); return g; };
  g.head = head; g.rig = rig; g.jaw = jaw; g.face = faceO; g.gaster = gaster;
  g.update = (t, { walk = 0, ant: an = 1, bob = 1, jawOpen = 0 } = {}) => {
    const ph = t * walk * PI * 2 + seed;
    for (const l of legs) {
      if (dead) { l.hip.rotation.y = l.base * 0.4; l.up.rotation.z = l.s * 1.0; l.knee.rotation.z = -l.s * 1.4; continue; }
      const q = ph + (l.grp ? PI : 0), mv = walk > 0 ? 1 : 0;
      l.hip.rotation.y = l.base - l.s * 0.32 * Math.sin(q) * mv; l.up.rotation.z = l.s * Math.max(0, Math.cos(q)) * 0.35 * mv; l.knee.rotation.z = 0;
    }
    rig.position.y = walk > 0 ? Math.abs(Math.sin(ph)) * 0.004 : Math.sin(t * 2.1 + seed) * 0.0015 * bob;
    rig.rotation.z = walk > 0 ? Math.sin(ph) * 0.03 : 0;
    for (const A of antennae) { A.a.rotation.set(-0.25 + Math.sin(t * 3.1 * an + seed + A.s) * 0.22 * an, 0, Math.sin(t * 2.3 + A.s * 2 + seed) * 0.18 * an); A.el.rotation.x = 0.35 + Math.sin(t * 4.7 + A.s + seed) * 0.25 * an; }
    mand.forEach((p, i) => { p.rotation.y = (i ? 1 : -1) * (0.35 + jawOpen * 0.4 + (walk ? 0 : Math.max(0, Math.sin(t * 5 + seed)) * 0.08)); });
    const bp = (t + seed * 1.3) % 3.4; if (blink === 0 || blink === 1) { const b = bp < 0.12 ? Math.sin(bp / 0.12 * PI) : 0; const keep = blink; blink = b; lay(); blink = keep === 1 ? 1 : 0; }
  };
  if (dead) { g.mood('sad'); rig.rotation.z = PI; rig.position.y = 0.17; } else g.mood('happy');
  g.update(0);
  if (dead) { const u = g.update; g.update = (t, o = {}) => { u(t, o); rig.rotation.z = PI; rig.position.y = 0.17; }; g.update(0); }
  return g;
}

// ---------- the nest: an ant-farm cutaway of soil ----------
const CH = { // chambers (metres; nest top at y=0)
  pantry: { x: -1.55, y: -0.95, rx: 0.72, ry: 0.3 },
  nursery: { x: 1.55, y: -1.05, rx: 0.66, ry: 0.3 },
  hall: { x: 0.15, y: -1.95, rx: 0.95, ry: 0.36 },
  toiletA: { x: -2.35, y: -2.25, rx: 0.55, ry: 0.28 },
  toiletB: { x: 2.4, y: -2.65, rx: 0.52, ry: 0.27 },
  dump: { x: -0.95, y: -3.05, rx: 0.7, ry: 0.3 },
};
const TU = [[[0.45, 0.2], [0.35, -0.55], [-1.55, -0.95]], [[0.35, -0.55], [1.55, -1.05]], [[0.35, -0.55], [0.15, -1.95]], [[-1.55, -0.95], [-2.0, -1.6], [-2.35, -2.25]], [[0.15, -1.95], [1.3, -2.3], [2.4, -2.65]], [[0.15, -1.95], [-0.95, -3.05]]];
export function nest({ seed = 1, w = 6.4, d = 3.7, soil = '#7a5434' } = {}) {
  const g = new THREE.Group(), r = R(seed), px = 300, cw = Math.round(w * px), chh = Math.round((d + 0.15) * px);
  const X = x => (x + w / 2) * px, Y = y => (0.15 - y) * px, TW = 0.24;
  const paint = (front) => {
    const c = document.createElement('canvas'); c.width = cw; c.height = chh; const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, chh); gr.addColorStop(0, front ? '#8a6040' : '#3e2a1c'); gr.addColorStop(1, front ? '#5e3e26' : '#24180f'); x.fillStyle = gr; x.fillRect(0, 0, cw, chh);
    const rr = R(seed + (front ? 0 : 7));
    for (let i = 0; i < 9000; i++) { const l = 20 + rr() * 50; x.fillStyle = `hsla(${22 + rr() * 14},${30 + rr() * 25}%,${front ? l * 0.7 : l * 0.38}%,${0.25 + rr() * 0.4})`; x.fillRect(rr() * cw, rr() * chh, 2 + rr() * 5, 2 + rr() * 5); }
    if (front) {
      for (let i = 0; i < 70; i++) { const px_ = rr() * cw, py = 60 + rr() * chh, s = 6 + rr() * 22; x.fillStyle = `hsl(30,${8 + rr() * 10}%,${45 + rr() * 25}%)`; x.beginPath(); x.ellipse(px_, py, s, s * 0.7, rr() * 3, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,0.25)'; x.beginPath(); x.ellipse(px_ + 3, py + 4, s, s * 0.6, 0, 0, 7); x.globalCompositeOperation = 'destination-over'; x.fill(); x.globalCompositeOperation = 'source-over'; }
      x.strokeStyle = '#c9a77a'; x.lineCap = 'round';
      for (let i = 0; i < 9; i++) { let a = rr() * cw, b = 40; x.lineWidth = 6 - i * 0.4; x.beginPath(); x.moveTo(a, b); for (let k = 0; k < 8; k++) { a += (rr() - 0.5) * 90; b += 40 + rr() * 60; x.lineTo(a, b); } x.stroke(); }
      // grass band on top
      x.fillStyle = '#4f8a32'; x.fillRect(0, 0, cw, 0.17 * px);
      // a darker rim around every hole (the cut edge), then punch the holes
      const holes = (grow) => { x.beginPath(); for (const k in CH) { const C = CH[k]; x.moveTo(X(C.x + C.rx + grow), Y(C.y)); x.ellipse(X(C.x), Y(C.y), (C.rx + grow) * px, (C.ry + grow) * px, 0, 0, 7); } x.fill();
        x.lineWidth = (TW + grow * 2) * px; x.lineJoin = 'round'; for (const p of TU) { x.beginPath(); x.moveTo(X(p[0][0]), Y(p[0][1])); for (const q of p.slice(1)) x.lineTo(X(q[0]), Y(q[1])); x.stroke(); } };
      x.fillStyle = x.strokeStyle = 'rgba(40,24,12,0.85)'; holes(0.05);
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = x.strokeStyle = '#000'; holes(0); x.globalCompositeOperation = 'source-over';
    } else {
      // back wall: the inside of the holes is lit a little warmer
      x.strokeStyle = 'rgba(150,100,62,0.55)'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = (TW + 0.04) * px; for (const p of TU) { x.beginPath(); x.moveTo(X(p[0][0]), Y(p[0][1])); for (const q of p.slice(1)) x.lineTo(X(q[0]), Y(q[1])); x.stroke(); }
      x.fillStyle = 'rgba(150,100,60,0.35)'; for (const k in CH) { const C = CH[k]; const rg = x.createRadialGradient(X(C.x), Y(C.y) - C.ry * px * 0.3, 10, X(C.x), Y(C.y), C.rx * px); rg.addColorStop(0, 'rgba(190,130,80,0.55)'); rg.addColorStop(1, 'rgba(90,60,35,0)'); x.fillStyle = rg; x.beginPath(); x.ellipse(X(C.x), Y(C.y), C.rx * px * 1.1, C.ry * px * 1.2, 0, 0, 7); x.fill(); }
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const H = d + 0.15;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, H), new THREE.MeshStandardMaterial({ map: paint(true), transparent: true, alphaTest: 0.5, roughness: 0.95 }));
  front.position.set(0, 0.15 - H / 2, 0.28); front.receiveShadow = true; g.add(front);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, H), new THREE.MeshStandardMaterial({ map: paint(false), roughness: 1 })); back.position.set(0, 0.15 - H / 2, -0.28); back.receiveShadow = true; g.add(back);
  // the soil in between, seen through each hole: floors under chambers and tunnels, curved ceilings
  const fm = std(0x5a3c24, 1), cm = std(0x3e2a1a, 1, { side: THREE.DoubleSide });
  const C = {};
  for (const k in CH) { const c = CH[k]; const fy = c.y - c.ry * 0.72;
    const fl = box(c.rx * 1.85, 0.05, 0.52, fm, [c.x, fy - 0.025, 0]); fl.receiveShadow = true; g.add(fl);
    C[k] = { ...c, floor: fy }; }
  // tunnel floors, trimmed where they enter a chamber (so no slab crosses a room)
  const inCh = q => { for (const k in CH) { const c = CH[k]; if (Math.abs(q[0] - c.x) < 1e-6 && Math.abs(q[1] - c.y) < 1e-6) return c; } return null; };
  for (const p of TU) for (let i = 0; i < p.length - 1; i++) { let a = p[i], b = p[i + 1]; const L0 = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L0, uy = (b[1] - a[1]) / L0;
    const cut = c => c ? 1 / Math.hypot(ux / c.rx, uy / c.ry) - 0.06 : 0; const ca = cut(inCh(a)), cb = cut(inCh(b));
    a = [a[0] + ux * ca, a[1] + uy * ca]; b = [b[0] - ux * cb, b[1] - uy * cb]; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 0.05) continue;
    let nx = -dy / L, ny = dx / L; if (ny < 0) { nx = -nx; ny = -ny; } const fl = box(L + 0.1, 0.04, 0.52, fm, [(a[0] + b[0]) / 2 - nx * TW * 0.5, (a[1] + b[1]) / 2 - ny * TW * 0.5, 0], [0, 0, Math.atan2(dy, dx)]); fl.receiveShadow = true; g.add(fl); }
  // grass on top: tufts along the top edge, deeper back
  const gm1 = std(0x4a8a2e, 0.9), gm2 = std(0x6aa63a, 0.9), top = box(w, 0.06, 2.4, std(0x4e7a2c, 1), [0, 0.12, -0.9]); top.receiveShadow = true; g.add(top);
  for (let i = 0; i < 260; i++) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.018 + r() * 0.012, 0.18 + r() * 0.25, 4), r() > 0.5 ? gm1 : gm2); b.position.set((r() - 0.5) * w, 0.2, 0.25 - r() * 2.2); b.rotation.set((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5); g.add(b); }
  shadowAll(g); front.castShadow = false;
  g.C = C; g.T = TU;
  // a path through the tunnels from the entrance to a chamber floor: p(u) -> [x, y, z]
  const ROUTES = { pantry: [0, 1, 'pantry'], nursery: [0, 1, 'nursery'], hall: [0, 1, 'hall'], toiletA: [0, 1, [-1.55, -0.95], [-2.0, -1.6], 'toiletA'], toiletB: [0, 1, 'hall', [1.3, -2.3], 'toiletB'], dump: [0, 1, 'hall', 'dump'] };
  g.path = (to, z = 0, { from = 0 } = {}) => {
    const P = (Array.isArray(to) ? to : ROUTES[to]).map(q => q === 0 ? [0.45, 0.2 - TW * 0.4] : q === 1 ? [0.35, -0.55 - TW * 0.4] : typeof q === 'string' ? [C[q].x, C[q].floor] : [q[0], q[1] - TW * 0.4]).slice(from);
    const segs = []; let tot = 0; for (let i = 0; i < P.length - 1; i++) { const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); segs.push([P[i], P[i + 1], tot, l]); tot += l; }
    const f = u => { const s = Math.max(0, Math.min(1, u)) * tot; const S = segs.find(q => s <= q[2] + q[3]) || segs[segs.length - 1]; const k = (s - S[2]) / S[3];
      return [S[0][0] + (S[1][0] - S[0][0]) * k, S[0][1] + (S[1][1] - S[0][1]) * k, z]; };
    f.len = tot; return f;
  };
  return g;
}

// a tidy pile of tiny round specks (cartoon-clean): grow(k) shows the first k of them
export function specks({ color = 0xe0302a, n = 40, seed = 1, w = 0.3, h = 0.1 } = {}) {
  const g = new THREE.Group(), r = R(seed), mat = std(color, 0.35, { emissive: color, emissiveIntensity: 0.25 }), list = [];
  for (let i = 0; i < n; i++) { const k = i / n, rad = w * 0.5 * (1 - k * 0.6) * Math.sqrt(r()), a = r() * PI * 2;
    const s = sph(0.011 + r() * 0.006, mat, [Math.cos(a) * rad, 0.01 + k * h, Math.sin(a) * rad * 0.6], [1, 0.85, 1], 10); g.add(s); list.push(s); }
  shadowAll(g);
  g.grow = k => { const m = k * n; list.forEach((s, i) => { const v = Math.max(0, Math.min(1, m - i)); s.visible = v > 0; s.scale.setScalar(Math.max(0.001, v < 1 ? v * 1.2 : 1)); s.scale.y *= 0.85; }); return g; };
  g.mat = mat; return g;
}
export function crumb(seed = 1, s = 1) { const r = R(seed); const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.035 * s, 0), std(0xe8c27a, 0.85)); m.scale.set(1 + r() * 0.5, 0.7 + r() * 0.3, 1 + r() * 0.4); m.rotation.set(r() * 3, r() * 3, r() * 3); m.castShadow = true; return m; }
export function seedFood() { const g = new THREE.Group(); g.add(sph(0.06, std(0xb8863a, 0.6), [0, 0.04, 0], [1, 0.62, 1.5])); g.add(sph(0.02, std(0xf0d8a0, 0.6), [0, 0.07, 0.05], [1, 0.4, 1.3])); shadowAll(g); return g; }
export function riceGrain(len = 0.42) { const g = new THREE.Group(); const m = new THREE.MeshPhysicalMaterial({ color: 0xf6f2e6, roughness: 0.35, transmission: 0.25, thickness: 0.05, sheen: 0.4 }); g.add(sph(len / 2, m, [0, len * 0.19, 0], [0.42, 0.38, 1], 32)); shadowAll(g); return g; }
export function ruler(mm = 8, unit = 0.0753) {
  const g = new THREE.Group(); g.add(box(mm * unit + 0.06, 0.012, 0.09, std(0xf2d24a, 0.5), [mm * unit / 2, 0.006, 0]));
  for (let i = 0; i <= mm; i++) { const t = box(0.006, 0.003, i % 5 === 0 ? 0.05 : 0.03, basic(0x111111), [i * unit, 0.0135, -0.045 + (i % 5 === 0 ? 0.025 : 0.015)]); g.add(t);
    if (i % 2 === 0) { const n = textPlane(String(i), { w: 0.05, h: 0.035, fg: '#111111', px: 128 }); n.rotation.x = -PI / 2; n.position.set(i * unit, 0.0135, 0.02); g.add(n); } }
  shadowAll(g); return g;
}
// a little wooden sign on a post (WC, BATHROOM ...)
export function sign(text, { w = 0.34, h = 0.16, bg = '#f4efe2', fg = '#1f6fd0', post = 0.22 } = {}) {
  const g = new THREE.Group(); g.add(cyl(0.008, 0.008, post, std(0x7a5232, 0.8), [0, post / 2, 0], 8));
  g.add(box(w + 0.02, h + 0.02, 0.012, std(0x7a5232, 0.8), [0, post + h / 2, -0.004]));
  const p = textPlane(text, { w, h, fg, bg, px: 512 }); p.position.set(0, post + h / 2, 0.004); g.add(p); shadowAll(g); return g;
}
// a lab pipette at ant scale: a long clear tip with coloured liquid; drop() is a falling droplet
export function pipette(color = 0xe0302a, len = 2.4) {
  const g = new THREE.Group(), gl = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.85, thickness: 0.05, transparent: true, opacity: 0.6 });
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.025, len, 24, 1, true), gl); tip.position.y = len / 2; g.add(tip);
  const liq = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.02, len * 0.55, 20), std(color, 0.2, { emissive: color, emissiveIntensity: 0.35 })); liq.position.y = len * 0.28; g.add(liq);
  g.liquid = liq; return g;
}
export function drop(color = 0xe0302a, r = 0.06) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), new THREE.MeshPhysicalMaterial({ color, roughness: 0.05, transmission: 0.35, thickness: 0.2, emissive: color, emissiveIntensity: 0.25 })); m.castShadow = true; return m; }
// a flat puddle of dyed sugar water
export function puddle(color = 0xe0302a, r = 0.22) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 12, 0, PI * 2, 0, PI / 2), new THREE.MeshPhysicalMaterial({ color, roughness: 0.05, transmission: 0.3, thickness: 0.1, emissive: color, emissiveIntensity: 0.2 })); m.scale.y = 0.22; m.receiveShadow = true; return m; }
