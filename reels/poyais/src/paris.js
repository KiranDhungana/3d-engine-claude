// Props for reels/eiffel (Paris, 1925): eiffelTower({ H }), parisStreet(scene, W, opts), suite(scene, W, opts), deed(), letter(),
// briefcase({ open }) with francs, francStack(), table(), chair(), chandelier(), bigText (from yama.js).
// Everything animated has update(t) that depends only on t.
import * as THREE from 'three';
import { std, bx, cy, canvas, R, bigText } from './yama.js';
import { glowSprite } from './props.js';
export { bigText };
const PI = Math.PI;
const ghost = o => { o.traverse(c => { c.raycast = () => {}; }); return o; };

// ---------- the Eiffel Tower (puddled iron, 1925 ochre-brown): four lattice legs, arches, three platforms, a spire ----------
const latticeTex = (() => { let t = null; return () => t || (t = canvas(256, 256, (x, w, h) => {
  x.clearRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineCap = 'square';
  x.lineWidth = 22; x.strokeRect(11, 11, w - 22, h - 22);
  x.lineWidth = 10; x.beginPath(); x.moveTo(0, 0); x.lineTo(w, h); x.moveTo(w, 0); x.lineTo(0, h); x.stroke();
  x.lineWidth = 7; x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
}, t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; })); })();
function skin(color) {
  const tex = latticeTex(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.35, alphaMap: tex, alphaTest: 0.45, side: THREE.DoubleSide });
}
// a four-sided open box from a bottom square (centre cb, half-width hb) to a top square (ct, ht), lattice faces
function frustum(cb, hb, ct, ht, y0, y1, mat) {
  const pos = [], uv = [], idx = []; const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const rep = Math.max(1, Math.round((y1 - y0) / (hb + ht)));
  for (let f = 0; f < 4; f++) {
    const a = C[f], b = C[(f + 1) % 4], i = pos.length / 3;
    pos.push(cb[0] + a[0] * hb, y0, cb[1] + a[1] * hb, cb[0] + b[0] * hb, y0, cb[1] + b[1] * hb, ct[0] + b[0] * ht, y1, ct[1] + b[1] * ht, ct[0] + a[0] * ht, y1, ct[1] + a[1] * ht);
    uv.push(0, 0, 1, 0, 1, rep, 0, rep); idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
}
const beam = (a, b, r, m) => { const d = new THREE.Vector3().subVectors(b, a), L = d.length(); const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 5), m);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); o.castShadow = true; return o; };
export function eiffelTower({ H = 60, color = 0x7a5f44, lights = false } = {}) {
  const g = new THREE.Group(), M = skin(color), S = std(color, 0.7, { metalness: 0.35 }), P = std(0x5e4a36, 0.7, { metalness: 0.3 });
  // half-width of the whole tower at height u (0..1), the real proportions
  const prof = [[0, 0.195], [0.06, 0.16], [0.18, 0.108], [0.36, 0.063], [0.5, 0.048], [0.7, 0.034], [0.85, 0.022], [0.92, 0.014]];
  const hw = u => { for (let i = 1; i < prof.length; i++) if (u <= prof[i][0]) { const [a, b] = [prof[i - 1], prof[i]], k = (u - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * k; } return prof.at(-1)[1]; };
  const legW = u => 0.07 - u * 0.09;   // half-width of one leg (in H) from the base to the second platform
  const L = 8;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let i = 0; i < L; i++) {
    const u0 = 0.36 * i / L, u1 = 0.36 * (i + 1) / L, w0 = legW(u0), w1 = legW(u1);
    const c0 = [(hw(u0) - w0) * sx * H, (hw(u0) - w0) * sz * H], c1 = [(hw(u1) - w1) * sx * H, (hw(u1) - w1) * sz * H];
    g.add(frustum(c0, w0 * H, c1, w1 * H, u0 * H, u1 * H, M));
    for (const [ax, az] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(beam(new THREE.Vector3(c0[0] + ax * w0 * H, u0 * H, c0[1] + az * w0 * H), new THREE.Vector3(c1[0] + ax * w1 * H, u1 * H, c1[1] + az * w1 * H), H * 0.0022, S));
  }
  const T = 14;
  for (let i = 0; i < T; i++) { const u0 = 0.36 + (0.92 - 0.36) * i / T, u1 = 0.36 + (0.92 - 0.36) * (i + 1) / T;
    g.add(frustum([0, 0], hw(u0) * H, [0, 0], hw(u1) * H, u0 * H, u1 * H, M));
    for (const [ax, az] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(beam(new THREE.Vector3(ax * hw(u0) * H, u0 * H, az * hw(u0) * H), new THREE.Vector3(ax * hw(u1) * H, u1 * H, az * hw(u1) * H), H * 0.0018, S)); }
  // the arches between the legs under the first platform
  for (let f = 0; f < 4; f++) { const a = new THREE.Mesh(new THREE.TorusGeometry(H * 0.085, H * 0.004, 5, 24, PI), S); a.position.y = H * 0.09;
    const r = f * PI / 2; a.rotation.y = r; const d = H * (hw(0.1) - 0.02); a.position.x = Math.sin(r) * d; a.position.z = Math.cos(r) * d; a.scale.set(1, 0.95, 1); g.add(a); }
  // platforms (decks with a railing band) and the top
  const deck = (u, hwid, th) => { g.add(bx(hwid * 2 * H * 1.06, th * H, hwid * 2 * H * 1.06, P, [0, u * H, 0], [0, 0, 0], 0));
    g.add(bx(hwid * 2 * H * 1.1, th * H * 0.6, hwid * 2 * H * 1.1, M, [0, u * H + th * H * 0.8, 0], [0, 0, 0], 0)); };
  deck(0.18, 0.112, 0.018); deck(0.36, 0.066, 0.012); deck(0.85, 0.024, 0.008);
  g.add(bx(H * 0.03, H * 0.03, H * 0.03, P, [0, H * 0.935, 0], [0, 0, 0], 0));
  g.add(cy(H * 0.0012, H * 0.004, H * 0.08, S, [0, H * 0.99, 0], [0, 0, 0], 6));
  if (lights) for (const u of [0.18, 0.36, 0.85]) { const s = glowSprite(0xffd890, H * 0.05); s.position.y = u * H + H * 0.02; g.add(s); }
  g.userData.H = H; g.userData.deck = [0.18, 0.36, 0.85].map(u => u * H);
  return g;
}

// ---------- big flat things with words ----------
const plate = (w, h, tex, rough = 0.9) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.004, h), [std(0xefe6cf), std(0xefe6cf), new THREE.MeshStandardMaterial({ map: tex, roughness: rough }), std(0xefe6cf), std(0xefe6cf), std(0xefe6cf)]); m.castShadow = m.receiveShadow = true; return m; };
// the forged deed: "BILL OF SALE / TOUR EIFFEL / 7,000 TONNES" with a red seal; lies flat (top +y), w x h metres
export function deed({ w = 0.21, h = 0.29, title = 'BILL OF SALE' } = {}) {
  const tex = canvas(512, 704, (x, W, H) => {
    x.fillStyle = '#f1e7cc'; x.fillRect(0, 0, W, H); x.strokeStyle = '#7a5a2a'; x.lineWidth = 10; x.strokeRect(18, 18, W - 36, H - 36); x.lineWidth = 3; x.strokeRect(34, 34, W - 68, H - 68);
    x.fillStyle = '#2a2016'; x.textAlign = 'center'; x.font = 'bold 30px Georgia'; x.fillText('RÉPUBLIQUE FRANÇAISE', W / 2, 96);
    x.font = 'bold 58px Georgia'; x.fillText(title, W / 2, 190); x.font = 'bold 66px Georgia'; x.fillStyle = '#5a1810'; x.fillText('TOUR EIFFEL', W / 2, 290);
    x.fillStyle = '#3a3026'; x.font = '26px Georgia'; for (let i = 0; i < 6; i++) x.fillRect(70, 340 + i * 34, W - 140 - (i % 3) * 40, 5);
    x.font = 'bold 34px Georgia'; x.fillText('7,000 TONNES', W / 2, 590); x.fillStyle = '#b3241c'; x.beginPath(); x.arc(W - 110, H - 100, 52, 0, 7); x.fill();
    x.fillStyle = '#f1e7cc'; x.font = 'bold 22px Georgia'; x.fillText('SCEAU', W - 110, H - 92);
    x.strokeStyle = '#1a2a5a'; x.lineWidth = 4; x.beginPath(); x.moveTo(70, H - 90); x.bezierCurveTo(120, H - 140, 160, H - 60, 230, H - 110); x.stroke(); });
  const p = plate(w, h, tex); p.userData.text = true; return p;
}
// the fake ministry letter (government letterhead)
export function letter({ w = 0.21, h = 0.29 } = {}) {
  const tex = canvas(512, 704, (x, W, H) => {
    x.fillStyle = '#f6f1e2'; x.fillRect(0, 0, W, H);
    x.fillStyle = '#1d2f6b'; x.fillRect(0, 0, W / 3, 16); x.fillStyle = '#ffffff'; x.fillRect(W / 3, 0, W / 3, 16); x.fillStyle = '#c3262a'; x.fillRect(W * 2 / 3, 0, W / 3, 16);
    x.fillStyle = '#1d2f6b'; x.textAlign = 'center'; x.font = 'bold 28px Georgia'; x.fillText('MINISTÈRE DES POSTES', W / 2, 78); x.fillText('ET TÉLÉGRAPHES', W / 2, 112);
    x.font = 'italic 24px Georgia'; x.fillText('Directeur Général Adjoint', W / 2, 150); x.fillRect(60, 170, W - 120, 3);
    x.fillStyle = '#3a3a3a'; for (let i = 0; i < 9; i++) x.fillRect(60, 220 + i * 34, W - 120 - (i % 4) * 50, 5);
    x.fillStyle = '#b3241c'; x.font = 'bold 44px Georgia'; x.save(); x.translate(W / 2, 600); x.rotate(-0.12); x.strokeStyle = '#b3241c'; x.lineWidth = 5; x.strokeRect(-170, -40, 340, 66); x.fillText('CONFIDENTIEL', 0, 10); x.restore(); });
  const p = plate(w, h, tex); p.userData.text = true; return p;
}
// a stack of 1920s franc notes (top +y)
export function francStack({ n = 10, w = 0.17, d = 0.09 } = {}) {
  const tex = canvas(256, 136, (x, W, H) => { x.fillStyle = '#d9c7a0'; x.fillRect(0, 0, W, H); x.fillStyle = '#7a5aa0'; x.fillRect(8, 8, W - 16, H - 16); x.fillStyle = '#e6d6b4'; x.fillRect(16, 16, W - 32, H - 32);
    x.fillStyle = '#5a3a80'; x.textAlign = 'center'; x.font = 'bold 40px Georgia'; x.fillText('1000', W / 2, 62); x.font = 'bold 22px Georgia'; x.fillText('FRANCS', W / 2, 100);
    x.beginPath(); x.arc(40, H / 2, 20, 0, 7); x.fill(); x.beginPath(); x.arc(W - 40, H / 2, 20, 0, 7); x.fill(); });
  const g = new THREE.Group(), side = std(0xd8caa8), top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, n * 0.0016, d), [side, side, top, side, side, side]); m.position.y = n * 0.0008; m.castShadow = m.receiveShadow = true; g.add(m);
  g.add(bx(0.025, n * 0.0016 + 0.002, d + 0.002, std(0xc9b27a), [0, n * 0.0008, 0], [0, 0, 0], 0)); return g;
}
// a leather briefcase full of francs; c.open(k) swings the lid (0 shut, 1 open)
export function briefcase({ w = 0.46, d = 0.32, h = 0.12 } = {}) {
  const g = new THREE.Group(), L = std(0x4a2a18, 0.55), B = std(0xc8a058, 0.3, { metalness: 0.8 });
  g.add(bx(w, h * 0.6, d, L, [0, h * 0.3, 0], [0, 0, 0], 0.01));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const s = francStack({ n: 14, w: w * 0.3, d: d * 0.42 }); s.position.set((i - 1) * w * 0.31, h * 0.6 - 0.002, (j - 0.5) * d * 0.46); s.rotation.y = (i * 3 + j) * 0.03 - 0.06; g.add(s); }
  const lid = new THREE.Group(); lid.position.set(0, h * 0.6, -d / 2); g.add(lid);
  lid.add(bx(w, h * 0.4, d, L, [0, h * 0.2, d / 2], [0, 0, 0], 0.01)); lid.add(bx(0.16, 0.03, 0.03, L, [0, h * 0.25, d + 0.015], [0, 0, 0], 0.008));
  for (const x of [-1, 1]) lid.add(bx(0.03, 0.03, 0.012, B, [x * w * 0.3, 0, d + 0.006], [0, 0, 0], 0));
  g.open = k => { lid.rotation.x = -k * 1.9; }; g.open(0); return g;
}

