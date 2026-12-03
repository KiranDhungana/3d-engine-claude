// Props and places for reels/poyais (1822 London, the Atlantic, the Mosquito Coast).
//   papers: mapTex()/mapSheet(), noteTex(v)/banknote(v)/noteStack(n), bondTex()/bond(), bookTex()/book({open}), coinStack(n), quill(), seal()
//   rooms:  hall(scene, W) (London hall: wall map, lectern, chairs; returns spots), bondOffice(scene, W) (counter, grille, ledgers)
//   sea:    brig({ name }) (two-mast ship, about 24 m, bow to +x, waterline y = 0), pier(scene, W), deckSet(scene, W) (on board, rails at x = ±2.6)
//   coast:  palm({ h, seed }), jungle(scene, { z, x0, x1, seed }), shelter({ seed }), rowboat(), paradise() (the golden city that never was)
//   card:   chapterCard(num, title) a parchment card (2.4 x 1.35 m, faces +z)
// Everything animated is driven from t only (scene.userData.ticks).
import * as THREE from 'three';
import { std, bx, cy, canvas, R } from './yama.js';
import { lake, waveH } from './cleveland.js';
import { model } from './models.js';
export { waveH };
const PI = Math.PI;
const tick = (scene, f) => { (scene.userData.ticks ||= []).push(f); };
const flat = (tex, w, h, rough = 0.85) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: rough, side: THREE.DoubleSide })); m.castShadow = true; m.receiveShadow = true; return m; };

