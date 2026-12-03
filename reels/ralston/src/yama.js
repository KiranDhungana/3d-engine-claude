// Props for reels/yamaguchi (1945 Japan): town(scene) a street of low wooden houses, mushroom(), blastLight(), shockRing(),
// debris(), steamTrain(), carriage(scene), office(scene), calendar(month, from, to), bandage(person), certificate(), signboard().
// Everything animated has set(t) / update(t) that depends only on t.
import * as THREE from 'three';
import { softBox } from './soft.js';
import { glowSprite } from './props.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const R = (s = 1) => { let a = s * 7919 + 13; return () => { a = (a * 16807 + 11) % 2147483647; return a / 2147483647; }; };
export const std = (color, roughness = 0.85, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...x });
export const bx = (w, h, d, m, p = [0, 0, 0], r = [0, 0, 0], e = 0.02) => { const o = new THREE.Mesh(e ? softBox(w, h, d, e) : new THREE.BoxGeometry(w, h, d), m); o.position.set(...p); o.rotation.set(...r); o.castShadow = o.receiveShadow = true; return o; };
export const cy = (a, b, h, m, p = [0, 0, 0], r = [0, 0, 0], s = 20) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, s), m); o.position.set(...p); o.rotation.set(...r); o.castShadow = o.receiveShadow = true; return o; };
const PI = Math.PI, clamp01 = x => Math.max(0, Math.min(1, x)), eo = x => 1 - (1 - clamp01(x)) ** 3;
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const ghost = o => { o.raycast = () => {}; o.userData.noShadow = true; o.castShadow = false; return o; };

// ---------- big words in the scene ----------
export function bigText(text, { h = 1, color = '#ffffff', stroke = '#1a1410', font = '900 150px Arial Black, Arial', top = false } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(h * 4, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: !top, toneMapped: false, side: THREE.DoubleSide, fog: false })); m.renderOrder = 20; ghost(m); let last = null;
  m.userData.text = true;
  m.userData.set = s => { if (s === last) return; last = s; x.clearRect(0, 0, 1024, 256); x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 26; x.strokeStyle = stroke; x.strokeText(s, 512, 136); x.fillStyle = color; x.fillText(s, 512, 136); tex.needsUpdate = true; }; m.userData.set(text); return m;
}
// a painted wooden signboard (station names): lines of text on planks, on two posts
export function signboard(lines = ['広島', 'HIROSHIMA'], { w = 1.6, h = 0.7, posts = 1.4 } = {}) {
  const g = new THREE.Group(), wood = std(0x5a3c22, 0.8);
  const tex = canvas(800, 350, (x, W, H) => { x.fillStyle = '#efe6cf'; x.fillRect(0, 0, W, H); x.strokeStyle = '#2a1c10'; x.lineWidth = 14; x.strokeRect(7, 7, W - 14, H - 14); x.fillStyle = '#1c140c'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '900 150px "Yu Gothic", "MS Gothic", sans-serif'; x.fillText(lines[0], W / 2, H * 0.38); if (lines[1]) { x.font = '900 78px Arial Black, Arial'; x.fillText(lines[1], W / 2, H * 0.8); } });
  const b = bx(w, h, 0.05, [wood, wood, wood, wood, std(0xffffff, 0.8, { map: tex }), wood], [0, posts + h / 2, 0], [0, 0, 0], 0); b.userData.text = true; g.add(b);
  for (const s of [-1, 1]) g.add(cy(0.04, 0.045, posts + h, wood, [s * (w / 2 - 0.12), (posts + h) / 2, -0.05]));
  return g;
}