// ---------- furniture ----------
export function table({ w = 2.2, d = 1.1, h = 0.76, cloth = 0x2f5a3c } = {}) {
  const g = new THREE.Group(), wd = std(0x4a2c1a, 0.45);
  g.add(bx(w, 0.05, d, wd, [0, h, 0])); g.add(bx(w - 0.04, 0.004, d - 0.04, std(cloth, 0.95), [0, h + 0.027, 0], [0, 0, 0], 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(cy(0.03, 0.022, h, wd, [x * (w / 2 - 0.12), h / 2, z * (d / 2 - 0.12)], [0, 0, 0], 10));
  return g;
}
export function chair({ color = 0x7a1e22 } = {}) {
  const g = new THREE.Group(), wd = std(0x3e2414, 0.45), up = std(color, 0.8);
  g.add(bx(0.46, 0.08, 0.44, up, [0, 0.46, 0])); g.add(bx(0.44, 0.52, 0.06, up, [0, 0.78, -0.21]));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(cy(0.02, 0.016, 0.44, wd, [x * 0.19, 0.22, z * 0.18], [0, 0, 0], 8));
  return g;
}
export function chandelier({ r = 0.5 } = {}) {
  const g = new THREE.Group(), gold = std(0xc9a24a, 0.3, { metalness: 0.9 });
  g.add(cy(0.012, 0.012, 0.8, gold, [0, 0.4, 0], [0, 0, 0], 6)); g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 6, 24), gold).rotateX(PI / 2));
  for (let i = 0; i < 8; i++) { const a = i / 8 * PI * 2; const s = glowSprite(0xffd7a0, 0.22); s.position.set(Math.cos(a) * r, 0.06, Math.sin(a) * r); g.add(s); g.add(cy(0.015, 0.015, 0.07, std(0xfff2d8, 0.4), [Math.cos(a) * r, 0.03, Math.sin(a) * r], [0, 0, 0], 6)); }
  const c = glowSprite(0xffe2b8, 0.6); c.position.y = 0.05; g.add(c); return ghost(g);
}

