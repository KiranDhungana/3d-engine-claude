// Small-part detail for the London street (realism test): many small pieces, drawn as instanced batches.
//   brickRelief(mat)            bump map that matches city.js brickTex (mortar sunk, bricks raised)
//   facadeDetail(g, {w,h,d,skip}) glazing bars, curtains, jambs, soot, drainpipe, dentil cornice, window boxes
//   streetDetail(scene)         kerb stones, paving, drains, manholes, puddles, litter, pillar box, phone box, wires, bottles
//   cageDetail(cage)            wire mesh, bolts, hinge, latch, pillow
import * as THREE from 'three';
import { labelTex } from './things.js';
import { softBox, softUnit } from './soft.js';
export const DETAIL = true;   // false = the plain kit (for before/after tests)

const R = seed => { let a = seed * 9301 + 49297; return () => { a = (a * 16807) % 2147483647; return (a - 1) / 2147483646; }; };
const std = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const box = (w, h, d, m, p = [0, 0, 0], r = [0, 0, 0]) => { const o = new THREE.Mesh(softBox(w, h, d), m); o.position.set(...p); o.rotation.set(...r); return o; };
const cyl = (r0, r1, h, m, p = [0, 0, 0], seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); o.position.set(...p); return o; };
const quiet = o => { o.traverse(c => { c.raycast = () => {}; if (c.isMesh) { c.castShadow = !c.userData.noShadow; c.receiveShadow = true; } }); return o; };
// many copies of one shape: items [[x, y, z, sx, sy, sz, ry, color?]]
function inst(geo, mat, items, { shadow = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, items.length), o = new THREE.Object3D(), c = new THREE.Color();
  items.forEach((it, i) => { o.position.set(it[0], it[1], it[2]); o.scale.set(it[3] ?? 1, it[4] ?? 1, it[5] ?? 1); o.rotation.set(it[8] ?? 0, it[6] ?? 0, it[7] ?? 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    if (it[9] !== undefined) m.setColorAt(i, c.set(it[9])); });
  m.castShadow = shadow; m.receiveShadow = true; m.raycast = () => {}; return m;
}
const BOX = softUnit, CYL = new THREE.CylinderGeometry(1, 1, 1, 10), SPH = new THREE.SphereGeometry(1, 10, 8);
const canvasTex = (S, draw, rep = [1, 1]) => { const c = document.createElement('canvas'); c.width = c.height = S; draw(c.getContext('2d'), S); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); return t; };

// ---------- surfaces ----------
let _brickBump = null;
export function brickRelief(mat, scale = 2.2) {
  if (!DETAIL) return mat;
  _brickBump ||= canvasTex(256, (g, S) => { const r = R(4); g.fillStyle = '#202020'; g.fillRect(0, 0, S, S); const rows = 16, bw = 32, bh = S / rows;
    for (let y = 0; y < rows; y++) for (let x = -1; x < S / bw + 1; x++) { const v = 150 + r() * 70; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x * bw + (y % 2) * bw / 2 + 1.5, y * bh + 1.5, bw - 3, bh - 3);
      for (let k = 0; k < 4; k++) { const n = v - 30 - r() * 40; g.fillStyle = `rgb(${n},${n},${n})`; g.fillRect(x * bw + (y % 2) * bw / 2 + 2 + r() * 26, y * bh + 2 + r() * 11, 2 + r() * 4, 1 + r() * 2); } } });
  const t = _brickBump.clone(); t.needsUpdate = true; if (mat.map) t.repeat.copy(mat.map.repeat);
  mat.bumpMap = t; mat.bumpScale = scale; mat.roughness = 0.95; mat.needsUpdate = true; return mat;
}
let _soot = null;
const sootTex = () => (_soot ||= canvasTex(128, (g, S) => { const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, 'rgba(20,16,14,0.55)'); gr.addColorStop(1, 'rgba(20,16,14,0)'); g.fillStyle = gr;
  const r = R(9); for (let i = 0; i < 14; i++) { const x = r() * S, w = 6 + r() * 18; g.globalAlpha = 0.4 + r() * 0.6; g.fillRect(x, 0, w, S * (0.4 + r() * 0.6)); } }));