// ---------- paper, ink ----------
const parchment = (x, w, h, base = '#e6d3a6', r = R(5)) => {
  const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75); g.addColorStop(0, base); g.addColorStop(1, '#a88a58');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(90,60,30,${r() * 0.06})`; x.fillRect(r() * w, r() * h, 2 + r() * 10, 1 + r() * 4); }
};
let _map = null;
export function mapTex() {
  return _map || (_map = canvas(2048, 1400, (x, w, h) => {
    const r = R(11); parchment(x, w, h);
    x.strokeStyle = '#5a3a1c'; x.lineWidth = 10; x.strokeRect(40, 40, w - 80, h - 80); x.lineWidth = 3; x.strokeRect(62, 62, w - 124, h - 124);
    // sea (top) and the land (bottom), the coastline wandering east-west
    const coast = []; for (let i = 0; i <= 60; i++) { const X = 70 + i * (w - 140) / 60; coast.push([X, 520 + Math.sin(i * 0.5) * 40 + Math.sin(i * 1.7) * 18 + (r() - 0.5) * 14]); }
    x.fillStyle = 'rgba(80,120,140,0.28)'; x.beginPath(); x.moveTo(70, 70); for (const [X, Y] of coast) x.lineTo(X, Y); x.lineTo(w - 70, 70); x.fill();
    x.strokeStyle = '#3a2a18'; x.lineWidth = 6; x.beginPath(); coast.forEach(([X, Y], i) => i ? x.lineTo(X, Y) : x.moveTo(X, Y)); x.stroke();
    for (let k = 1; k < 5; k++) { x.strokeStyle = `rgba(58,42,24,${0.35 - k * 0.06})`; x.lineWidth = 2; x.beginPath(); coast.forEach(([X, Y], i) => i ? x.lineTo(X, Y - k * 16) : x.moveTo(X, Y - k * 16)); x.stroke(); }
    // rivers
    x.strokeStyle = '#3d6a86'; x.lineWidth = 7;
    for (const [sx, s] of [[520, 1], [1180, 2], [1640, 3]]) { const q = R(s); x.beginPath(); let X = sx, Y = 540; x.moveTo(X, Y); for (let i = 0; i < 12; i++) { X += (q() - 0.5) * 90; Y += 60; x.lineTo(X, Y); } x.stroke(); }
    // hills and forests
    x.fillStyle = 'rgba(60,90,40,0.5)'; for (let i = 0; i < 260; i++) { const X = 90 + r() * (w - 180), Y = 640 + r() * 650; x.beginPath(); x.arc(X, Y, 7 + r() * 8, 0, 2 * PI); x.fill(); }
    x.strokeStyle = '#5a3a1c'; x.lineWidth = 4; for (let i = 0; i < 16; i++) { const X = 160 + r() * (w - 320), Y = 900 + r() * 360; x.beginPath(); x.moveTo(X - 40, Y); x.lineTo(X, Y - 50); x.lineTo(X + 40, Y); x.stroke(); }
    // the capital: a drawn city with towers
    const cx = 1180, cyy = 640; x.fillStyle = '#7a1e1e'; x.strokeStyle = '#3a2a18'; x.lineWidth = 3;
    for (let i = -4; i <= 4; i++) { const bh = 40 + (i % 2 ? 26 : 50) + Math.abs(i) * -4; x.fillRect(cx + i * 30 - 12, cyy - bh, 24, bh); x.strokeRect(cx + i * 30 - 12, cyy - bh, 24, bh); }
    x.beginPath(); x.arc(cx, cyy - 104, 26, PI, 0); x.fill(); x.stroke();
    x.fillStyle = '#2a1a0c'; x.font = 'italic bold 54px Georgia, serif'; x.textAlign = 'center'; x.fillText('St. Joseph', cx, cyy + 64);
    x.font = 'bold 150px Georgia, serif'; x.fillText('POYAIS', w / 2, 1140); x.font = 'italic 46px Georgia, serif'; x.fillText('The Territory of His Highness the Cazique', w / 2, 1210);
    x.font = 'italic 44px Georgia, serif'; x.fillText('Bay of Honduras', 560, 260); x.fillText('Black River', 560, 760);
    // compass rose
    x.save(); x.translate(1780, 250); x.strokeStyle = '#3a2a18'; x.fillStyle = '#7a1e1e'; for (let i = 0; i < 8; i++) { x.rotate(PI / 4); x.beginPath(); x.moveTo(0, 0); x.lineTo(i % 2 ? 50 : 110, 0); x.lineTo(0, 16); x.closePath(); i % 2 ? x.stroke() : x.fill(); } x.restore();
    x.font = 'bold 40px Georgia, serif'; x.fillText('N', 1780, 120);
    // a ship
    x.strokeStyle = '#3a2a18'; x.lineWidth = 3; x.beginPath(); x.moveTo(1300, 300); x.lineTo(1400, 300); x.lineTo(1385, 325); x.lineTo(1315, 325); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(1350, 300); x.lineTo(1350, 220); x.lineTo(1395, 290); x.lineTo(1350, 290); x.stroke();
  }));
}
export function mapSheet({ w = 0.9, h = 0.62 } = {}) { const m = flat(mapTex(), w, h, 0.9); m.userData.text = false; return m; }

const _notes = {};
export function noteTex(v = 1) {
  return _notes[v] || (_notes[v] = canvas(1024, 480, (x, w, h) => {
    const r = R(v + 3); x.fillStyle = '#e8dfc8'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(40,70,110,${0.06 + r() * 0.05})`; x.lineWidth = 1.5; x.beginPath(); x.ellipse(w / 2, h / 2, 60 + i * 6, 30 + i * 3, 0, 0, 2 * PI); x.stroke(); }
    x.strokeStyle = '#24406a'; x.lineWidth = 12; x.strokeRect(22, 22, w - 44, h - 44); x.lineWidth = 3; x.strokeRect(44, 44, w - 88, h - 88);
    x.fillStyle = '#1e2f55'; x.textAlign = 'center'; x.font = 'bold 74px Georgia, serif'; x.fillText('BANK OF POYAIS', w / 2, 140);
    x.font = 'italic 40px Georgia, serif'; x.fillText(`promise to pay the bearer ${v === 1 ? 'One Dollar' : v + ' Dollars'}`, w / 2, 230); x.fillText('St. Joseph, 1822', w / 2, 290);
    x.font = 'bold 120px Georgia, serif'; x.fillStyle = '#7a1e1e'; x.fillText(String(v), 120, 420); x.fillText(String(v), w - 120, 420);
    x.beginPath(); x.fillStyle = 'rgba(122,30,30,0.85)'; x.arc(w / 2, 380, 48, 0, 2 * PI); x.fill(); x.fillStyle = '#e8dfc8'; x.font = 'bold 34px Georgia'; x.fillText('POYAIS', w / 2, 392);
  }));
}
export function banknote(v = 1, { w = 0.17 } = {}) { return flat(noteTex(v), w, w * 480 / 1024, 0.9); }
export function noteStack(n = 12, { v = 1, w = 0.17, seed = 4 } = {}) {
  const g = new THREE.Group(), r = R(seed);
  for (let i = 0; i < n; i++) { const m = banknote(v, { w }); m.rotation.set(-PI / 2, 0, (r() - 0.5) * 0.3); m.position.set((r() - 0.5) * 0.02, 0.002 + i * 0.0012, (r() - 0.5) * 0.02); g.add(m); }
  return g;
}
let _bond = null;
export function bondTex() {
  return _bond || (_bond = canvas(800, 1100, (x, w, h) => {
    parchment(x, w, h, '#efe3c4', R(9)); x.strokeStyle = '#4a2a14'; x.lineWidth = 14; x.strokeRect(30, 30, w - 60, h - 60); x.lineWidth = 3; x.strokeRect(56, 56, w - 112, h - 112);
    x.fillStyle = '#2a1a0c'; x.textAlign = 'center'; x.font = 'bold 60px Georgia, serif'; x.fillText('POYAIS', w / 2, 170); x.font = 'bold 44px Georgia, serif'; x.fillText('GOVERNMENT LOAN', w / 2, 240);
    x.font = 'italic 34px Georgia, serif'; x.fillText('London, October 1822', w / 2, 300);
    x.font = 'bold 150px Georgia, serif'; x.fillStyle = '#7a1e1e'; x.fillText('£100', w / 2, 520);
    x.fillStyle = '#2a1a0c'; x.font = '30px Georgia, serif'; ['Bond to Bearer, bearing interest', 'at Six per Cent per annum,', 'payable half-yearly in London.'].forEach((l, i) => x.fillText(l, w / 2, 640 + i * 46));
    x.font = 'italic 40px Georgia, serif'; x.fillText('Gregor MacGregor', w / 2, 900); x.fillRect(220, 916, 360, 3); x.font = '26px Georgia'; x.fillText('Cazique of Poyais', w / 2, 960);
    x.beginPath(); x.fillStyle = 'rgba(140,20,20,0.9)'; x.arc(640, 960, 56, 0, 2 * PI); x.fill();
  }));
}
export function bond({ w = 0.21 } = {}) { return flat(bondTex(), w, w * 1100 / 800, 0.9); }
let _book = null;
export function bookTex() {
  return _book || (_book = canvas(800, 1100, (x, w, h) => {
    parchment(x, w, h, '#efe6cc', R(13)); x.fillStyle = '#2a1a0c'; x.textAlign = 'center';
    x.font = 'bold 64px Georgia, serif'; x.fillText('SKETCH', w / 2, 200); x.font = 'italic 40px Georgia, serif'; x.fillText('of the', w / 2, 262);
    x.font = 'bold 60px Georgia, serif'; x.fillText('MOSQUITO SHORE', w / 2, 340); x.font = 'italic 36px Georgia, serif'; x.fillText('including the Territory of', w / 2, 410);
    x.font = 'bold 96px Georgia, serif'; x.fillText('POYAIS', w / 2, 520); x.fillRect(200, 570, 400, 3);
    x.font = 'italic 32px Georgia, serif'; x.fillText('descriptive of the country,', w / 2, 650); x.fillText('its soil, climate and produce', w / 2, 696);
    x.font = '30px Georgia, serif'; x.fillText('EDINBURGH  ·  1822', w / 2, 980);
  }));
}
// a closed book (cover faces +y) or open on its spine (pages up, the title page on the right)
export function book({ open = 0 } = {}) {
  const g = new THREE.Group(), cov = std(0x5a2018, 0.7), pg = std(0xeee3c8, 0.9), w = 0.15, d = 0.22, th = 0.03;
  if (!open) { g.add(bx(w, th, d, cov, [0, th / 2, 0], [0, 0, 0], 0.004)); g.add(bx(w - 0.01, th - 0.008, d - 0.01, pg, [0.006, th / 2, 0], [0, 0, 0], 0)); const c = flat(bookTex(), w * 0.8, d * 0.8); c.rotation.x = -PI / 2; c.position.y = th + 0.001; g.add(c); return g; }
  g.add(bx(w * 2 + 0.01, 0.006, d + 0.01, cov, [0, 0.003, 0], [0, 0, 0], 0.002));
  g.add(bx(w, 0.014, d, pg, [-w / 2, 0.012, 0], [0, 0, 0.04], 0)); g.add(bx(w, 0.014, d, pg, [w / 2, 0.012, 0], [0, 0, -0.04], 0));
  const c = flat(bookTex(), w * 0.92, d * 0.92); c.rotation.set(-PI / 2, 0.04, 0); c.position.set(w / 2, 0.0205, 0); g.add(c);
  return g;
}
export function coinStack(n = 10, { seed = 3 } = {}) { const g = new THREE.Group(), m = std(0xd8b048, 0.3, { metalness: 0.9 }), r = R(seed); for (let i = 0; i < n; i++) g.add(cy(0.012, 0.012, 0.0028, m, [(r() - 0.5) * 0.003, 0.0014 + i * 0.003, (r() - 0.5) * 0.003], [0, 0, 0], 18)); return g; }
export function quill() { const g = new THREE.Group(); g.add(cy(0.002, 0.003, 0.2, std(0xf2eee4, 0.6), [0, 0.1, 0])); const v = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.14), std(0xf6f2ea, 0.8, { side: THREE.DoubleSide })); v.position.set(0.01, 0.13, 0); g.add(v); return g; }
export function inkwell() { const g = new THREE.Group(); g.add(cy(0.03, 0.035, 0.05, std(0x101418, 0.15, { metalness: 0.3 }), [0, 0.025, 0])); g.add(cy(0.012, 0.012, 0.012, std(0xb08a3a, 0.4, { metalness: 0.8 }), [0, 0.056, 0])); return g; }