// ---------- the town: low wooden houses with dark tiled roofs, poles and wires ----------
function roofGeo(w, d, h) { const g = new THREE.ConeGeometry(0.7072, 1, 4, 1); g.rotateY(PI / 4); g.translate(0, 0.5, 0); g.scale(w, h, d); return g; }
let _shoji = null; const shojiM = () => _shoji ||= std(0xffffff, 0.9, { map: canvas(128, 128, (x, w, h) => { x.fillStyle = '#e8dfc8'; x.fillRect(0, 0, w, h); x.strokeStyle = '#4a3222'; x.lineWidth = 5; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * w / 4, 0); x.lineTo(i * w / 4, h); x.stroke(); x.beginPath(); x.moveTo(0, i * h / 4); x.lineTo(w, i * h / 4); x.stroke(); } }) });
export function house({ w = 5, d = 4.4, h = 2.6, floors = 1, seed = 1 } = {}) {
  const r = R(seed), g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const plaster = std([0xd9ccb0, 0xcfc2a4, 0xe0d5bc][seed % 3], 0.95), wood = std([0x4a3222, 0x3c2a1c, 0x5a3e26][seed % 3], 0.8), tile = std(0x3a3d42, 0.6, { metalness: 0.1 });
  let y = 0; for (let f = 0; f < floors; f++) { const fw = w * (f ? 0.82 : 1), fd = d * (f ? 0.82 : 1);
    body.add(bx(fw, h, fd, plaster, [0, y + h / 2, 0], [0, 0, 0], 0.03));
    for (let i = 0; i <= 4; i++) body.add(bx(0.12, h, 0.06, wood, [-fw / 2 + i * fw / 4, y + h / 2, fd / 2 + 0.02], [0, 0, 0], 0));      // timber posts
    body.add(bx(fw, 0.14, 0.08, wood, [0, y + h - 0.1, fd / 2 + 0.03], [0, 0, 0], 0));
    for (let i = 0; i < 3; i++) { const lit = shojiM(); body.add(bx(fw / 4 - 0.3, h * 0.42, 0.04, lit, [-fw / 2 + (i + 0.5) * fw / 3 + 0.1, y + h * 0.55, fd / 2 + 0.05], [0, 0, 0], 0)); }
    if (f < floors - 1) body.add(new THREE.Mesh(roofGeo(fw + 0.9, fd + 0.9, 0.5), tile).translateY(y + h));
    y += h; }
  const roof = new THREE.Mesh(roofGeo(w * (floors > 1 ? 0.82 : 1) + 1.0, d * (floors > 1 ? 0.82 : 1) + 1.0, 1.5 + r() * 0.4), tile); roof.position.y = y; roof.castShadow = roof.receiveShadow = true; body.add(roof);
  g.roof = roof; g.body = body; g.height = y + 1.6;
  // set(k): 0 standing .. 1 flattened (it leans away from the blast, sinks, the roof slides off)
  g.set = (k, dir = 1) => { k = clamp01(k); body.rotation.z = -dir * 0.25 * k; body.scale.y = 1 - 0.78 * k * k; body.position.x = dir * 0.8 * k; roof.rotation.z = -dir * 0.6 * k; roof.position.x = dir * 1.6 * k; };
  body.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return g;
}
export function pole({ h = 7 } = {}) { const g = new THREE.Group(), m = std(0x3a2a1c, 0.85); g.add(cy(0.11, 0.14, h, m, [0, h / 2, 0])); for (const y of [h - 0.4, h - 1.0]) g.add(bx(1.6, 0.1, 0.1, m, [0, y, 0], [0, 0, 0], 0)); g.top = h - 0.4; return g; }
// a street along x: houses both sides (z = ±zs), poles and wires; returns { houses, poles }
export function town(scene, { x0 = -40, x1 = 40, zs = 6.5, seed = 3, far = true } = {}) {
  const r = R(seed), houses = [], poles = [];
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), std(0x8a7a62, 1, { map: canvas(512, 512, (x, w, h) => { x.fillStyle = '#8b7b63'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2400; i++) { const v = 110 + Math.random() * 40 | 0; x.fillStyle = `rgba(${v},${v - 14},${v - 34},0.35)`; x.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }) }));
  ground.material.map.wrapS = ground.material.map.wrapT = THREE.RepeatWrapping; ground.material.map.repeat.set(30, 30); ground.rotation.x = -PI / 2; ground.receiveShadow = true; scene.add(ground);
  for (const side of [-1, 1]) for (let x = x0; x < x1;) { const w = 4 + r() * 2.5, hs = house({ w, d: 4 + r(), h: 2.5 + r() * 0.4, floors: r() < 0.45 ? 2 : 1, seed: (seed * 7 + houses.length) | 0 }); hs.position.set(x + w / 2, 0, side * (zs + 2.4 + r() * 0.6)); hs.rotation.y = side > 0 ? PI : 0; scene.add(hs); houses.push(hs); x += w + 0.4 + r() * 1.2; }
  if (far) for (let i = 0; i < 46; i++) { const hs = house({ w: 5 + r() * 3, d: 5, h: 2.6, floors: r() < 0.4 ? 2 : 1, seed: 40 + i }); hs.position.set(-50 + r() * 100, 0, -(zs + 12 + r() * 30)); hs.rotation.y = r() * 0.3; scene.add(hs); houses.push(hs); }
  const wireM = new THREE.LineBasicMaterial({ color: 0x1c1a18 }), tops = [];
  for (let x = x0 + 3; x < x1; x += 9) { const p = pole(); p.position.set(x, 0, zs - 0.6); scene.add(p); poles.push(p); tops.push(V(x, p.top, zs - 0.6)); }
  for (let i = 0; i + 1 < tops.length; i++) for (const dx of [-0.6, 0.6]) { const a = tops[i].clone().add(V(0, 0, dx)), b = tops[i + 1].clone().add(V(0, 0, dx)), pts = []; for (let s = 0; s <= 12; s++) { const u = s / 12; pts.push(a.clone().lerp(b, u).add(V(0, -0.5 * Math.sin(u * PI), 0))); } scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireM)); }
  return { houses, poles, ground };
}
// distant hills (the ring round the city, or Nagasaki's harbour)
export function hills(scene, { at = [0, 0, -60], n = 7, color = 0x5d6b52, seed = 5, w = 120, h = 12 } = {}) { const r = R(seed), m = std(color, 1); for (let i = 0; i < n; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), m); s.scale.set(10 + r() * 14, h * (0.5 + r() * 0.6), 8 + r() * 6); s.position.set(at[0] - w / 2 + (i + r() * 0.5) * w / n, at[1], at[2] - r() * 8); scene.add(s); } }