export function paving(len = 160, wid = 2) {
  const t = canvasTex(256, (g, S) => { const r = R(6); g.fillStyle = '#5f5c57'; g.fillRect(0, 0, S, S); for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { const v = 150 + r() * 25; g.fillStyle = `rgb(${v},${v - 3},${v - 8})`; g.fillRect(x * 128 + 3, y * 128 + 3, 122, 122);
    for (let k = 0; k < 40; k++) { const n = v - 20 + r() * 40; g.fillStyle = `rgba(${n},${n},${n},0.5)`; g.fillRect(x * 128 + 3 + r() * 118, y * 128 + 3 + r() * 118, 2 + r() * 5, 2 + r() * 5); } } }, [len / 1.8, wid / 1.8]);
  t.colorSpace = THREE.SRGBColorSpace; const b = t.clone(); b.colorSpace = THREE.NoColorSpace; b.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map: t, bumpMap: b, bumpScale: 1.5, roughness: 0.93 });
}

// ---------- facades ----------
// g: a building group with its front at z = d/2 and the city.js window grid; skip: [col, floor] to leave out
export function facadeDetail(g, { w = 8, h = 12, d = 8, seed = 1, skip = null, grid = null } = {}) {
  if (!DETAIL) return g;
  const r = R(seed + 11), cols = grid?.cols ?? Math.max(2, Math.round(w / 2.3)), floors = grid?.floors ?? Math.floor((h - 3.6) / 2.9), z = d / 2;
  const bars = [], jambs = [], curt = [], boxes = [], flowers = [], soot = new THREE.Group();
  const CUR = [0xe9e0c8, 0xb8483a, 0x4a6a4a, 0xd8c890, 0x8a6a9a, 0xf2efe6];
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    if (skip && skip[0] === c && skip[1] === f) continue;
    const x = (c - (cols - 1) / 2) * (w / cols), y = 3.9 + f * 2.9, cy = y + 0.88;
    bars.push([x, cy, z + 0.07, 1.05, 0.05, 0.04], [x - 0.27, cy + 0.44, z + 0.065, 0.03, 0.86, 0.03], [x + 0.27, cy + 0.44, z + 0.065, 0.03, 0.86, 0.03], [x - 0.27, cy - 0.44, z + 0.065, 0.03, 0.86, 0.03], [x + 0.27, cy - 0.44, z + 0.065, 0.03, 0.86, 0.03]);
    bars.push([x, cy + 0.85, z + 0.07, 1.1, 0.06, 0.05], [x - 0.53, cy, z + 0.07, 0.06, 1.75, 0.05], [x + 0.53, cy, z + 0.07, 0.06, 1.75, 0.05]);
    jambs.push([x - 0.62, cy, z + 0.06, 0.12, 1.85, 0.12], [x + 0.62, cy, z + 0.06, 0.12, 1.85, 0.12]);
    const cc = CUR[(r() * CUR.length) | 0], open = 0.18 + r() * 0.2;
    if (r() > 0.15) curt.push([x - 0.52 + open / 2, cy + 0.05, z + 0.055, open, 1.6, 0.01, 0, 0, 0, cc], [x + 0.52 - open / 2, cy + 0.05, z + 0.055, open, 1.6, 0.01, 0, 0, 0, cc]);
    if (r() > 0.4) curt.push([x, cy - 0.5, z + 0.054, 1.0, 0.7, 0.01, 0, 0, 0, 0xf4f1ea]);   // net curtain on the lower sash
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.8 + r() * 0.8), new THREE.MeshBasicMaterial({ map: sootTex(), transparent: true, depthWrite: false, opacity: 0.5 + r() * 0.4 }));
    s.geometry.translate(0, -s.geometry.parameters.height / 2, 0); s.position.set(x, y - 0.13, z + 0.012); s.userData.noShadow = true; soot.add(s);
    if (f < floors - 1 && r() > 0.72) { boxes.push([x, y + 0.08, z + 0.32, 1.0, 0.2, 0.22, 0, 0, 0, 0x6a4a2e]); for (let k = 0; k < 7; k++) { const fx = x - 0.42 + k * 0.14; flowers.push([fx, y + 0.24 + r() * 0.06, z + 0.3 + (r() - 0.5) * 0.1, 0.09, 0.08, 0.09, 0, 0, 0, 0x3f6a32]); if (r() > 0.4) flowers.push([fx, y + 0.31 + r() * 0.05, z + 0.32, 0.04, 0.04, 0.04, 0, 0, 0, [0xd8303a, 0xf2c23a, 0xf2f0f6, 0xd86aa8][(r() * 4) | 0]]); } }
  }
  const trim = std(0xf2ede2, 0.6);
  g.add(inst(BOX, trim, bars, { shadow: false }), inst(BOX, std(0xd8ccb6, 0.85), jambs));
  if (curt.length) g.add(inst(BOX, std(0xffffff, 0.95), curt, { shadow: false }));
  if (boxes.length) g.add(inst(BOX, std(0xffffff, 0.9), boxes), inst(SPH, std(0xffffff, 0.8), flowers));
  g.add(soot);
  // the drainpipe with brackets, a hopper at the top and a shoe at the bottom
  const px = (r() > 0.5 ? 1 : -1) * (w / 2 - 0.22), pm = std(0x2a2d2c, 0.5, { metalness: 0.4 });
  g.add(inst(CYL, pm, [[px, h / 2, z + 0.12, 0.055, h, 0.055]]));
  g.add(inst(BOX, pm, [...Array.from({ length: Math.floor(h / 1.8) }, (_, i) => [px, 0.9 + i * 1.8, z + 0.06, 0.16, 0.05, 0.12]), [px, h - 0.35, z + 0.14, 0.26, 0.3, 0.24], [px, 0.12, z + 0.2, 0.14, 0.08, 0.26]]));
  // dentils under the cornice and a second string course
  const den = []; for (let x = -w / 2 + 0.15; x < w / 2 - 0.1; x += 0.3) den.push([x, h - 0.28, z + 0.08, 0.14, 0.18, 0.16]);
  g.add(inst(BOX, std(0xe6dccb, 0.8), den), inst(BOX, std(0xe0d4c0, 0.8), [[0, h - 0.48, z + 0.05, w + 0.05, 0.1, 0.1], [0, 3.62, z + 0.05, w + 0.05, 0.08, 0.08]]));
  return g;
}