// ---------- 1920s Paris street: cream stone (Haussmann) blocks with balconies and mansard roofs, a café, lamps, the tower at the end ----------
// street runs along x; buildings on z = -back (behind) and optional front row; returns { tower }
function haussmann(W, { w = 12, floors = 5, seed = 1, cafe = false } = {}) {
  const g = new THREE.Group(), r = R(seed), fh = 3.1, H = floors * fh;
  const stone = W.surface('plastered_wall_02', { w, h: H, size: 3, tint: [0xe8dcc0, 0xdcccac, 0xece2cc][seed % 3] });
  g.add(bx(w, H, 1, stone, [0, H / 2, -0.5], [0, 0, 0], 0));
  const roof = std(0x5a6068, 0.6, { metalness: 0.2 }), glass = std(0x1d2430, 0.15, { metalness: 0.5 }), iron = std(0x1c1c1e, 0.5), shut = std(0x6a7a6a, 0.8), frame = std(0xf1ead8, 0.7);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 2.4, 1.6), roof); m.position.set(0, H + 1, -0.9); m.geometry.translate(0, 0, 0); m.castShadow = true; g.add(m);
  const pos = m.geometry.attributes.position; for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0 && pos.getZ(i) > 0) pos.setZ(i, pos.getZ(i) - 0.9); pos.needsUpdate = true; m.geometry.computeVertexNormals();
  const cols = Math.max(2, Math.round(w / 2.2));
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const x = -w / 2 + (c + 0.5) * w / cols, y = f * fh + 1.6; if (f === 0 && cafe) continue;
    const ww = 1.0, wh = f === 0 ? 2.2 : 1.9; g.add(bx(ww + 0.12, wh + 0.12, 0.04, frame, [x, y, 0.01], [0, 0, 0], 0)); g.add(bx(ww, wh, 0.05, glass, [x, y, 0.02], [0, 0, 0], 0));
    if (f > 0 && r() > 0.5) { g.add(bx(0.3, wh, 0.04, shut, [x - ww / 2 - 0.16, y, 0.05], [0, 0, 0], 0)); g.add(bx(0.3, wh, 0.04, shut, [x + ww / 2 + 0.16, y, 0.05], [0, 0, 0], 0)); }
    if (f === 1 || f === 4 || (f > 1 && r() > 0.6)) { g.add(bx(ww + 0.4, 0.06, 0.45, frame, [x, y - wh / 2 - 0.05, 0.22], [0, 0, 0], 0)); g.add(bx(ww + 0.4, 0.4, 0.02, iron, [x, y - wh / 2 + 0.17, 0.44], [0, 0, 0], 0)); }
  }
  for (let f = 1; f < floors; f++) g.add(bx(w, 0.14, 0.18, frame, [0, f * fh + 0.05, 0.08], [0, 0, 0], 0));
  for (let i = 0; i < 3; i++) g.add(bx(0.5, 1.2, 0.5, std(0xb8a68a), [-w / 2 + 1.5 + i * (w - 3) / 2, H + 2.4, -1.2]));
  if (cafe) {
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, 1.6), new THREE.MeshStandardMaterial({ map: canvas(512, 64, (x, Wd, Hd) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#f2ead8' : '#a8232a'; x.fillRect(i * Wd / 16, 0, Wd / 16, Hd); } }), side: THREE.DoubleSide, roughness: 0.9 }));
    aw.position.set(0, 2.9, 0.75); aw.rotation.x = -0.9; aw.castShadow = true; g.add(aw);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.5, 0.5), new THREE.MeshBasicMaterial({ map: canvas(512, 64, (x, Wd, Hd) => { x.fillStyle = '#1b2a22'; x.fillRect(0, 0, Wd, Hd); x.fillStyle = '#e8c870'; x.font = 'bold 44px Georgia'; x.textAlign = 'center'; x.fillText('CAFÉ DE LA TOUR', Wd / 2, 46); }) }));
    sign.position.set(0, 3.55, 0.04); g.add(sign);
    g.add(bx(w * 0.9, 2.4, 0.05, glass, [0, 1.25, 0.02], [0, 0, 0], 0)); const warm = new THREE.PointLight(0xffb870, 6, 6); warm.position.set(0, 1.6, -0.3); g.add(warm);
  }
  return g;
}
export function lamp() { const g = new THREE.Group(), m = std(0x1f2a24, 0.5, { metalness: 0.4 });
  g.add(cy(0.06, 0.1, 3.6, m, [0, 1.8, 0], [0, 0, 0], 8)); g.add(cy(0.18, 0.08, 0.4, std(0xfff0c8, 0.3, { emissive: 0xffd890, emissiveIntensity: 0.4 }), [0, 3.8, 0], [0, 0, 0], 6)); g.add(cy(0.24, 0.05, 0.12, m, [0, 4.05, 0], [0, 0, 0], 6)); return g; }