// ---------- the explosion ----------
let _puff = null; const puffTex = () => _puff ||= canvas(128, 128, (x, w) => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
const puff = (color, op = 1) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex(), color, transparent: true, opacity: op, depthWrite: false, fog: false })); ghost(s); return s; };
// a mushroom cloud of soft puffs; set(u) with u = seconds since the burst (grows for ~6 s, then keeps rolling). Height H (metres) at full size.
export function mushroom({ H = 30, seed = 4 } = {}) {
  const g = new THREE.Group(), r = R(seed), cap = [], stem = [], skirt = [];
  const fire = glowSprite(0xfff2d0, 1); g.add(fire);
  for (let i = 0; i < 70; i++) { const s = puff(0xffffff); s.userData.a = r() * PI * 2; s.userData.r = 0.3 + r() * 0.75; s.userData.y = (r() - 0.4) * 0.5; s.userData.s = 0.5 + r() * 0.6; g.add(s); cap.push(s); }
  for (let i = 0; i < 40; i++) { const s = puff(0xffffff); s.userData.y = r(); s.userData.a = r() * PI * 2; s.userData.s = 0.6 + r() * 0.5; g.add(s); stem.push(s); }
  for (let i = 0; i < 30; i++) { const s = puff(0xffffff); s.userData.a = r() * PI * 2; s.userData.r = 0.6 + r() * 0.6; s.userData.s = 0.5 + r() * 0.5; g.add(s); skirt.push(s); }
  const col = new THREE.Color(), hot = new THREE.Color(0xffa54a), white = new THREE.Color(0xfff6e8), grey = new THREE.Color(0xb8aa98), dark = new THREE.Color(0x7a6a5a);
  g.set = u => { g.visible = u > 0; if (u <= 0) return; const k = eo(u / 6), top = H * (0.12 + 0.88 * k), cr = H * (0.1 + 0.3 * k), roll = u * 0.25, heat = Math.exp(-u * 1.1);
    fire.position.set(0, top * 0.95, 0); fire.scale.setScalar(H * 0.5 * heat + 0.01); fire.material.opacity = heat;
    for (const s of cap) { const d = s.userData, a = d.a + roll * (d.r > 0.6 ? 1 : -1); s.position.set(Math.cos(a) * cr * d.r, top + d.y * cr + Math.sin(a * 2 + roll) * cr * 0.08, Math.sin(a) * cr * d.r * 0.85); s.scale.setScalar(cr * d.s * 1.2);
      col.copy(white).lerp(grey, clamp01(d.r * 0.8 + d.y * 0.6)).lerp(hot, heat * (1 - d.r * 0.5)); s.material.color.copy(col); s.material.opacity = 0.9; }
    for (const s of stem) { const d = s.userData, y = d.y * top * 0.9, w = H * (0.035 + 0.05 * k) * (1 + (1 - d.y) * 0.8); s.position.set(Math.cos(d.a + roll) * w * 0.3, y, Math.sin(d.a + roll) * w * 0.3); s.scale.setScalar(w * d.s * 2.2);
      col.copy(grey).lerp(dark, 1 - d.y).lerp(hot, heat * 0.8); s.material.color.copy(col); s.material.opacity = 0.85 * clamp01(top * d.y > 0 ? 1 : 0); }
    for (const s of skirt) { const d = s.userData, rr = H * 0.6 * eo(u / 4) * d.r; s.position.set(Math.cos(d.a) * rr, H * 0.03, Math.sin(d.a) * rr); s.scale.setScalar(H * 0.12 * d.s * (0.4 + k)); col.copy(grey).lerp(dark, 0.4); s.material.color.copy(col); s.material.opacity = 0.75 * clamp01(u * 2); } };
  g.set(0); return g;
}
// the flash: a sun-bright point at `at`, plus a light that floods the scene; returns { glow, light, set(u) } (u seconds since the burst)
export function blastLight(scene, { at = [0, 30, -60], power = 1, size = 40 } = {}) {
  const glow = glowSprite(0xffffff, size); glow.position.set(...at); ghost(glow); scene.add(glow);
  const light = new THREE.DirectionalLight(0xfff4e0, 0); light.position.set(...at); light.target.position.set(0, 0, 0); scene.add(light, light.target);
  const set = u => { const a = u < 0 ? 0 : (u < 0.08 ? u / 0.08 : Math.exp(-(u - 0.08) * 1.6)); glow.visible = u > 0; glow.scale.setScalar(size * (0.4 + a)); glow.material.opacity = Math.min(1, a * 1.4); light.intensity = 9 * a * power; return a; };
  set(-1); return { glow, light, set };
}
// a ring of dust racing out along the ground from `at` at `speed` m/s; set(u)
export function shockRing(scene, { at = [0, 0, -60], speed = 22, n = 90, seed = 6, color = 0xb9a68a, size = 7 } = {}) {
  const g = new THREE.Group(), r = R(seed), P = []; g.position.set(...at); scene.add(g);
  for (let i = 0; i < n; i++) { const s = puff(color, 0); s.userData.a = (i / n) * PI * 2 + r() * 0.1; s.userData.j = r(); g.add(s); P.push(s); }
  g.set = u => { g.visible = u > 0; const rad = Math.max(0, u) * speed; for (const s of P) { const d = s.userData, rr = rad * (0.92 + d.j * 0.1); s.position.set(Math.cos(d.a) * rr, size * (0.25 + d.j * 0.35), Math.sin(d.a) * rr); s.scale.setScalar(size * (0.8 + d.j * 0.6) * (0.4 + Math.min(1, u * 0.5))); s.material.opacity = 0.85 * clamp01(u * 3); } };
  g.set(0); return g;
}
// flying bits (tiles, planks, paper) blown along `dir` from a box of starting points; set(u)
export function debris(scene, { box = [-6, 0.2, -6, 6, 4, 2], n = 60, dir = [1, 0.15, 0.4], speed = 12, seed = 7, papers = 0.4 } = {}) {
  const r = R(seed), D = []; const mats = [std(0x3a3d42, 0.6), std(0x6a4a2e, 0.8), std(0xe8e0c8, 0.9, { side: THREE.DoubleSide })]; const dv = V(...dir).normalize();
  for (let i = 0; i < n; i++) { const kind = r() < papers ? 2 : (r() < 0.5 ? 0 : 1), m = kind === 2 ? new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.3), mats[2]) : bx(kind ? 0.5 : 0.28, 0.04, kind ? 0.1 : 0.22, mats[kind], [0, 0, 0], [0, 0, 0], 0);
    m.userData.p0 = V(box[0] + r() * (box[3] - box[0]), box[1] + r() * (box[4] - box[1]), box[2] + r() * (box[5] - box[2])); m.userData.v = dv.clone().multiplyScalar(speed * (0.5 + r())).add(V((r() - 0.5) * 3, r() * 3, (r() - 0.5) * 3)); m.userData.w = V(r() * 9, r() * 9, r() * 9); m.userData.kind = kind; m.castShadow = true; scene.add(m); D.push(m); }
  return { set: u => { for (const m of D) { const d = m.userData; m.visible = u > 0; if (u <= 0) continue; const g = d.kind === 2 ? -1.2 : -6; m.position.copy(d.p0).addScaledVector(d.v, u); m.position.y = Math.max(0.03, m.position.y + 0.5 * g * u * u + (d.kind === 2 ? Math.sin(u * 5 + d.w.x) * 0.3 : 0)); m.rotation.set(d.w.x * u, d.w.y * u, d.w.z * u); } } };
}
// a drifting wall of dust (sprites) that blows in from `from` towards `to`; set(u)
export function dustWall(scene, { from = [-30, 0, 0], to = [30, 0, 0], w = 20, h = 6, n = 60, seed = 8, color = 0xa8957a, speed = 14 } = {}) {
  const r = R(seed), P = [], a = V(...from), dir = V(...to).sub(a).normalize(), side = V(-dir.z, 0, dir.x);
  for (let i = 0; i < n; i++) { const s = puff(color, 0); s.userData.o = side.clone().multiplyScalar((r() - 0.5) * w).add(V(0, r() * h, 0)); s.userData.lag = r() * 3; s.userData.s = 2 + r() * 3; scene.add(s); P.push(s); }
  return { set: u => { for (const s of P) { const d = s.userData, uu = u - d.lag * 0.3; s.visible = uu > 0; if (uu <= 0) continue; s.position.copy(a).addScaledVector(dir, uu * speed).add(d.o); s.scale.setScalar(d.s * (1 + uu * 0.3)); s.material.opacity = 0.7 * clamp01(uu * 2); } } };
}