// ---------- street furniture ----------
export function pillarBox() {
  const g = new THREE.Group(), red = std(0xc0181e, 0.35, { metalness: 0.2 }), bl = std(0x141414, 0.5);
  g.add(cyl(0.27, 0.27, 1.15, red, [0, 0.62, 0], 24), cyl(0.31, 0.31, 0.1, bl, [0, 0.05, 0], 24), cyl(0.31, 0.29, 0.08, red, [0, 1.22, 0], 24));
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), red); cap.position.y = 1.26; g.add(cap);
  g.add(box(0.26, 0.04, 0.03, bl, [0, 1.0, 0.27]), box(0.2, 0.16, 0.01, std(0xf0ece0), [0, 0.72, 0.272]));
  const gr = box(0.12, 0.12, 0.01, std(0xd8b040, 0.4, { metalness: 0.6 }), [0, 0.88, 0.272]); g.add(gr);
  return quiet(g);
}
export function phoneBox() {
  const g = new THREE.Group(), red = std(0xc0181e, 0.4, { metalness: 0.1 }), gl = std(0x2a3a44, 0.1, { metalness: 0.3 });
  g.add(box(0.95, 0.12, 0.95, red, [0, 0.06, 0]), box(0.95, 2.25, 0.95, red, [0, 1.24, 0]), box(1.0, 0.1, 1.0, red, [0, 2.42, 0]));
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.62, 0.22, 4, 1), red); top.rotation.y = Math.PI / 4; top.position.y = 2.58; g.add(top);
  const pane = [], frame = [];
  for (const [rx, nx, nz] of [[0, 0, 1], [Math.PI / 2, 1, 0], [Math.PI, 0, -1], [-Math.PI / 2, -1, 0]]) {
    const sgn = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.16), new THREE.MeshStandardMaterial({ map: labelTex('TELEPHONE', { bg: '#f4f0e0', fg: '#1a1a1a', font: 'bold 70px Arial' }), emissive: 0xfff4d0, emissiveIntensity: 0.25 }));
    sgn.position.set(nx * 0.481, 2.2, nz * 0.481); sgn.rotation.y = rx; g.add(sgn);
    for (let row = 0; row < 7; row++) for (let col = 0; col < 3; col++) { const u = (col - 1) * 0.22, y = 0.62 + row * 0.2;
      pane.push([nx * 0.5 + (nz ? u : 0), y, nz * 0.5 + (nx ? -u : 0), nx ? 0.01 : 0.19, 0.17, nz ? 0.01 : 0.19]); }
    frame.push([nx * 0.49, 1.27, nz * 0.49, nx ? 0.02 : 0.78, 1.5, nz ? 0.02 : 0.78]);
  }
  g.add(inst(BOX, red, frame), inst(BOX, gl, pane, { shadow: false }));
  g.userData.tag = undefined; return quiet(g);
}
function manhole() { const g = new THREE.Group(), m = std(0x2c2c2e, 0.5, { metalness: 0.6 }); g.add(cyl(0.38, 0.38, 0.02, m, [0, 0.015, 0], 28));
  const rings = []; for (let i = 0; i < 4; i++) rings.push([0, 0.028, 0, 0.3 - i * 0.07, 0.01, 0.3 - i * 0.07]); g.add(inst(CYL, std(0x3c3c3e, 0.4, { metalness: 0.6 }), rings)); return quiet(g); }