export function cafeTable() { const g = new THREE.Group(), m = std(0x2a2a2a, 0.4, { metalness: 0.6 });
  g.add(cy(0.32, 0.32, 0.03, std(0xd8d2c4, 0.3), [0, 0.74, 0], [0, 0, 0], 20)); g.add(cy(0.025, 0.025, 0.72, m, [0, 0.37, 0], [0, 0, 0], 8)); g.add(cy(0.2, 0.22, 0.03, m, [0, 0.015, 0], [0, 0, 0], 16));
  g.add(cy(0.035, 0.03, 0.06, std(0xffffff, 0.2), [0.1, 0.78, 0.05], [0, 0, 0], 12)); return g; }
export function bistroChair() { const g = new THREE.Group(), m = std(0x3a2a1a, 0.5);
  g.add(cy(0.2, 0.2, 0.04, std(0x8a6a3a, 0.7), [0, 0.46, 0], [0, 0, 0], 14)); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; g.add(cy(0.015, 0.015, 0.46, m, [Math.cos(a) * 0.14, 0.23, Math.sin(a) * 0.14], [0, 0, 0], 6)); }
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.015, 6, 16, PI), m).translateY(0.75).translateZ(-0.12)); return g; }

// the street runs along z toward the tower (camera looks down -z); rows of buildings at x = -half (left, café) and +half
export function parisStreet(scene, W, { tower = [0, 0, -150], towerH = 64, z0 = -60, z1 = 30, cafe = true, half = 7, seed = 3 } = {}) {
  const road = new THREE.Mesh(new THREE.PlaneGeometry(60, 400), W.surface('asphalt_02', { w: 60, h: 400, size: 2.2, tint: 0x9a948a })); road.rotation.x = -PI / 2; road.position.set(0, 0, -120); road.receiveShadow = true; scene.add(road);
  for (const sx of [-1, 1]) { const walk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, z1 - z0), W.surface('concrete_floor_02', { w: 3.4, h: z1 - z0, size: 2, tint: 0xc8bea8 })); walk.position.set(sx * (half - 1.7), 0.07, (z0 + z1) / 2); walk.receiveShadow = true; scene.add(walk); }
  const r = R(seed);
  for (const sx of [-1, 1]) { let z = z1; while (z > z0) { const w = 9 + Math.floor(r() * 5); const b = haussmann(W, { w, floors: 5 + (r() > 0.6 ? 1 : 0), seed: Math.floor(r() * 9), cafe: cafe && sx < 0 && z >= 2 && z - w < 2 });
      b.position.set(sx * half, 0, z - w / 2); b.rotation.y = -sx * PI / 2; scene.add(b); z -= w + 0.05; } }
  for (const sx of [-1, 1]) for (let lz = z1 - 4; lz > z0; lz -= 9) { const l = lamp(); l.position.set(sx * (half - 3.1), 0.14, lz); scene.add(l); }
  if (cafe) for (const [tx, tz] of [[-half + 1.6, 0.4], [-half + 1.9, -2.2], [-half + 1.5, 3.2]]) { const t = cafeTable(); t.position.set(tx, 0.14, tz); scene.add(t);
    for (const a of [0.5, 2.6]) { const c = bistroChair(); c.position.set(tx + Math.sin(a) * 0.5, 0.14, tz + Math.cos(a) * 0.5); c.rotation.y = a + PI; scene.add(c); } }
  const T = eiffelTower({ H: towerH }); T.position.set(...tower); scene.add(T);
  return { tower: T };
}
// the tower alone on the Champ de Mars: lawn, gravel paths, rows of trees
export function champDeMars(scene, W, { towerH = 64, at = [0, 0, -30] } = {}) {
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), std(0x5f7a42, 0.95)); lawn.rotation.x = -PI / 2; lawn.receiveShadow = true; scene.add(lawn);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(22, 300), W.surface('concrete_floor_02', { w: 22, h: 300, size: 2.5, tint: 0xd8c8a0 })); path.rotation.x = -PI / 2; path.position.set(at[0], 0.01, at[2] + 120); path.receiveShadow = true; scene.add(path);
  const sq = new THREE.Mesh(new THREE.PlaneGeometry(towerH * 0.5, towerH * 0.5), W.surface('concrete_floor_02', { w: towerH * 0.5, h: towerH * 0.5, size: 2.5, tint: 0xd8c8a0 })); sq.rotation.x = -PI / 2; sq.position.set(at[0], 0.012, at[2]); sq.receiveShadow = true; scene.add(sq);
  const r = R(4), leaf = std(0x4a6232, 0.9), trunk = std(0x4a3a2a, 0.9);
  for (const sx of [-1, 1]) for (let z = at[2] + 30; z < at[2] + 160; z += 6) { const tr = new THREE.Group(); tr.add(cy(0.15, 0.2, 2.2, trunk, [0, 1.1, 0], [0, 0, 0], 6));
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7 + r() * 0.4, 1), leaf); s.position.y = 3.3; s.castShadow = true; tr.add(s); tr.position.set(at[0] + sx * (13 + r()), 0, z); scene.add(tr); }
  const T = eiffelTower({ H: towerH }); T.position.set(...at); scene.add(T); return { tower: T };
}