// ---------- the train ----------
export function steamTrain({ cars = 3, seed = 9 } = {}) {
  const g = new THREE.Group(), blk = std(0x1c1c1e, 0.45, { metalness: 0.5 }), red = std(0x6a1e16, 0.6), car = std(0x4a2a1c, 0.7), lit = std(0xffe2a8, 0.6, { emissive: 0xffc070, emissiveIntensity: 1.2 }), roofM = std(0x2a2826, 0.7);
  const L = new THREE.Group(); g.add(L); L.add(cy(0.75, 0.75, 6, blk, [0, 1.75, 0], [0, 0, PI / 2]), bx(2.2, 2.5, 2.3, blk, [-3.6, 1.9, 0]), bx(2.6, 0.25, 2.6, blk, [-3.6, 3.2, 0]), cy(0.28, 0.36, 1.0, blk, [2.3, 2.9, 0]), bx(7.5, 0.35, 2.3, red, [-0.7, 0.75, 0], [0, 0, 0], 0));
  const wheels = []; for (const x of [-2.4, -0.6, 1.2, 2.6]) for (const z of [-1.05, 1.05]) { const w = cy(0.55, 0.55, 0.14, red, [x, 0.55, z], [PI / 2, 0, 0]); L.add(w); wheels.push(w); }
  for (let i = 0; i < cars; i++) { const c = new THREE.Group(), x = -6.8 - i * 9.2; c.position.x = x; c.add(bx(8.6, 2.6, 2.7, car, [0, 1.9, 0]), bx(8.8, 0.25, 2.9, roofM, [0, 3.3, 0]));
    for (let k = 0; k < 7; k++) for (const z of [-1.37, 1.37]) c.add(bx(0.7, 0.75, 0.03, lit, [-3.5 + k * 1.17, 2.25, z], [0, 0, 0], 0));
    for (const xx of [-3, 3]) for (const z of [-1.0, 1.0]) { const w = cy(0.45, 0.45, 0.12, blk, [xx, 0.45, z], [PI / 2, 0, 0]); c.add(w); wheels.push(w); } g.add(c); }
  const r = R(seed), smoke = []; for (let i = 0; i < 26; i++) { const s = puff(0xd8d2c8, 0); s.userData.k = i / 26; s.userData.j = r(); g.add(s); smoke.push(s); }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  g.set = (t, speed = 8) => { for (const w of wheels) w.rotation.y = -t * speed / 0.5; for (const s of smoke) { const d = s.userData, age = (t * 0.6 + d.k) % 1; s.position.set(2.3 - age * speed * 1.6, 3.4 + age * 3 + d.j * 0.5, (d.j - 0.5) * age * 2); s.scale.setScalar(0.8 + age * 4); s.material.opacity = 0.75 * (1 - age); } };
  g.set(0); return g;
}
export function rails(scene, { len = 200, z = 0 } = {}) { const m = std(0x5a5650, 0.4, { metalness: 0.7 }), sl = std(0x3a2a1e, 0.9), g = new THREE.Group(); for (const s of [-0.72, 0.72]) g.add(bx(len, 0.12, 0.08, m, [0, 0.12, z + s], [0, 0, 0], 0)); for (let x = -len / 2; x < len / 2; x += 0.9) g.add(bx(0.22, 0.08, 2.1, sl, [x, 0.04, z], [0, 0, 0], 0)); scene.add(g); return g; }
// the inside of a carriage: x along the train, the hero's window at z = -1.2 (looking out to -z). Countryside slides past (offset by t).
export function carriage(scene) {
  const g = new THREE.Group(), wood = std(0x6a4426, 0.6), dark = std(0x3a2618, 0.7), seat = std(0x2c4a3a, 0.9), metal = std(0x8a8270, 0.4, { metalness: 0.6 }); scene.add(g);
  g.add(bx(10, 0.1, 2.6, std(0x4a3a2c, 0.9), [0, -0.05, 0]), bx(10, 0.1, 2.6, std(0xd8cfb8, 0.9), [0, 2.45, 0]), bx(10, 2.5, 0.1, wood, [0, 1.25, 1.3]));
  // window wall with openings (x = -2.4, -0.8, 0.8, 2.4)
  g.add(bx(10, 0.85, 0.1, wood, [0, 0.42, -1.3]), bx(10, 0.85, 0.1, wood, [0, 2.07, -1.3])); for (let x = -5; x <= 5; x += 1.6) g.add(bx(0.62, 0.8, 0.1, wood, [x, 1.25, -1.3]));
  const land = canvas(2048, 512, (x, w, h) => { const sk = x.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#e9a868'); sk.addColorStop(0.5, '#f2c890'); sk.addColorStop(1, '#c7a070'); x.fillStyle = sk; x.fillRect(0, 0, w, h);
    for (let L = 0; L < 3; L++) { x.fillStyle = ['#8a7a6a', '#6a6a4a', '#4a5a34'][L]; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= 64; i++) x.lineTo(i * w / 64, h * (0.42 + L * 0.14) - Math.sin(i * (0.7 + L * 0.5) + L) * 40 - Math.sin(i * 0.23 + L * 2) * 30); x.lineTo(w, h); x.fill(); }
    x.fillStyle = '#3a4a2a'; for (let i = 0; i < 40; i++) { const px = (i * 53) % w, py = h * 0.78; x.fillRect(px, py - 50, 6, 50); x.beginPath(); x.arc(px + 3, py - 60, 22, 0, PI * 2); x.fill(); } });
  land.wrapS = THREE.RepeatWrapping; land.repeat.set(1.5, 1);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), new THREE.MeshBasicMaterial({ map: land, fog: false, toneMapped: false })); view.position.set(0, 1.3, -2.6); view.material.color.setScalar(0.85); g.add(view); ghost(view);
  for (const c of [-2.4, 0.8, 3.6]) for (const f of [-1, 1]) { const s = new THREE.Group(); s.add(bx(0.5, 0.1, 1.1, seat, [0, 0.46, 0]), bx(0.1, 0.62, 1.1, seat, [-0.24, 0.82, 0]), bx(0.46, 0.42, 1.0, dark, [0, 0.2, 0])); s.position.set(c + f * 0.62 * -1, 0, -0.62); s.rotation.y = f > 0 ? 0 : PI; g.add(s); }
  g.add(bx(10, 0.04, 0.4, metal, [0, 2.0, -1.05], [0, 0, 0], 0)); for (let x = -4.5; x <= 4.5; x += 1.5) g.add(cy(0.012, 0.012, 0.42, metal, [x, 2.2, -1.05]));
  const bag = bx(0.5, 0.25, 0.3, std(0x5a3a22, 0.7), [-1.4, 2.16, -1.05]); g.add(bag);
  return { group: g, update: t => { land.offset.x = t * 0.07; } };
}