// ---------- furniture ----------
export function lectern() { const g = new THREE.Group(), m = std(0x4a2a18, 0.6); g.add(bx(0.5, 1.0, 0.4, m, [0, 0.5, 0])); g.add(bx(0.62, 0.04, 0.48, m, [0, 1.12, 0.02], [-0.3, 0, 0])); g.add(bx(0.7, 0.06, 0.5, m, [0, 0.03, 0])); return g; }
export function bench({ w = 1.8, color = 0x5a3420 } = {}) { const g = new THREE.Group(), m = std(color, 0.7); g.add(bx(w, 0.06, 0.42, m, [0, 0.46, 0])); g.add(bx(w, 0.5, 0.05, m, [0, 0.74, -0.2])); for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) for (const z of [-0.17, 0.17]) g.add(bx(0.05, 0.46, 0.05, m, [x, 0.23, z])); return g; }
export function writingTable({ w = 1.6, d = 0.9, h = 0.78 } = {}) { const g = new THREE.Group(), m = std(0x5a3420, 0.55), top = std(0x2c4a34, 0.9); g.add(bx(w, 0.05, d, m, [0, h - 0.025, 0])); g.add(bx(w - 0.1, 0.006, d - 0.1, top, [0, h + 0.003, 0], [0, 0, 0], 0)); for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) for (const z of [-d / 2 + 0.06, d / 2 - 0.06]) g.add(cy(0.03, 0.025, h - 0.05, m, [x, (h - 0.05) / 2, z], [0, 0, 0], 10)); g.userData.h = h; return g; }

// ---------- the London hall: a long room, a huge framed map of Poyais on the back wall (z = -d/2), a lectern in front of it, rows of benches ----------
export function hall(scene, W, { w = 14, d = 12, h = 5.2 } = {}) {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), W.surface('wood_floor_deck', { w, h: d, size: 1.6, tint: 0x8a5a3a })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; scene.add(fl);
  const wallM = W.surface('painted_plaster_wall', { w, h, size: 2.5, tint: 0xc9b48e }), wood = std(0x4a2c1a, 0.6), gold = std(0xc4a050, 0.35, { metalness: 0.8 });
  scene.add(bx(w, h, 0.2, wallM, [0, h / 2, -d / 2], [0, 0, 0], 0), bx(0.2, h, d, wallM, [-w / 2, h / 2, 0], [0, 0, 0], 0), bx(0.2, h, d, wallM, [w / 2, h / 2, 0], [0, 0, 0], 0), bx(w, 0.2, d, std(0xe8dcc4, 0.9), [0, h + 0.1, 0], [0, 0, 0], 0));
  scene.add(bx(w, 1.1, 0.06, wood, [0, 0.55, -d / 2 + 0.13], [0, 0, 0], 0)); for (const s of [-1, 1]) scene.add(bx(0.06, 1.1, d, wood, [s * (w / 2 - 0.13), 0.55, 0], [0, 0, 0], 0));
  // the map: 4.2 x 2.9 m in a gilt frame
  const map = flat(mapTex(), 4.2, 2.87, 0.9); map.position.set(0, 2.75, -d / 2 + 0.16); scene.add(map); scene.add(bx(4.45, 3.1, 0.08, gold, [0, 2.75, -d / 2 + 0.11], [0, 0, 0], 0.01));
  // tall windows on the left wall, columns, portraits
  for (const z of [-3, 1, 4.5]) { const win = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.8), new THREE.MeshBasicMaterial({ color: 0xd8e2ea, toneMapped: false })); win.position.set(-w / 2 + 0.12, 2.6, z); win.rotation.y = PI / 2; scene.add(win);
    scene.add(bx(0.1, 3.0, 1.5, std(0xf2ead8, 0.6), [-w / 2 + 0.1, 2.6, z], [0, 0, 0], 0)); const cur = std(0x6a1a1e, 0.9); scene.add(bx(0.12, 3.6, 0.4, cur, [-w / 2 + 0.25, 2.5, z - 0.95], [0, 0, 0], 0.03), bx(0.12, 3.6, 0.4, cur, [-w / 2 + 0.25, 2.5, z + 0.95], [0, 0, 0], 0.03)); }
  for (const x of [-4.6, 4.6]) { scene.add(cy(0.22, 0.26, h, std(0xe6dcc6, 0.6), [x, h / 2, -d / 2 + 0.5], [0, 0, 0], 24)); }
  for (const z of [-2.5, 2]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.3), std(0x3a2a1e, 0.8)); p.position.set(w / 2 - 0.12, 2.6, z); p.rotation.y = -PI / 2; scene.add(p); scene.add(bx(0.06, 1.45, 1.15, gold, [w / 2 - 0.1, 2.6, z], [0, 0, 0], 0)); }
  const lec = lectern(); lec.position.set(1.6, 0, -d / 2 + 1.6); lec.rotation.y = -0.25; scene.add(lec);
  const tb = model('dining_table', { h: 0.788 }); tb.position.set(-1.2, 0, -d / 2 + 1.7); scene.add(tb);
  // real furniture along the walls: cabinets, a grandfather clock, bookshelves, a mirror
  scene.add(model('GothicCabinet_01', { h: 2.2, at: [-w / 2 + 0.6, 0, -d / 2 + 2.4], ry: PI / 2 }), model('vintage_grandfather_clock_01', { h: 2.3, at: [w / 2 - 0.5, 0, -d / 2 + 1.0], ry: -PI / 2 }),
    model('wooden_bookshelf_worn', { h: 2.4, at: [w / 2 - 0.4, 0, 0.2], ry: -PI / 2 }), model('ClassicConsole_01', { h: 0.85, at: [w / 2 - 0.4, 0, 3.6], ry: -PI / 2 }),
    model('vintage_oil_lamp', { h: 0.45, at: [w / 2 - 0.4, 0.85, 3.6] }), model('ornate_mirror_01', { h: 1.4, at: [-w / 2 + 0.12, 1.2, 6.0], ry: PI / 2 }),
    model('brass_candleholders', { h: 0.4, at: [-1.95, 0.788, -d / 2 + 1.45] }), model('ArmChair_01', { h: 1.0, at: [-2.6, 0, -d / 2 + 1.2], ry: 0.5 }));
  const BENCH = []; for (let row = 0; row < 4; row++) for (const s of [-1, 1]) { const b = new THREE.Group(); b.add(model('painted_wooden_bench', { k: 1.05, at: [-0.62, 0, 0] }), model('painted_wooden_bench', { k: 1.05, at: [0.62, 0, 0] })); b.position.set(s * 2.0, 0, -d / 2 + 4.0 + row * 1.35); b.rotation.y = PI; scene.add(b); BENCH.push([s * 2.0, 0, -d / 2 + 4.0 + row * 1.35]); }
  for (const x of [-3, 0, 3]) { scene.add(model('Chandelier_01', { h: 1.1, at: [x, h - 1.1, 0] }));
    const L = new THREE.PointLight(0xffd0a0, 7, 9); L.position.set(x, h - 1.0, 0); scene.add(L); }
  return { map, tb, lec, BENCH, MAPZ: -d / 2 + 0.16, d };
}