// ---------- the Hôtel de Crillon suite: panelled walls, tall windows with Paris and the tower outside, a table, chandelier ----------
export function suite(scene, W, { w = 9, d = 8, h = 4.2, tower = true } = {}) {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), W.surface('wood_floor_deck', { w, h: d, size: 1.6, tint: 0x9a6a46 })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; scene.add(fl);
  const wallM = W.surface('painted_plaster_wall', { w, h, size: 2.5, tint: 0xe9dcc0 }), gold = std(0xc4a050, 0.35, { metalness: 0.8 }), panel = std(0xf2e8d2, 0.6);
  const back = bx(w, h, 0.2, wallM, [0, h / 2, -d / 2], [0, 0, 0], 0); scene.add(back);
  const side = bx(0.2, h, d, wallM, [-w / 2, h / 2, 0], [0, 0, 0], 0); scene.add(side); const side2 = bx(0.2, h, d, wallM, [w / 2, h / 2, 0], [0, 0, 0], 0); scene.add(side2);
  const ceil = bx(w, 0.2, d, std(0xf4ecdc, 0.9), [0, h + 0.1, 0], [0, 0, 0], 0); scene.add(ceil);
  // panelling with gilt mouldings on the back wall, and two tall windows in it
  const winX = [-w / 4 - 0.4, w / 4 + 0.4];
  for (let i = 0; i < 6; i++) { const x = -w / 2 + (i + 0.5) * w / 6; if (winX.some(wx => Math.abs(wx - x) < 1)) continue;
    scene.add(bx(1.0, 2.0, 0.03, panel, [x, 1.9, -d / 2 + 0.11], [0, 0, 0], 0)); scene.add(bx(1.04, 0.03, 0.04, gold, [x, 2.92, -d / 2 + 0.12], [0, 0, 0], 0)); scene.add(bx(1.04, 0.03, 0.04, gold, [x, 0.88, -d / 2 + 0.12], [0, 0, 0], 0)); }
  scene.add(bx(w, 0.25, 0.06, panel, [0, 0.12, -d / 2 + 0.12], [0, 0, 0], 0)); scene.add(bx(w, 0.16, 0.12, gold, [0, h - 0.1, -d / 2 + 0.12], [0, 0, 0], 0));
  const outside = new THREE.Group(); scene.add(outside);
  for (const wx of winX) {
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.0), new THREE.MeshBasicMaterial({ color: 0xbcd0e4, toneMapped: false })); sky.position.set(wx, 2.0, -d / 2 - 0.02); scene.add(sky);
    back.material = wallM; // window cut: a frame and glass bars over a light-blue sky panel set into the wall
    scene.add(bx(1.8, 3.2, 0.1, std(0xf6efe0, 0.6), [wx, 2.0, -d / 2 + 0.1], [0, 0, 0], 0).translateZ(-0.001));
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.0), new THREE.MeshBasicMaterial({ color: 0xc8dcee, toneMapped: false })); hole.position.set(wx, 2.0, -d / 2 + 0.16); scene.add(hole);
    for (const yy of [1.0, 2.0, 3.0]) scene.add(bx(1.6, 0.04, 0.04, std(0xf6efe0), [wx, yy, -d / 2 + 0.18], [0, 0, 0], 0));
    scene.add(bx(0.04, 3.0, 0.04, std(0xf6efe0), [wx, 2.0, -d / 2 + 0.18], [0, 0, 0], 0));
    const cur = std(0x7a1e22, 0.9); scene.add(bx(0.45, 3.6, 0.12, cur, [wx - 1.05, 1.95, -d / 2 + 0.25], [0, 0, 0], 0.04)); scene.add(bx(0.45, 3.6, 0.12, cur, [wx + 1.05, 1.95, -d / 2 + 0.25], [0, 0, 0], 0.04));
  }
  // a tiny tower painted into the right window (in the sky panel)
  if (tower) { const T = eiffelTower({ H: 2.4 }); T.position.set(winX[1] + 0.2, 0.55, -d / 2 + 0.165); T.scale.z = 0.02; scene.add(ghost(T)); }
  const ch = chandelier(); ch.position.set(0, h - 0.9, 0); scene.add(ch);
  const warm = new THREE.PointLight(0xffd0a0, 10, 9); warm.position.set(0, h - 1.0, 0); scene.add(warm);
  return { winX };
}