// ---------- the office in Nagasaki (x -3.5..3.5, z -3..3, window on the back wall at x 1.2) ----------
export function office(scene, { harbour = null } = {}) {
  const g = new THREE.Group(), wall = std(0xd6cbb2, 0.92), wood = std(0x5a3c24, 0.7), floor = std(0x6a4a30, 0.75); scene.add(g);
  g.add(bx(7, 0.1, 6, floor, [0, -0.05, 0]), bx(7, 0.1, 6, std(0xe8e0cc, 0.95), [0, 3.05, 0]), bx(0.1, 3.1, 6, wall, [-3.5, 1.55, 0]), bx(0.1, 3.1, 6, wall, [3.5, 1.55, 0]));
  // back wall with a window opening 2.2 x 1.5 centred at x 1.2, y 1.75
  g.add(bx(7, 1.0, 0.12, wall, [0, 0.5, -3]), bx(7, 0.6, 0.12, wall, [0, 2.8, -3]), bx(2.4, 1.5, 0.12, wall, [-2.3, 1.75, -3]), bx(2.4, 1.5, 0.12, wall, [3.5 - 1.15, 1.75, -3]));
  g.add(bx(7, 0.2, 0.06, wood, [0, 0.1, -2.92], [0, 0, 0], 0));
  const frame = new THREE.Group(); frame.position.set(1.2, 1.75, -3); g.add(frame); for (const x of [-1.1, 0, 1.1]) frame.add(bx(0.06, 1.5, 0.1, wood, [x, 0, 0], [0, 0, 0], 0)); for (const y of [-0.75, 0, 0.75]) frame.add(bx(2.26, 0.06, 0.1, wood, [0, y, 0], [0, 0, 0], 0));
  const panes = []; for (const x of [-0.55, 0.55]) for (const y of [-0.375, 0.375]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.69), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.0, transparent: true, opacity: 0.12 })); p.position.set(x, y, 0.01); frame.add(p); ghost(p); panes.push(p); }
  // the harbour painted on a backdrop behind the window
  const view = canvas(1400, 900, (x, w, h) => { const s = x.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#9cc4e4'); s.addColorStop(0.6, '#d8e6ee'); s.addColorStop(1, '#a8b8c0'); x.fillStyle = s; x.fillRect(0, 0, w, h);
    x.fillStyle = '#6a8a6a'; x.beginPath(); x.moveTo(0, h * 0.55); for (let i = 0; i <= 40; i++) x.lineTo(i * w / 40, h * 0.5 - Math.sin(i * 0.4) * 60 - Math.sin(i * 0.17) * 50); x.lineTo(w, h); x.lineTo(0, h); x.fill();
    x.fillStyle = '#5a7a8a'; x.fillRect(0, h * 0.68, w, h * 0.32); x.fillStyle = '#3a3a3e'; for (let i = 0; i < 6; i++) { const cx = 120 + i * 230; x.fillRect(cx, h * 0.38, 14, h * 0.3); x.fillRect(cx - 80, h * 0.38, 180, 12); }
    x.fillStyle = '#4a4440'; for (let i = 0; i < 4; i++) x.fillRect(200 + i * 300, h * 0.63, 200, 40); });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.8), new THREE.MeshBasicMaterial({ map: view, fog: false, toneMapped: false })); back.position.set(1.2, 1.9, -6); ghost(back); g.add(back);
  // desk, chairs, drawing board, shelves, a lamp, papers
  const desk = new THREE.Group(); desk.position.set(-0.2, 0, -0.6); g.add(desk); desk.add(bx(1.8, 0.06, 0.9, wood, [0, 0.76, 0]), bx(0.5, 0.72, 0.85, wood, [-0.62, 0.37, 0]), bx(0.06, 0.72, 0.85, wood, [0.86, 0.37, 0]));
  const blue = canvas(800, 560, (x, w, h) => { x.fillStyle = '#21487a'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(220,235,255,0.85)'; x.lineWidth = 3; x.strokeRect(20, 20, w - 40, h - 40); x.beginPath(); x.moveTo(80, 330); x.lineTo(160, 400); x.lineTo(640, 400); x.lineTo(720, 300); x.lineTo(600, 300); x.lineTo(560, 240); x.lineTo(400, 240); x.lineTo(380, 300); x.lineTo(80, 330); x.stroke(); for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(140 + i * 60, 330); x.lineTo(140 + i * 60, 400); x.stroke(); } x.font = 'bold 30px Arial'; x.fillStyle = 'rgba(220,235,255,0.9)'; x.fillText('TANKER  No. 7', 60, 500); x.fillText('1 : 200', 600, 500); });
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.56), std(0xffffff, 0.8, { map: blue })); plan.rotation.x = -PI / 2; plan.rotation.z = 0.08; plan.position.set(0.15, 0.795, 0.02); plan.receiveShadow = true; desk.add(plan); g.plan = plan;
  const papers = []; for (let i = 0; i < 14; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), std(0xf2ecd8, 0.9, { side: THREE.DoubleSide })); p.rotation.x = -PI / 2; p.rotation.z = i * 0.7; p.position.set(-0.55 + (i % 5) * 0.12, 0.792 + i * 0.001, -0.2 + ((i * 7) % 5) * 0.08); desk.add(p); papers.push(p); }
  const lamp = new THREE.Group(); lamp.position.set(-0.7, 0.79, -0.3); desk.add(lamp); lamp.add(cy(0.08, 0.09, 0.03, std(0x2a4a32, 0.5)), cy(0.012, 0.012, 0.38, metal(), [0, 0.2, 0]), cy(0.05, 0.13, 0.12, std(0x2a4a32, 0.5, { side: THREE.DoubleSide }), [0.06, 0.4, 0], [0, 0, -0.5]));
  for (const [x, z, ry] of [[-0.2, 0.15, PI], [1.15, -0.5, -PI / 2]]) { const c = new THREE.Group(); c.add(bx(0.44, 0.04, 0.42, wood, [0, 0.46, 0]), bx(0.44, 0.5, 0.04, wood, [0, 0.72, -0.2])); for (const a of [-0.19, 0.19]) for (const b of [-0.18, 0.18]) c.add(bx(0.04, 0.46, 0.04, wood, [a, 0.23, b], [0, 0, 0], 0)); c.position.set(x, 0, z); c.rotation.y = ry; g.add(c); }
  const shelf = new THREE.Group(); shelf.position.set(-3.2, 0, -1.2); shelf.rotation.y = PI / 2; g.add(shelf); shelf.add(bx(1.6, 2.2, 0.4, wood, [0, 1.1, 0])); const r = R(11); for (let s = 0; s < 4; s++) for (let i = 0; i < 9; i++) shelf.add(bx(0.06 + r() * 0.05, 0.3 + r() * 0.12, 0.28, std([0x7a2a22, 0x2a3a5a, 0x5a5a3a, 0xc8b890][i % 4], 0.8), [-0.7 + i * 0.16, 0.25 + s * 0.52, 0.06], [0, 0, (r() - 0.5) * 0.1], 0));
  const board = bx(1.3, 0.9, 0.04, std(0xffffff, 0.8, { map: blue }), [-1.6, 1.75, -2.92]); g.add(board);
  g.traverse(o => { if (o.isMesh && !o.userData.noShadow) { o.castShadow = true; o.receiveShadow = true; } });
  return { group: g, desk, papers, panes, back, frame, plan };
}
const metal = () => std(0x8a8a86, 0.35, { metalness: 0.7 });