// ---------- a bond office: a long counter (front at z = 0.4) with a brass grille, ledgers, shelves of papers behind, a door light ----------
export function bondOffice(scene, W, { w = 10, d = 8, h = 3.6 } = {}) {
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), W.surface('wood_floor_deck', { w, h: d, size: 1.4, tint: 0x7a5236 })); fl.rotation.x = -PI / 2; fl.receiveShadow = true; scene.add(fl);
  const wallM = W.surface('plastered_wall_02', { w, h, size: 2.5, tint: 0xd8c8a4 }), wood = std(0x5a3420, 0.55), brass = std(0xc49a40, 0.35, { metalness: 0.85 });
  scene.add(bx(w, h, 0.2, wallM, [0, h / 2, -d / 2], [0, 0, 0], 0), bx(0.2, h, d, wallM, [-w / 2, h / 2, 0], [0, 0, 0], 0), bx(0.2, h, d, wallM, [w / 2, h / 2, 0], [0, 0, 0], 0), bx(w, 0.2, d, std(0xe8dcc4, 0.9), [0, h + 0.1, 0], [0, 0, 0], 0));
  scene.add(bx(7, 1.05, 0.7, wood, [0, 0.525, 0], [0, 0, 0], 0.02), bx(7.1, 0.05, 0.8, std(0x3a2214, 0.4), [0, 1.075, 0], [0, 0, 0], 0.01));
  for (let i = 0; i <= 14; i++) if (i % 5) scene.add(cy(0.008, 0.008, 0.7, brass, [-3.5 + i * 0.5, 1.45, -0.25], [0, 0, 0], 8));
  scene.add(bx(7, 0.04, 0.04, brass, [0, 1.8, -0.25], [0, 0, 0], 0));
  const r = R(7), pc = [0xd8ccb0, 0xc8b890, 0xe4dcc4];
  for (const x of [-3.6, -1.2, 1.2, 3.6]) { scene.add(model('wooden_bookshelf_worn', { w: 1.9, at: [x, 0, -d / 2 + 0.35] })); scene.add(model('book_encyclopedia_set_01', { w: 0.9, at: [x - 0.3, 1.25, -d / 2 + 0.35] })); }
  scene.add(model('vintage_grandfather_clock_01', { h: 2.3, at: [w / 2 - 0.5, 0, -1.6], ry: -PI / 2 }), model('treasure_chest', { w: 0.9, at: [-2.6, 0, -1.6], ry: 0.2 }),
    model('vintage_oil_lamp', { h: 0.42, at: [-3.2, 1.1, 0] }), model('vintage_oil_lamp', { h: 0.42, at: [3.2, 1.1, 0] }), model('mantel_clock_01', { h: 0.35, at: [1.4, 1.1, -0.1] }),
    model('WoodenChair_01', { h: 0.95, at: [-w / 2 + 0.6, 0, 2.6], ry: PI / 2 }), model('WoodenChair_01', { h: 0.95, at: [-w / 2 + 0.6, 0, 3.3], ry: PI / 2 }), model('fancy_picture_frame_01', { h: 0.9, at: [-w / 2 + 0.12, 1.6, 1.5], ry: PI / 2 }));
  const led = []; for (const x of [-2.4, 0.3, 2.5]) { const b = book({ open: 1 }); b.scale.setScalar(1.6); b.position.set(x, 1.1, 0.05); scene.add(b); led.push(b); }
  const sign = flat(canvas(1024, 200, (x, w2, h2) => { x.fillStyle = '#1e2a20'; x.fillRect(0, 0, w2, h2); x.fillStyle = '#e8c868'; x.font = 'bold 92px Georgia, serif'; x.textAlign = 'center'; x.fillText('POYAIS LOAN OFFICE', w2 / 2, 135); }), 3.2, 0.62); sign.position.set(0, 3.0, -d / 2 + 0.55); scene.add(sign);
  for (const x of [-2.5, 2.5]) { const L = new THREE.PointLight(0xffd6a8, 5, 7); L.position.set(x, 2.8, 0.6); scene.add(L); }
  return { counterY: 1.1 };
}