function drain() { const g = new THREE.Group(); g.add(box(0.5, 0.02, 0.32, std(0x1c1c1e, 0.5, { metalness: 0.5 }), [0, 0.012, 0])); const s = []; for (let i = 0; i < 7; i++) s.push([-0.18 + i * 0.06, 0.026, 0, 0.025, 0.01, 0.26]); g.add(inst(BOX, std(0x3a3a3c, 0.4, { metalness: 0.6 }), s)); return quiet(g); }
function bottles(n = 3) { const g = new THREE.Group(), gl = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.15, transmission: 0.3, thickness: 0.02 }), milk = std(0xfafaf6, 0.4), cap = std(0xc8c8d0, 0.3, { metalness: 0.8 });
  for (let i = 0; i < n; i++) { const x = i * 0.1; g.add(cyl(0.035, 0.035, 0.2, milk, [x, 0.1, 0], 12), cyl(0.022, 0.035, 0.05, gl, [x, 0.225, 0], 12), cyl(0.024, 0.024, 0.01, cap, [x, 0.255, 0], 12)); } return quiet(g); }
function poster(lines, bg, fg, seed) { const r = R(seed); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.1), new THREE.MeshStandardMaterial({ map: labelTex(lines.join(' '), { lines, bg, fg, w: 256, h: 352, font: 'bold 54px Georgia, serif', border: 8 }), roughness: 0.95 }));
  m.rotation.z = (r() - 0.5) * 0.06; return quiet(m); }
// a wire hanging between two points (n segments of a catenary)
function wire(a, b, sag = 0.6, mat) { const g = new THREE.Group(), P = []; for (let i = 0; i <= 12; i++) { const k = i / 12; P.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, a[2] + (b[2] - a[2]) * k)); }
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 24, 0.012, 4), mat)); return quiet(g); }

export function streetDetail(scene, { heroDoor = [-2.6, 4.0] } = {}) {
  if (!DETAIL) return null;
  const r = R(21), G = new THREE.Group(); scene.add(G);
  // kerb stones: separate blocks with slight colour change
  const kerb = []; for (const z of [6, 14]) for (let x = -80; x < 80; x += 0.92) { const v = 0x70 + ((r() * 0x18) | 0); kerb.push([x + 0.45, 0.085, z, 0.9, 0.17, 0.16, 0, 0, 0, (v << 16) | (v << 8) | (v - 6)]); }
  G.add(inst(BOX, std(0xffffff, 0.92), kerb));
  // drains by the kerb, manholes in the road, puddles, litter and leaves in the gutters
  for (let x = -36; x < 40; x += 12) { const d = drain(); d.position.set(x + r() * 2, 0, 6.3); G.add(d); const d2 = drain(); d2.position.set(x + 5 + r() * 2, 0, 13.7); G.add(d2); }
  for (const x of [-18, 3.5, 22]) { const m = manhole(); m.position.set(x, 0, 10 + (r() - 0.5) * 2); G.add(m); }
  const pm = new THREE.MeshPhysicalMaterial({ color: 0x2a2c30, roughness: 0.04, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.75 });
  for (let i = 0; i < 7; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(1, 20), pm); p.rotation.x = -Math.PI / 2; p.scale.set(0.5 + r() * 1.3, 0.3 + r() * 0.6, 1); p.position.set(-30 + r() * 60, 0.02, 6.5 + r() * 7); p.receiveShadow = true; p.raycast = () => {}; G.add(p); }
  const lit = [], LC = [0x8a5a2a, 0xa8782a, 0x6a4a2a, 0xe8e2d2, 0xc8b88a, 0x5a6a3a];
  for (let i = 0; i < 160; i++) { const side = r() > 0.5, z = side ? 6.15 + r() * 0.5 : 13.35 + r() * 0.5, onPave = r() > 0.6;
    lit.push([-40 + r() * 80, onPave ? 0.17 : 0.012, onPave ? (side ? 4.3 + r() * 0.3 : 15.4 + r() * 0.4) : z, 0.06 + r() * 0.1, 0.004, 0.05 + r() * 0.08, r() * 6, 0, 0, LC[(r() * 6) | 0]]); }
  G.add(inst(BOX, std(0xffffff, 0.95), lit, { shadow: false }));
  // iconic London furniture
  const pb = pillarBox(); pb.position.set(-6.6, 0.16, 5.55); pb.rotation.y = 0.2; G.add(pb);
  const ph = phoneBox(); ph.position.set(11.2, 0.16, 5.3); ph.rotation.y = -0.15; G.add(ph);
  // the hero's doorstep: a mat, three milk bottles, a house number
  const bt = bottles(3); bt.position.set(heroDoor[0] + 0.45, 0.16, heroDoor[1] + 0.45); G.add(bt);
  G.add(quiet(box(0.8, 0.02, 0.45, std(0x7a5a3a, 1), [heroDoor[0], 0.175, heroDoor[1] + 0.42])));
  const no = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.2), new THREE.MeshStandardMaterial({ map: labelTex('14', { bg: '#1c2a20', fg: '#e8d8a0', font: 'bold 150px Georgia, serif' }) })); no.position.set(heroDoor[0] + 0.95, 2.2, heroDoor[1] + 0.03); G.add(quiet(no));
  G.add(quiet(box(0.25, 0.05, 0.02, std(0xc8a040, 0.3, { metalness: 0.8 }), [heroDoor[0], 1.1, heroDoor[1] + 0.14])));
  // posters on the ground floors across the street
  const PO = [[['BEEF TEA'], '#f2d24a', '#7a1a12'], [['DANCE', 'TONIGHT'], '#e8e0cc', '#1a2a5a'], [['PEARLY', 'SOAP'], '#c8402a', '#fff4d0'], [['DRINK', 'MORE', 'MILK'], '#f4ecd0', '#1a1a1a']];
  PO.forEach(([l, bg, fg], i) => { const p = poster(l, bg, fg, i + 3); p.position.set(-14 + i * 9.5 + r() * 2, 1.7, 15.95); p.rotation.y = Math.PI; G.add(p); });
  // telephone wires across the street, roof to roof
  const wm = std(0x1a1a1a, 0.6);
  for (const [x0, x1, y] of [[-9, -7, 13.5], [5, 8, 12.8], [-20, -17, 12.2], [17, 19, 13.0]]) G.add(wire([x0, y, 4.2], [x1, y - 0.6, 15.8], 1.2, wm));
  return G;
}