// a tear-off wall calendar: big day numbers; set(k) with k = how many pages are gone (fractional = a page flying off)
export function calendar({ month = 'AUGUST 1945', from = 6, to = 9 } = {}) {
  const g = new THREE.Group(); g.add(bx(0.62, 0.78, 0.05, std(0x2a3a5a, 0.7), [0, 0, -0.03]));
  const pg = n => canvas(300, 360, (x, w, h) => { x.fillStyle = '#f6f1e2'; x.fillRect(0, 0, w, h); x.fillStyle = '#b8281e'; x.fillRect(0, 0, w, 72); x.fillStyle = '#fff'; x.font = 'bold 40px Arial'; x.textAlign = 'center'; x.fillText(month, w / 2, 50); x.fillStyle = '#1c1812'; x.font = '900 210px Arial Black, Arial'; x.textBaseline = 'middle'; x.fillText(String(n), w / 2, 222); }), P = [];
  for (let i = 0; i <= to - from; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.68, 8, 8), std(0xffffff, 0.9, { map: pg(from + i), side: THREE.DoubleSide })); m.castShadow = true; m.userData.text = true; g.add(m); P.push(m); }
  g.add(bx(0.62, 0.06, 0.08, std(0x2a2422, 0.5), [0, 0.37, 0.0]));
  g.set = k => P.forEach((m, i) => { const d = k - i; if (d <= 0 || i === P.length - 1) { m.position.set(0, 0, 0.012 - i * 0.0018); m.rotation.set(0, 0, 0); m.visible = true; } else { const u = Math.min(d, 1) * 2.6, s = (i % 2 ? 1 : -1); m.position.set(s * 0.28 * u * u * 0.6, u * 0.28 - u * u * 0.28, 0.06 + u * 0.55); m.rotation.set(-u * 1.3, s * u * 0.7, s * u * 0.9); m.visible = d < 1; } });
  g.set(0); return g;
}