// ---------- the brig: hull along x (bow +x), deck at y 1.6, two masts, square sails ----------
export function brig({ name = 'HONDURAS PACKET', sails = 1, seed = 2 } = {}) {
  const g = new THREE.Group(), hullM = std(0x2a2018, 0.7), stripe = std(0xd8c49a, 0.7), deckM = std(0xa07a52, 0.85), mast = std(0x5a3e28, 0.7), sailM = std(0xeee4cc, 0.95, { side: THREE.DoubleSide }), rope = new THREE.LineBasicMaterial({ color: 0x2a2018 });
  const L = 24, B = 6.4, D = 3.2;
  const sh = new THREE.Shape(); sh.moveTo(-L / 2, -B / 2 * 0.86); sh.quadraticCurveTo(L * 0.2, -B / 2 * 1.04, L / 2, 0); sh.quadraticCurveTo(L * 0.2, B / 2 * 1.04, -L / 2, B / 2 * 0.86); sh.closePath();
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.25, bevelSegments: 3, curveSegments: 24 }), hullM); hull.rotation.x = -PI / 2; hull.position.y = -1.6; hull.scale.set(1, 1, 1); hull.castShadow = hull.receiveShadow = true; g.add(hull);
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(sh, 24), deckM); deck.rotation.x = -PI / 2; deck.position.y = 1.62; deck.scale.set(0.97, 0.94, 1); deck.receiveShadow = true; g.add(deck);
  const st = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false, curveSegments: 24 }), stripe); st.rotation.x = -PI / 2; st.position.y = 0.9; st.scale.set(1.012, 1.02, 1); g.add(st);
  // rail
  const pts = sh.getSpacedPoints(80); for (let i = 0; i < pts.length; i += 4) g.add(cy(0.05, 0.05, 0.9, mast, [pts[i].x * 0.985, 2.05, -pts[i].y * 0.97], [0, 0, 0], 6));
  const railPts = pts.map(p => new THREE.Vector3(p.x * 0.985, 2.5, -p.y * 0.97)); const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts, true), 160, 0.06, 6, true), mast); g.add(rail);
  // name on the stern
  const nm = flat(canvas(1024, 160, (x, w, h) => { x.fillStyle = '#2a2018'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8d098'; x.font = 'bold 96px Georgia, serif'; x.textAlign = 'center'; x.fillText(name, w / 2, 115); }), 5.2, 0.8); nm.position.set(-L / 2 - 0.32, 1.25, 0); nm.rotation.y = -PI / 2; g.add(nm);
  const nm2 = nm.clone(); nm2.position.set(4, 1.25, B / 2 * 0.98 + 0.05); nm2.rotation.y = 0.06; nm2.scale.setScalar(0.6); g.add(nm2);
  // bowsprit, masts, yards, sails
  g.add(cy(0.12, 0.18, 8, mast, [L / 2 + 2.6, 3.2, 0], [0, 0, -PI / 2 + 0.25], 10));
  g.userData.sails = [];
  for (const [mx, mh] of [[4.2, 17], [-4.6, 18]]) {
    g.add(cy(0.18, 0.28, mh, mast, [mx, 1.6 + mh / 2, 0], [0, 0, 0], 12));
    for (const [k, yy, yw] of [[0, 6.2, 9], [1, 10.2, 7.6], [2, 13.6, 6]]) {
      g.add(cy(0.08, 0.1, yw, mast, [mx + 0.3, 1.6 + yy, 0], [PI / 2, 0, 0], 8));
      if (!sails) continue;
      const hgt = k === 0 ? 3.8 : k === 1 ? 3.3 : 2.8, geo = new THREE.PlaneGeometry(yw * 0.94, hgt, 10, 6), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (yw * 0.47), v = p.getY(i) / (hgt / 2); p.setZ(i, (1 - u * u) * (1 - v * v * 0.4) * 0.9); } geo.computeVertexNormals();
      const s = new THREE.Mesh(geo, sailM); s.rotation.y = PI / 2; s.position.set(mx + 0.45, 1.6 + yy - hgt / 2 - 0.1, 0); s.castShadow = true; g.add(s); g.userData.sails.push(s);
    }
    // shrouds
    for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(mx - 1 + i * 0.6, 2.4, sd * B / 2 * 0.95), new THREE.Vector3(mx, 1.6 + mh * 0.8, 0)]); g.add(new THREE.Line(geo, rope)); }
  }
  // stays
  for (const [a, b] of [[[L / 2 + 6, 4.6, 0], [4.2, 17, 0]], [[4.2, 17.5, 0], [-4.6, 18.5, 0]], [[-4.6, 18, 0], [-L / 2, 2.6, 0]]]) g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]), rope));
  // a red ensign at the stern
  const fl = flat(canvas(256, 128, (x, w, h) => { x.fillStyle = '#a01a1a'; x.fillRect(0, 0, w, h); x.fillStyle = '#1a2a6a'; x.fillRect(0, 0, w / 2, h / 2); x.strokeStyle = '#fff'; x.lineWidth = 10; x.beginPath(); x.moveTo(0, 0); x.lineTo(w / 2, h / 2); x.moveTo(w / 2, 0); x.lineTo(0, h / 2); x.moveTo(w / 4, 0); x.lineTo(w / 4, h / 2); x.moveTo(0, h / 4); x.lineTo(w / 2, h / 4); x.stroke(); }), 1.6, 0.8); fl.position.set(-L / 2 - 1.3, 4.4, 0); g.add(fl); g.userData.flag = fl;
  g.add(cy(0.04, 0.04, 2.6, mast, [-L / 2 - 0.4, 3.6, 0], [0, 0, 0.5], 6));
  // cargo and hatches
  g.add(bx(2.4, 0.4, 1.8, std(0x6a4a30, 0.8), [0.5, 1.8, 0]), bx(1.6, 0.6, 1.4, std(0x6a4a30, 0.8), [-7.5, 1.9, 0]));
  g.userData.update = t => { for (const s of g.userData.sails) s.scale.x = 1 + Math.sin(t * 1.3 + s.position.y) * 0.04; fl.rotation.y = Math.sin(t * 3.1) * 0.25; };
  return g;
}
// a ship riding the swell at (x, z): call each frame
export function ride(ship, t, { at = [0, 0, -40], amp = 0.35, roll = 0.05 } = {}) { ship.position.set(at[0], at[1] + waveH(at[0], at[2], t, amp) * 0.6, at[2]); ship.rotation.z = Math.sin(t * 0.9) * roll * 0.5; ship.rotation.x = Math.sin(t * 0.7 + 1) * roll; ship.userData.update?.(t); }