// ---------- the cage ----------
export function cageDetail(g, { w = 1.3, h = 1.0, d = 0.9 } = {}) {
  if (!DETAIL) return g;
  const wm = std(0xd8d2c0, 0.5, { metalness: 0.5 }), fr = std(0x2f4a3a, 0.5, { metalness: 0.4 }), bolt = std(0x8a8a86, 0.35, { metalness: 0.8 });
  const mesh = [];
  for (let y = 0.1; y < h; y += 0.1) { mesh.push([0, y, d, w, 0.006, 0.006]); for (const s of [-1, 1]) mesh.push([s * w / 2, y, d / 2, 0.006, 0.006, d]); }
  g.add(inst(BOX, wm, mesh, { shadow: false }));
  const bl = []; for (const s of [-1, 1]) { const x = s * (w / 2 - 0.05); bl.push([x - 0.035, -0.86, 0.045, 0.025, 0.03, 0.025, 0, 0, Math.PI / 2], [x + 0.035, -0.86, 0.045, 0.025, 0.03, 0.025, 0, 0, Math.PI / 2], [x, -0.95, 0.045, 0.025, 0.03, 0.025, 0, 0, Math.PI / 2]);
    for (const [x2, z2] of [[s * w / 2, 0], [s * w / 2, d]]) bl.push([x2, 0.03, z2, 0.03, 0.08, 0.03]); }
  g.add(inst(CYL, bolt, bl));
  g.add(inst(BOX, fr, [[-w / 2 + 0.02, 0.0, 0.025, 0.08, 0.14, 0.04], [w / 2 - 0.02, 0.0, 0.025, 0.08, 0.14, 0.04], [0, 1.0, 0.02, 0.3, 0.06, 0.04]]));
  g.add(inst(CYL, bolt, [[-w / 2 + 0.02, h * 0.3, d + 0.02, 0.015, 0.12, 0.015], [-w / 2 + 0.02, h * 0.75, d + 0.02, 0.015, 0.12, 0.015], [w / 2 - 0.08, h * 0.55, d + 0.025, 0.012, 0.06, 0.012, 0, Math.PI / 2]]));
  g.add(inst(BOX, std(0x8a5a2a, 0.6, { metalness: 0.5 }), [[w / 2 - 0.12, h * 0.55, d + 0.02, 0.07, 0.03, 0.02]]));   // latch
  const pil = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), std(0xf6f2ea, 0.95)); pil.scale.set(0.24, 0.06, 0.16); pil.position.set(-0.35, 0.19, 0.22); g.add(quiet(pil));
  return g;
}