// textures of the papers (for take(p, 'r', 'paper', w, h, tex))
export const deedTex = () => deed().material[2].map;
export const letterTex = () => letter().material[2].map;
// the morning paper, flat (top +y): "LE MATIN" and the repair-cost headline
export function newspaper({ w = 0.42, h = 0.56 } = {}) {
  const tex = canvas(512, 683, (x, W, H) => {
    x.fillStyle = '#cfc6ae'; x.fillRect(0, 0, W, H); x.fillStyle = '#1a1814'; x.textAlign = 'center';
    x.font = 'bold 76px Georgia'; x.fillText('LE MATIN', W / 2, 84); x.fillRect(24, 100, W - 48, 4); x.font = '18px Georgia'; x.fillText('PARIS — MAI 1925', W / 2, 126); x.fillRect(24, 136, W - 48, 2);
    x.font = 'bold 50px Georgia'; x.fillText('LA TOUR EIFFEL', W / 2, 200); x.fillStyle = '#8a1a14'; x.font = 'bold 46px Georgia'; x.fillText('COÛTE TROP CHER!', W / 2, 254);
    x.fillStyle = '#1a1814'; x.font = 'bold 24px Georgia'; x.fillText('Réparations: des millions de francs', W / 2, 296);
    x.fillStyle = '#5a564c'; for (let c = 0; c < 2; c++) for (let i = 0; i < 12; i++) x.fillRect(30 + c * 235, 330 + i * 26, 210 - (i % 4) * 18, 6);
    x.strokeStyle = '#3a362e'; x.lineWidth = 2; x.strokeRect(300, 330, 180, 140); x.beginPath(); x.moveTo(390, 340); x.lineTo(340, 460); x.moveTo(390, 340); x.lineTo(440, 460); x.moveTo(355, 420); x.lineTo(425, 420); x.stroke(); });
  const p = plate(w, h, tex); p.material[2].color.setScalar(0.6); p.userData.text = true; return p;
}
// a police station door with its sign, flat against a wall (front +z)
export function policeDoor() {
  const g = new THREE.Group(), wd = std(0x24324a, 0.5);
  g.add(bx(1.4, 2.6, 0.08, wd, [0, 1.3, 0.04], [0, 0, 0], 0.01)); g.add(bx(1.7, 0.14, 0.14, std(0xe8e0cc, 0.6), [0, 2.7, 0.06], [0, 0, 0], 0));
  g.add(cy(0.04, 0.04, 0.06, std(0xc8a050, 0.3, { metalness: 0.8 }), [0.5, 1.2, 0.11], [PI / 2, 0, 0], 10));
  const s = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshStandardMaterial({ map: canvas(512, 128, (x, W, H) => { x.fillStyle = '#1d2f6b'; x.fillRect(0, 0, W, H); x.fillStyle = '#ffffff'; x.font = 'bold 84px Georgia'; x.textAlign = 'center'; x.fillText('POLICE', W / 2, 96); }), roughness: 0.6 }));
  s.position.set(0, 3.15, 0.08); s.userData.text = true; g.add(s);
  const lampG = std(0x3a6ad8, 0.3, { emissive: 0x2a4ac0, emissiveIntensity: 0.8 }); g.add(cy(0.12, 0.1, 0.32, lampG, [1.05, 2.5, 0.3], [0, 0, 0], 10));
  return g;
}