// ---------- the dock: plank pier along x at z 0..4 (top y 1.2), water toward -z and under it, crates, barrels, bollards, warehouses behind (+z) ----------
export function pier(scene, W, { seed = 6 } = {}) {
  const r = R(seed), wood = std(0x6a5038, 0.9), dark = std(0x3a2a1e, 0.9);
  lake(scene, { at: [0, 0, -40], size: 300, amp: 0.18, color: 0x3e5a64, seg: 110 });
  for (let i = 0; i < 70; i++) scene.add(bx(0.26, 0.08, 6, wood, [-18 + i * 0.52, 1.16, 2], [0, 0, (r() - 0.5) * 0.01], 0));
  for (let x = -18; x <= 18; x += 3) for (const z of [-0.8, 4.8]) scene.add(cy(0.16, 0.18, 3.4, dark, [x, -0.5, z], [0, 0, 0], 10));
  for (const x of [-9, 0, 9]) { scene.add(cy(0.18, 0.22, 0.5, std(0x222222, 0.5, { metalness: 0.5 }), [x, 1.45, -0.5], [0, 0, 0], 12)); }
  const crateM = std(0x8a6a44, 0.85); for (let i = 0; i < 9; i++) { const s = 0.6 + r() * 0.4; scene.add(bx(s, s, s, crateM, [-14 + r() * 8 + (i > 4 ? 18 : 0), 1.2 + s / 2, 2.5 + r() * 2.2], [0, r(), 0], 0.02)); }
  const bm = std(0x7a5634, 0.85); for (let i = 0; i < 6; i++) scene.add(cy(0.32, 0.32, 0.9, bm, [6 + r() * 6, 1.65, 3 + r() * 1.6], [0, 0, 0], 16));
  const wallM = W.surface('red_brick_03', { w: 50, h: 9, size: 3, tint: 0xb89a88 }); scene.add(bx(60, 9, 1, wallM, [0, 4.5, 11], [0, 0, 0], 0));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 8), W.surface('concrete_floor_02', { w: 80, h: 8, size: 3, tint: 0x8a8070 })); ground.rotation.x = -PI / 2; ground.position.set(0, 1.12, 7.5); scene.add(ground);
  for (let i = 0; i < 10; i++) { const wx = -22 + i * 5; scene.add(bx(1.2, 2.2, 0.1, std(0x24303a, 0.4), [wx, 5, 10.45], [0, 0, 0], 0)); }
  return { deckY: 1.2 };
}

// ---------- on board: a deck section 16 m long (x), rails at z = ±2.6, a mast at x = 2, the open sea around ----------
export function deckSet(scene, W, { storm = 0 } = {}) {
  const wood = W.surface('wood_floor_deck', { w: 16, h: 5.4, size: 1.2, tint: 0xa07a56 }), rail = std(0x5a3e28, 0.7);
  const d = new THREE.Mesh(new THREE.PlaneGeometry(16, 5.4), wood); d.rotation.x = -PI / 2; d.receiveShadow = true; scene.add(d);
  for (const s of [-1, 1]) { scene.add(bx(16, 0.9, 0.14, std(0x3a2a1c, 0.8), [0, 0.45, s * 2.7], [0, 0, 0], 0.02), bx(16, 0.08, 0.22, rail, [0, 0.95, s * 2.7], [0, 0, 0], 0.02)); }
  scene.add(cy(0.2, 0.26, 20, rail, [2, 10, 0], [0, 0, 0], 14), cy(0.09, 0.1, 9, rail, [2.3, 6.5, 0], [PI / 2, 0, 0], 8));
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 4, 8, 4), std(0xeee4cc, 0.95, { side: THREE.DoubleSide })); sail.rotation.y = PI / 2; sail.position.set(2.5, 4.4, 0); scene.add(sail);
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 8, 20), std(0xb09a6a, 0.9)); coil.rotation.x = PI / 2; coil.position.set(-3, 0.06, 2.1); scene.add(coil);
  for (const [x, z] of [[-5.5, -1.9], [5.6, 1.9], [-6.4, 1.6]]) scene.add(cy(0.3, 0.3, 0.85, std(0x7a5634, 0.85), [x, 0.43, z], [0, 0, 0], 14));
  scene.add(bx(1.2, 0.8, 0.9, std(0x8a6a44, 0.85), [6.5, 0.4, -1.7], [0, 0.2, 0], 0.02));
  const sea = lake(scene, { at: [0, -2.4, 0], size: 400, amp: storm ? 1.2 : 0.45, color: storm ? 0x34464e : 0x2f5d72, seg: 120 });
  const ropes = new THREE.LineBasicMaterial({ color: 0x2a2018 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0.8 + i * 0.6, 0.95, s * 2.7), new THREE.Vector3(2, 16, 0)]), ropes));
  return { sea, railZ: 2.7 };
}
// the deck's motion (whole scene group): a slow pitch and roll the camera does not share
export function sway(group, t, k = 1) { group.rotation.x = Math.sin(t * 0.8) * 0.025 * k; group.rotation.z = Math.sin(t * 0.55 + 1) * 0.018 * k; group.position.y = Math.sin(t * 0.8 + 0.4) * 0.08 * k; }