// bandages: a wrap round the forehead and one round the left forearm (white cloth with soft bands)
export function bandage(s, { head = true, arm = true, neck = false } = {}) {
  const tex = canvas(256, 64, (x, w, h) => { x.fillStyle = '#f1ede4'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(150,140,120,0.45)'; x.lineWidth = 3; for (let i = -4; i < 20; i++) { x.beginPath(); x.moveTo(i * 18, 0); x.lineTo(i * 18 + 30, h); x.stroke(); } });
  tex.wrapS = THREE.RepeatWrapping; const m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: 0.95 }); const out = [];
  if (head) { const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.196, 0.075, 36, 1, true), m); hb.material.side = THREE.DoubleSide; hb.position.set(0, 0.235, 0.0); hb.rotation.x = -0.24; hb.castShadow = true; s.j.head.add(hb); out.push(hb); }
  if (arm && s.j.lEl) { for (let i = 0; i < 3; i++) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.056, 0.07, 20), m); a.position.set(0, -0.09 - i * 0.06, 0); a.rotation.z = (i - 1) * 0.12; a.castShadow = true; s.j.lEl.add(a); out.push(a); } }
  if (neck) { const n = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.06, 28, 1, true), m); n.material.side = THREE.DoubleSide; n.position.set(0, 0.06, 0.01); s.j.neck.add(n); out.push(n); }
  return out;
}
// a certificate with a red seal that stamps down: set(k) 0..1
export function certificate() {
  const g = new THREE.Group(), tex = canvas(600, 800, (x, w, h) => { x.fillStyle = '#f4eedc'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8a6a3a'; x.lineWidth = 10; x.strokeRect(24, 24, w - 48, h - 48); x.fillStyle = '#2a2018'; x.textAlign = 'center'; x.font = '900 60px "Yu Gothic", sans-serif'; x.fillText('二重被爆', w / 2, 140); x.font = 'bold 34px Arial'; x.fillText('SURVIVOR OF', w / 2, 230); x.font = '900 46px Arial Black, Arial'; x.fillText('HIROSHIMA', w / 2, 300); x.font = 'bold 34px Arial'; x.fillText('AND', w / 2, 350); x.font = '900 46px Arial Black, Arial'; x.fillText('NAGASAKI', w / 2, 410); x.fillStyle = 'rgba(40,30,20,0.35)'; for (let i = 0; i < 5; i++) x.fillRect(90, 470 + i * 34, w - 180, 6); });
  const p = bx(0.6, 0.8, 0.004, [0, 0, 0, 0, std(0xc8c0b0, 0.85, { map: tex }), std(0xf4eedc, 0.85)].map(m => m || std(0xf4eedc, 0.85)), [0, 0, 0], [0, 0, 0], 0); p.userData.text = true; g.add(p);
  const seal = new THREE.Mesh(new THREE.CircleGeometry(0.09, 40), new THREE.MeshStandardMaterial({ color: 0xc0281e, roughness: 0.6, transparent: true, map: canvas(128, 128, (x, w) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, w); x.strokeStyle = '#000'; x.lineWidth = 8; x.beginPath(); x.arc(64, 64, 52, 0, PI * 2); x.stroke(); x.font = '900 46px "Yu Gothic", sans-serif'; x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('認定', 64, 66); }) }));
  seal.material.map = null; seal.position.set(0.15, -0.26, 0.004); g.add(seal); g.seal = seal;
  g.set = k => { seal.visible = k > 0; seal.scale.setScalar(1 + 1.5 * (1 - eo(k * 3))); seal.material.opacity = clamp01(k * 4); };
  g.set(0); return g;
}