// ---------- the tropical coast ----------
const frondTex = (() => { let t = null; return () => t || (t = canvas(256, 512, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = '#3e5a1e'; x.lineWidth = 8; x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.stroke();
  for (let i = 0; i < 46; i++) { const y = 10 + i * 10.6, L = Math.sin((i / 46) * PI) * 118 + 8; x.strokeStyle = i % 3 ? '#4e7a26' : '#5f8c2e'; x.lineWidth = 7; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(w / 2, y); x.quadraticCurveTo(w / 2 + s * L * 0.6, y + 8, w / 2 + s * L, y + 26); x.stroke(); } } })); })();
export function palm({ h = 8, seed = 1, lean = 0.25 } = {}) {
  const g = new THREE.Group(), r = R(seed), bark = std(0x7a6450, 0.95);
  const pts = []; for (let i = 0; i <= 8; i++) { const v = i / 8; pts.push(new THREE.Vector3(Math.sin(v * 1.4) * lean * h * 0.4, v * h, 0)); }
  const curve = new THREE.CatmullRomCurve3(pts); const tr = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.17, 8), bark); tr.castShadow = true; g.add(tr);
  const top = pts[8], fm = new THREE.MeshStandardMaterial({ map: frondTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 });
  for (let i = 0; i < 11; i++) { const a = i / 11 * 2 * PI + r(), L = 3.4 + r() * 1.2, geo = new THREE.PlaneGeometry(1.7, L, 1, 6); geo.translate(0, L / 2, 0); const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k) / L; p.setZ(k, -y * y * 1.8); } geo.computeVertexNormals();
    const f = new THREE.Mesh(geo, fm); f.position.copy(top); f.rotation.set(0, a, 0); f.rotateX(-1.05 - r() * 0.35); f.castShadow = true; g.add(f); }
  for (let i = 0; i < 4; i++) g.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), std(0x5a4a22, 0.6)).translateX(top.x + Math.cos(i * 1.6) * 0.2).translateY(top.y - 0.25).translateZ(Math.sin(i * 1.6) * 0.2));
  g.userData.sway = t => { g.rotation.z = Math.sin(t * 0.7 + seed) * 0.012; };
  return g;
}
// big words that always fit their board: the plane is as wide as the text (h = letter height in metres)
export function bigWord(text, { h = 0.5, color = '#ffffff', stroke = '#1a1410', font = 'Arial Black, Arial', weight = 900 } = {}) {
  const px = 160, c = document.createElement('canvas'), x = c.getContext('2d'); x.font = `${weight} ${px}px ${font}`; const tw = Math.ceil(x.measureText(text).width) + 80;
  c.width = tw; c.height = Math.round(px * 1.4);
  const draw = s2 => { x.clearRect(0, 0, c.width, c.height); x.font = `${weight} ${px}px ${font}`; const k = Math.min(1, (tw - 80) / Math.max(1, x.measureText(s2).width)); x.font = `${weight} ${Math.floor(px * k)}px ${font}`;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 24; x.strokeStyle = stroke; x.strokeText(s2, tw / 2, c.height / 2 + 8); x.fillStyle = color; x.fillText(s2, tw / 2, c.height / 2 + 8); };
  draw(text);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(h * 1.4 * tw / c.height, h * 1.4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false }));
  m.renderOrder = 20; m.raycast = () => {}; m.userData.noShadow = true; m.userData.text = true; let last = text;
  m.userData.set = s2 => { if (s2 === last) return; last = s2; draw(s2); tex.needsUpdate = true; };
  return m;
}
// a leafy bush: a few rough, flat-shaded lumps in several greens with fronds sticking out
const lumpGeo = (() => { let g = null; return () => { if (g) return g; g = new THREE.IcosahedronGeometry(1, 2); const p = g.attributes.position, r = R(77); for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 0.78 + 0.3 * Math.abs(Math.sin(v.x * 4.1 + v.y * 3.3) * Math.cos(v.z * 3.7)) + r() * 0.08; p.setXYZ(i, v.x * k, v.y * k * 0.85, v.z * k); } g.computeVertexNormals(); return g; }; })();
const leafMats = (() => { let m = null; return () => m || (m = [0x2e4a1e, 0x3e5e24, 0x29421a, 0x4a6e2a, 0x355a26].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }))); })();
const frondMat = (() => { let m = null; return () => m || (m = new THREE.MeshStandardMaterial({ map: frondTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 })); })();
export function bush({ s = 1, seed = 1 } = {}) {
  const g = new THREE.Group(), r = R(seed), L = leafMats();
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(lumpGeo(), L[(seed + i) % 5]); const k = s * (0.45 + r() * 0.45); m.scale.set(k * 1.2, k, k); m.position.set((r() - 0.5) * s * 1.2, k * 0.6, (r() - 0.5) * s * 0.8); m.castShadow = m.receiveShadow = true; g.add(m); }
  for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.7 * s, 1.6 * s), frondMat()); f.position.set((r() - 0.5) * s, 0.5 * s, (r() - 0.5) * s); f.rotation.set(-0.9 + r() * 0.5, r() * 6.28, 0, 'YXZ'); f.translateY(0.8 * s); g.add(f); }
  return g;
}
// a broadleaf jungle tree: a tall trunk and a crown of lumps
export function tree({ h = 14, seed = 1 } = {}) { const g = new THREE.Group(), r = R(seed), L = leafMats(); g.add(cy(0.25, 0.45, h, std(0x5a4a3a, 0.95), [0, h / 2, 0], [0, 0, 0], 8));
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(lumpGeo(), L[i % 3 + 1]); const k = 2.2 + r() * 1.8; m.scale.set(k * 1.3, k * 0.8, k * 1.3); m.position.set((r() - 0.5) * 4, h + (r() - 0.3) * 2, (r() - 0.5) * 4); m.castShadow = true; g.add(m); } return g; }
// a jungle edge: palms, broadleaf trees and leafy undergrowth from z to z + 30 between x0 and x1 (the sea is toward -z)
export function jungle(scene, { z = 8, x0 = -60, x1 = 60, seed = 4, rainy = 0 } = {}) {
  const r = R(seed);
  const P = []; for (let i = 0; i < 40; i++) { const p = palm({ h: 6 + r() * 7, seed: i + seed, lean: (r() - 0.5) * 0.8 }); p.position.set(x0 + r() * (x1 - x0), 0, z - 1 + r() * 20); p.rotation.y = r() * 6.28; scene.add(p); P.push(p); }
  for (let i = 0; i < 26; i++) { const t2 = tree({ h: 10 + r() * 8, seed: i + 40 }); t2.position.set(x0 + r() * (x1 - x0), 0, z + 10 + r() * 22); scene.add(t2); }
  for (let i = 0; i < 120; i++) { const b = bush({ s: 0.8 + r() * 1.8, seed: i + 7 }); b.position.set(x0 + r() * (x1 - x0), 0, z + 0.5 + r() * 18 + (i % 3 ? 2 : 0)); b.rotation.y = r() * 6.28; scene.add(b); }
  const far = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), std(0x2a4420, 1)); far.scale.set(160, 26, 30); far.position.set(0, -4, z + 60); scene.add(far);
  tick(scene, t => P.forEach(p => p.userData.sway(t)));
  return P;
}
// a lean-to: four poles, a sloped roof of palm thatch, a crate and a blanket under it (faces -z, about 2.6 x 2 m)
export function shelter({ seed = 1 } = {}) {
  const g = new THREE.Group(), r = R(seed), pole = std(0x6a5440, 0.95), thatch = std(0x8a7a44, 1);
  for (const [x, z, h] of [[-1.3, -1, 1.9], [1.3, -1, 1.9], [-1.3, 1, 1.2], [1.3, 1, 1.2]]) g.add(cy(0.05, 0.06, h, pole, [x + (r() - 0.5) * 0.1, h / 2, z], [(r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08], 6));
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.4, 6, 6), thatch); roof.rotation.x = -PI / 2 + 0.33; roof.position.set(0, 1.58, 0); roof.castShadow = roof.receiveShadow = true; g.add(roof);
  const fm = new THREE.MeshStandardMaterial({ map: frondTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }); for (let i = 0; i < 9; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.6), fm); f.rotation.set(-PI / 2 + 0.33, 0, (r() - 0.5) * 0.3); f.position.set(-1.3 + i * 0.32, 1.62, 0); g.add(f); }
  g.add(bx(0.6, 0.45, 0.45, std(0x8a6a44, 0.85), [0.9, 0.23, 0.5], [0, 0.3, 0], 0.02));
  const bl = bx(1.7, 0.05, 0.8, std(0x7a6a5a, 1), [-0.3, 0.03, 0.2], [0, 0.1, 0], 0.02); g.add(bl);
  return g;
}
export function rowboat() { const g = new THREE.Group(), m = std(0x6a4a30, 0.8); const sh = new THREE.Shape(); sh.moveTo(-2.2, -0.7); sh.quadraticCurveTo(1, -0.85, 2.2, 0); sh.quadraticCurveTo(1, 0.85, -2.2, 0.7); sh.closePath();
  const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: false, curveSegments: 16 }), m); hull.rotation.x = -PI / 2; hull.position.y = -0.3; hull.castShadow = true; g.add(hull);
  const inner = new THREE.Mesh(new THREE.ShapeGeometry(sh), std(0x4a3420, 0.9)); inner.rotation.x = -PI / 2; inner.position.y = 0.0; inner.scale.set(0.92, 0.85, 1); g.add(inner);
  for (const x of [-0.8, 0.5]) g.add(bx(0.25, 0.04, 1.3, m, [x, 0.12, 0], [0, 0, 0], 0)); return g; }

// ---------- the city that never was: white and gold buildings on a hill, a domed palace, a busy harbour (the brochure's picture) ----------
export function paradise({ seed = 8 } = {}) {
  const g = new THREE.Group(), r = R(seed), white = std(0xf4ece0, 0.6), gold = std(0xe0b850, 0.3, { metalness: 0.8 }), roof = std(0xb0503a, 0.7);
  for (let i = 0; i < 46; i++) { const a = r() * PI - PI / 2, d = 4 + r() * 26, x = Math.sin(a) * d * 1.6, z = -Math.cos(a) * d * 0.6, w = 2 + r() * 3, h = 3 + r() * 7 + (26 - d) * 0.25;
    const b = bx(w, h, w * 0.9, white, [x, h / 2 + (26 - d) * 0.25, z - 6], [0, r(), 0], 0.05); b.castShadow = true; g.add(b); const rf = new THREE.Mesh(new THREE.ConeGeometry(w * 0.75, 1.4, 4), roof); rf.position.set(x, h + 0.7 + (26 - d) * 0.25, z - 6); rf.rotation.y = PI / 4; g.add(rf); }
  const pal = bx(10, 8, 8, white, [0, 10, -12], [0, 0, 0], 0.1); g.add(pal); const dome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 12, 0, 2 * PI, 0, PI / 2), gold); dome.position.set(0, 14, -12); g.add(dome);
  for (const x of [-5.5, 5.5]) { g.add(cy(0.8, 0.8, 14, white, [x, 13, -8], [0, 0, 0], 16)); const c = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3, 16), gold); c.position.set(x, 21.5, -8); g.add(c); }
  const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), std(0x6a8a3a, 1)); hill.scale.set(48, 7, 26); hill.position.set(0, -1, -14); g.add(hill);
  return g;
}

// ---------- chapter card: parchment, "CHAPTER n", the title in two lines at most ----------
export function chapterCard(num, title) {
  const tex = canvas(1600, 900, (x, w, h) => { parchment(x, w, h, '#ead8ae', R(num + 20));
    x.strokeStyle = '#4a2a14'; x.lineWidth = 10; x.strokeRect(50, 50, w - 100, h - 100); x.lineWidth = 3; x.strokeRect(78, 78, w - 156, h - 156);
    x.fillStyle = '#7a1e1e'; x.textAlign = 'center'; x.font = 'bold 70px Georgia, serif'; x.fillText(`CHAPTER ${num}`, w / 2, 300);
    x.fillStyle = '#2a1a0c'; x.font = 'bold 104px Georgia, serif'; const words = title.split(' '), lines = ['']; for (const wd of words) { const t2 = (lines[lines.length - 1] + ' ' + wd).trim(); if (x.measureText(t2).width > w - 260) lines.push(wd); else lines[lines.length - 1] = t2; }
    lines.forEach((l, i) => x.fillText(l, w / 2, 470 + i * 124 - (lines.length - 1) * 50));
    x.fillRect(w / 2 - 220, 700, 440, 4); });
  const m = flat(tex, 2.4, 1.35, 0.9); m.userData.text = true; return m;
}
