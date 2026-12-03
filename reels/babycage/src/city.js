// A 1900s city street kit: brick buildings, a cobbled street with sidewalks and lamps, an elevated railway,
// a riveted storage tank that can burst, a syrup (or mud, or flood) wave and pool, a horse, a wagon, hats and debris.
//   const C = cityStreet(scene, { tank: true }); C.tank.burst(k); const w = syrupWave(); w.update(front, H, t);
// The street runs along z (camera usually looks down -z); x from -5 to 5 is road, sidewalks to +/-7.5, buildings beyond.
import * as THREE from 'three';
import { makeStick } from './stick.js';
import { softBox } from './soft.js';

const R = seed => { let a = seed * 9301 + 49297; return () => { a = (a * 16807) % 2147483647; return (a - 1) / 2147483646; }; };
const std = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
export const shadowAll = o => { o.traverse(c => { if (c.isMesh && !c.userData.noShadow) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
const box = (w, h, d, mat, p = [0, 0, 0], r = [0, 0, 0]) => { const m = new THREE.Mesh(softBox(w, h, d), mat); m.position.set(...p); m.rotation.set(...r); return m; };
const cyl = (r0, r1, h, mat, p = [0, 0, 0], seg = 16) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat); m.position.set(...p); return m; };

// ---------- canvas textures ----------
const _tex = {};
function canvasTex(key, size, draw) {
  if (_tex[key]) return _tex[key];
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return (_tex[key] = t);
}
const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
export function brickTex(color = '#8a3b2a', seed = 1) {
  return canvasTex('brick' + color + seed, 256, (g, S) => {
    const r = R(seed); g.fillStyle = '#b9ab98'; g.fillRect(0, 0, S, S);
    const rows = 16, bw = 32, bh = S / rows;
    for (let y = 0; y < rows; y++) for (let x = -1; x < S / bw + 1; x++) {
      g.fillStyle = shade(color, 0.78 + r() * 0.4);
      g.fillRect(x * bw + (y % 2) * bw / 2 + 1.5, y * bh + 1.5, bw - 3, bh - 3);
    }
  });
}
export function cobbleTex() {
  return canvasTex('cobble', 256, (g, S) => {
    const r = R(5); g.fillStyle = '#4a4744'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 11; x++) {
      const v = 95 + r() * 45 | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 8})`;
      g.beginPath(); g.ellipse(x * 24 + (y % 2) * 12 + 2, y * 16 + 8, 10.5, 7, 0, 0, Math.PI * 2); g.fill();
    }
  });
}
export function plateTex() {
  return canvasTex('plate', 512, (g, S) => {
    const r = R(9); g.fillStyle = '#e4e4e2'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(120,90,60,${0.03 + r() * 0.05})`; g.fillRect(r() * S, 0, 2 + r() * 10, S); } // faint streaks
    g.fillStyle = 'rgba(60,60,60,0.55)';
    for (let y = 0; y < 4; y++) { g.fillRect(0, y * S / 4, S, 3); for (let x = 0; x < 32; x++) { g.beginPath(); g.arc(x * 16 + 8, y * S / 4 + 9, 2.6, 0, 7); g.fill(); g.beginPath(); g.arc(x * 16 + 8, y * S / 4 - 7 + (y ? 0 : S), 2.6, 0, 7); g.fill(); } }
    g.fillRect(S - 3, 0, 3, S); for (let y = 0; y < 32; y++) { g.beginPath(); g.arc(S - 10, y * 16 + 8, 2.6, 0, 7); g.fill(); }
  });
}

// ---------- materials ----------
let M = null;
export function cityMats() {
  if (M) return M;
  M = {
    trim: std(0xe6dccb, 0.8), glass: std(0x1c2530, 0.12, { metalness: 0.4 }), frame: std(0x2c3a33, 0.6),
    sign: [std(0x1f3d2c, 0.6), std(0x5a1f1a, 0.6), std(0x1d2a48, 0.6), std(0x3a2a1a, 0.6)],
    awn: [std(0x7a2a24, 0.9, { side: THREE.DoubleSide }), std(0x2b5a3a, 0.9, { side: THREE.DoubleSide }), std(0xc8b48a, 0.9, { side: THREE.DoubleSide })],
    iron: std(0x2e3134, 0.55, { metalness: 0.6 }), ironDark: std(0x1b1d1f, 0.6, { metalness: 0.5 }), lamp: std(0xfff1c8, 0.3, { emissive: 0xffd890, emissiveIntensity: 0.4 }),
    side: std(0x9a958c, 0.95), curb: std(0x7d7972, 0.9), wood: std(0x8a6440, 0.85), woodDark: std(0x5a3d26, 0.9),
    road: new THREE.MeshStandardMaterial({ map: (() => { const t = cobbleTex().clone(); t.needsUpdate = true; t.repeat.set(4, 60); return t; })(), roughness: 0.92 }),
    dirt: std(0x8d8274, 1), tank: new THREE.MeshStandardMaterial({ map: plateTex(), color: 0x6f7377, roughness: 0.55, metalness: 0.45, side: THREE.DoubleSide }),
    syrup: new THREE.MeshPhysicalMaterial({ color: 0x3b1705, roughness: 0.13, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide }),
    syrupThin: new THREE.MeshPhysicalMaterial({ color: 0x4a1d07, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
    // flat syrup: glossy but it must not mirror the whole sky at low angles
    syrupFlat: new THREE.MeshPhysicalMaterial({ color: 0x2e1104, roughness: 0.32, metalness: 0, specularIntensity: 0.3, envMapIntensity: 0.25 }),
  };
  return M;
}

// ---------- buildings ----------
// a brick building, front facing +z. door: true adds a door (returned as g.userData.door, a pivot: rotation.y opens it)
export function building({ w = 8, h = 12, d = 8, color = '#8a3b2a', seed = 1, shop = true, door = false } = {}) {
  const C = cityMats(), r = R(seed + 3), g = new THREE.Group();
  const t = brickTex(color, seed % 3).clone(); t.needsUpdate = true; t.repeat.set(w / 2.4, h / 1.2);
  g.add(box(w, h, d, new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }), [0, h / 2, 0]));
  g.add(box(w + 0.35, 0.45, d + 0.35, C.trim, [0, h + 0.05, 0]));
  g.add(box(w + 0.1, 0.18, 0.2, C.trim, [0, 3.2, d / 2 + 0.1]));
  const cols = Math.max(2, Math.round(w / 2.3)), floors = Math.floor((h - 3.6) / 2.9);
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const x = (c - (cols - 1) / 2) * (w / cols), y = 3.9 + f * 2.9;
    g.add(box(1.05, 1.75, 0.08, C.glass, [x, y + 0.88, d / 2 + 0.01]));
    g.add(box(0.08, 1.75, 0.1, C.trim, [x, y + 0.88, d / 2 + 0.03]));
    g.add(box(1.3, 0.14, 0.26, C.trim, [x, y - 0.04, d / 2 + 0.1]));
    g.add(box(1.32, 0.22, 0.14, C.trim, [x, y + 1.86, d / 2 + 0.06]));
  }
  if (shop) {
    g.add(box(w - 0.7, 2.0, 0.08, C.glass, [0, 1.35, d / 2 + 0.01]));
    g.add(box(w - 0.5, 0.55, 0.16, C.sign[(r() * 4) | 0], [0, 2.75, d / 2 + 0.08]));
    if (r() > 0.35) { const a = box(w - 0.6, 0.05, 1.5, C.awn[(r() * 3) | 0], [0, 2.4, d / 2 + 0.72], [0.35, 0, 0]); g.add(a); }
  }
  if (door) {
    const fr = box(1.5, 2.6, 0.12, C.trim, [-w / 2 + 1.4, 1.3, d / 2 + 0.03]); g.add(fr);
    const piv = new THREE.Group(); piv.position.set(-w / 2 + 0.75, 0.05, d / 2 + 0.12); g.add(piv);
    piv.add(box(1.25, 2.4, 0.08, C.frame, [0.62, 1.2, 0])); piv.add(cyl(0.05, 0.05, 0.05, C.trim, [1.1, 1.2, 0.06], 8));
    g.add(box(1.7, 0.3, 0.7, C.side, [-w / 2 + 1.4, 0.15, d / 2 + 0.35]));   // the step
    g.userData.door = piv;
  }
  return shadowAll(g);
}
const BRICKS = ['#8a3b2a', '#7a4630', '#9a5a3c', '#6e3a2e', '#a0705a', '#5e4a3e'];

// an elevated railway along the street at x = x0 (posts and a girder deck at height y)
export function elevated(z0 = 40, z1 = -100, x0 = 5.4, y = 6.2) {
  const C = cityMats(), g = new THREE.Group(), len = z0 - z1, zc = (z0 + z1) / 2;
  for (const dx of [-1.4, 1.4]) { g.add(box(0.25, 0.9, len, C.iron, [x0 + dx, y, zc])); g.add(box(0.6, 0.08, len, C.iron, [x0 + dx, y + 0.45, zc])); g.add(box(0.6, 0.08, len, C.iron, [x0 + dx, y - 0.45, zc])); }
  for (let z = z1; z < z0; z += 1.6) g.add(box(3.6, 0.12, 0.25, C.woodDark, [x0, y + 0.55, z]));
  for (const dx of [-0.5, 0.5]) g.add(box(0.1, 0.1, len, C.ironDark, [x0 + dx, y + 0.66, zc]));
  const posts = [];
  for (let z = z1 + 4; z < z0; z += 9) {
    const p = new THREE.Group(); p.position.set(x0, 0, z); g.add(p); posts.push(p);
    for (const dx of [-1.4, 1.4]) { p.add(box(0.3, y - 0.45, 0.3, C.iron, [dx, (y - 0.45) / 2, 0])); p.add(box(0.5, 0.2, 0.5, C.ironDark, [dx, 0.1, 0])); }
    p.add(box(3.2, 0.3, 0.3, C.iron, [0, y - 0.6, 0])); p.add(box(2.4, 0.12, 0.12, C.iron, [0, y - 1.6, 0], [0, 0, 0.5]));
  }
  g.userData.posts = posts;
  return shadowAll(g);
}

// the whole street. Returns { tank, elevated, buildings: [{g, side, z}], props }
export function cityStreet(scene, { seed = 3, z0 = 45, z1 = -78, tank: hasTank = true, tankZ = -92, el = true, lamps = true, doorAt = null } = {}) {
  const C = cityMats(), r = R(seed), len = z0 - z1 + 60;
  const ground = box(400, 0.2, 400, C.dirt, [0, -0.1, 0]); ground.receiveShadow = true; scene.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(10, len), C.road); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, (z0 + z1) / 2 - 20); road.receiveShadow = true; scene.add(road);
  for (const s of [-1, 1]) { scene.add(shadowAll(box(2.5, 0.18, len, C.side, [s * 6.25, 0.09, (z0 + z1) / 2 - 20]))); scene.add(shadowAll(box(0.25, 0.22, len, C.curb, [s * 5.1, 0.11, (z0 + z1) / 2 - 20]))); }
  const buildings = [];
  for (const s of [-1, 1]) {
    let z = z0;
    while (z > z1) {
      const w = 6 + r() * 5, h = 9 + r() * 9, d = 9, i = buildings.length;
      const door = doorAt && doorAt[0] === s && Math.abs(doorAt[1] - (z - w / 2)) < w / 2;
      const b = building({ w, h, d, color: BRICKS[(r() * BRICKS.length) | 0], seed: i + seed * 7, door });
      b.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2; b.position.set(s * (7.5 + d / 2), 0, z - w / 2);
      scene.add(b); buildings.push({ g: b, side: s, z: z - w / 2, w, h });
      z -= w + 0.15;
    }
  }
  if (lamps) for (let z = z0 - 4; z > z1; z -= 13) for (const s of [-1, 1]) {
    const L = new THREE.Group(); L.position.set(s * 5.5, 0, z + (s > 0 ? 6 : 0));
    L.add(cyl(0.07, 0.1, 3.6, C.iron, [0, 1.8, 0], 8)); L.add(cyl(0.18, 0.12, 0.4, C.lamp, [0, 3.8, 0], 8)); L.add(cyl(0.02, 0.24, 0.12, C.iron, [0, 4.05, 0], 8));
    scene.add(shadowAll(L));
  }
  const E = el ? elevated(z0, z1 - 10) : null; if (E) scene.add(E);
  let T = null;
  if (hasTank) { T = tank(); T.group.position.set(-3, 0, tankZ); scene.add(T.group); }
  return { tank: T, elevated: E, buildings };
}

// ---------- the tank ----------
// a riveted steel tank. burst(k, dirAngle) peels the panels outward from the bottom (k 0..1), the roof lifts and tips.
export function tank({ r = 13, h = 15, n = 18 } = {}) {
  const C = cityMats(), g = new THREE.Group(), panels = [], D = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const th = i * D, geo = new THREE.CylinderGeometry(r, r, h, 5, 1, true, -D / 2, D);
    geo.translate(0, h / 2, -r);
    const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * 1.0);
    const m = new THREE.Mesh(geo, C.tank), p = new THREE.Group();
    p.add(m); p.position.set(r * Math.sin(th), 0, r * Math.cos(th)); p.rotation.set(0, th, 0, 'YXZ'); g.add(p);
    panels.push({ p, th, seed: (i * 37) % 11 / 11 });
  }
  const roof = new THREE.Group(); roof.position.y = h; g.add(roof);
  roof.add(new THREE.Mesh(new THREE.ConeGeometry(r * 1.01, 1.7, 64, 1, true), C.tank)); roof.children[0].position.y = 0.85;
  roof.add(cyl(0.6, 0.6, 0.5, C.iron, [2, 1.3, 1], 12));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.05, 0.12, 6, 96), C.iron); ring.rotation.x = Math.PI / 2; ring.position.y = h; g.add(ring);
  // the syrup inside (for cutaways and the burst)
  g.userData.tag = 'tank';
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.985, r * 0.985, 1, 64), C.syrupFlat); fill.visible = false; g.add(fill);
  const setFill = lv => { fill.visible = lv > 0.01; fill.scale.y = Math.max(0.01, lv * h); fill.position.y = lv * h / 2; };
  shadowAll(g);
  return {
    group: g, panels, roof, ring, fill, r, h, setFill,
    // hide the panels facing `toward` (an angle) to cut the tank open
    cutaway(toward = 0, width = 1.9) { panels.forEach(P => { const a = Math.atan2(Math.sin(P.th - toward), Math.cos(P.th - toward)); P.p.visible = Math.abs(a) > width / 2; }); ring.visible = false; },
    burst(k, dir = 0) {
      for (const P of panels) {
        const a = Math.cos(P.th - dir), s = 0.45 + 0.55 * Math.max(0, a), kk = Math.max(0, Math.min(1, (k - P.seed * 0.12) / 0.88));
        const e = 1 - (1 - kk) ** 3, tilt = e * (0.25 + 1.25 * s) + kk * kk * 0.3 * a;
        const out = r + e * s * 9 * Math.max(0.15, a);
        P.p.position.set(out * Math.sin(P.th), Math.sin(kk * Math.PI) * 1.2 * s, out * Math.cos(P.th));
        P.p.rotation.set(tilt, P.th + (P.seed - 0.5) * e * 0.4, (P.seed - 0.5) * e * 0.5, 'YXZ');
      }
      const e = 1 - (1 - Math.min(1, k * 1.4)) ** 3;
      roof.position.set(Math.sin(dir) * e * 4, h + Math.sin(Math.min(1, k * 1.2) * Math.PI) * 6 - e * (h - 3) * Math.min(1, k * k * 1.5), Math.cos(dir) * e * 4);
      roof.rotation.set(e * 0.5, 0, e * 0.35); ring.visible = k < 0.02;
    },
  };
}

// ---------- syrup ----------
// a wave travelling toward +z. Put it at the street's x; update(front, H, t) moves its front to world z = front + group z.
export function syrupWave({ w = 15, len = 70, nx = 40, nz = 150, mat = null } = {}) {
  const geo = new THREE.PlaneGeometry(w, len, nx, nz); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -len / 2);
  const pos = geo.attributes.position, base = Float32Array.from(pos.array);
  const m = new THREE.Mesh(geo, mat || cityMats().syrup); m.userData.liquid = true; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
  m.update = (front, H, t = 0, { crest = 2.6, decay = 10, flood = 1.0, curl = 1 } = {}) => {
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3], z = base[i * 3 + 2], d = -z;                       // distance behind the front
      const rise = 1 - Math.exp(-d / 0.55);
      const body = flood + (H - flood) * Math.exp(-Math.max(0, d - crest) / decay);
      const edge = 1 - 0.18 * Math.pow(Math.abs(x) / (w / 2), 6);
      const rip = (Math.sin(x * 1.1 + t * 2.3 + d * 0.6) * 0.5 + Math.sin(x * 2.7 - t * 3.1 + d * 1.3) * 0.25) * (0.15 + 0.05 * H) * rise;
      const lip = Math.exp(-((d - crest * 0.7) ** 2) / 1.2) * curl;               // the crest leans forward
      const y = rise * body * edge + rip + (Math.sin(x * 0.7 + t) * 0.3) * Math.exp(-d / 3) * rise;
      pos.setXYZ(i, x, Math.max(-0.2, y), z + front + lip * H * 0.16 + Math.sin(x * 0.9 + t * 1.7) * 0.35 * Math.exp(-d / 2));
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
  };
  m.update(0, 0.1);
  return m;
}
// a flooded street: a gently moving syrup surface at height `level`
export function syrupPool({ w = 15, len = 120, level = 0.8, nx = 30, nz = 120 } = {}) {
  const geo = new THREE.PlaneGeometry(w, len, nx, nz); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, base = Float32Array.from(pos.array);
  const m = new THREE.Mesh(geo, cityMats().syrupFlat); m.userData.liquid = true; m.receiveShadow = true; m.position.y = level;
  m.update = (t, amp = 0.05) => {
    for (let i = 0; i < pos.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; pos.setY(i, (Math.sin(x * 0.8 + t * 0.9 + z * 0.3) + Math.sin(z * 0.55 - t * 0.6 + x * 0.2) * 0.7) * amp); }
    pos.needsUpdate = true; geo.computeVertexNormals();
  };
  m.update(0);
  return m;
}
// syrup blobs thrown up by a wave or burst: update(t) with t since the throw
export function syrupBlobs(n = 40, { seed = 2, speed = 6, spread = 5, size = 0.25, up = 7 } = {}) {
  const g = new THREE.Group(), r = R(seed), C = cityMats(), B = [];
  for (let i = 0; i < n; i++) { const s = size * (0.4 + r()); const b = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 8), C.syrup); b.castShadow = true; g.add(b);
    B.push({ b, v: [(r() - 0.5) * spread, up * (0.5 + r() * 0.7), speed * (0.4 + r() * 0.8)], x: (r() - 0.5) * spread, d: r() * 0.4 }); }
  g.update = t => B.forEach(o => { const tt = Math.max(0, t - o.d); const y = o.v[1] * tt - 4.9 * tt * tt; o.b.visible = t > o.d && y > -0.3; o.b.position.set(o.x + o.v[0] * tt * 0.3, Math.max(0, y), o.v[2] * tt); o.b.scale.set(1, 1 + Math.min(1.2, tt * 2), 1); });
  return g;
}
// a thick strand of syrup from a (top) to b (bottom): set(a, b, thin 0..1)
export function syrupStrand() {
  const C = cityMats(), m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 12, true), C.syrupThin);
  const geo = m.geometry, pos = geo.attributes.position, base = Float32Array.from(pos.array);
  m.set = (a, b, thin = 0) => {
    const len = a.distanceTo(b);
    for (let i = 0; i < pos.count; i++) { const v = base[i * 3 + 1] + 0.5; // 0 bottom .. 1 top
      const rr = (0.05 + 0.07 * Math.pow(1 - v, 2.2) + 0.035 * v * v) * (1 - thin * 0.65 * Math.sin(v * Math.PI));
      pos.setXYZ(i, base[i * 3] * rr, (v - 0.5) * len, base[i * 3 + 2] * rr); }
    pos.needsUpdate = true; geo.computeVertexNormals();
    m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize());
  };
  return m;
}

// ---------- people and things ----------
export function hat(kind = 'cap', color = 0x34343a) {
  const g = new THREE.Group(), m = std(color, 0.8);
  if (kind === 'bowler') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m); dome.scale.y = 1.15; g.add(dome);
    g.add(cyl(0.25, 0.25, 0.025, m, [0, 0, 0], 32)); g.position.y = 0.36;
  } else if (kind === 'top') {
    g.add(cyl(0.14, 0.15, 0.32, m, [0, 0.16, 0], 24)); g.add(cyl(0.25, 0.25, 0.02, m, [0, 0, 0], 32)); g.position.y = 0.36;
  } else { // flat cap
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.205, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), m); c.scale.set(1, 0.42, 1.05); g.add(c);
    g.add(box(0.3, 0.025, 0.16, m, [0, 0.0, 0.2], [0.12, 0, 0])); g.position.y = 0.33;
  }
  g.rotation.x = -0.12; return shadowAll(g);
}
const COATS = [0x2b2b30, 0x4a3a2c, 0x3a4250, 0x5a4a3a, 0x30382e, 0x6a5440, 0x24314a];
// a townsperson: a stick figure in a coat colour with a hat (i picks both)
export function townsfolk(i = 0, face = 'neutral') {
  const s = makeStick({ color: COATS[i % COATS.length], face });
  s.j.head.add(hat(['cap', 'bowler', 'cap', 'top', 'bowler'][i % 5], [0x34343a, 0x1d1d22, 0x5a4636, 0x222226, 0x3e3226][i % 5]));
  return s;
}
// a horse facing +z. legs: [fl, fr, bl, br] pivots (rotation.x swings them), head and neck groups for nodding
export function horse(color = 0x6b4226) {
  const g = new THREE.Group(), m = std(color, 0.7), dark = std(0x241812, 0.8), eye = new THREE.MeshBasicMaterial({ color: 0x0a0a0a });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 20), m); body.scale.set(0.95, 0.85, 1.75); body.position.y = 1.45; g.add(body);
  const neck = new THREE.Group(); neck.position.set(0, 1.7, 0.8); g.add(neck);
  const nm = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.75, 6, 16), m); nm.position.y = 0.4; nm.rotation.x = 0.55; nm.position.z = 0.22; neck.add(nm);
  const mane = box(0.08, 0.85, 0.22, dark, [0, 0.5, 0.05], [0.55, 0, 0]); neck.add(mane);
  const head = new THREE.Group(); head.position.set(0, 0.85, 0.48); neck.add(head);
  const hm = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.45, 6, 16), m); hm.rotation.x = 1.15; hm.position.set(0, -0.08, 0.22); head.add(hm);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), dark)); head.children[1].position.set(0, -0.2, 0.47); head.children[1].scale.set(1, 0.85, 0.9);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), eye); e.position.set(s * 0.14, 0.03, 0.12); head.add(e);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 8), m); ear.position.set(s * 0.08, 0.17, -0.02); ear.rotation.z = -s * 0.2; head.add(ear); }
  const legs = [];
  for (const [x, z] of [[-0.27, 0.6], [0.27, 0.6], [-0.27, -0.6], [0.27, -0.6]]) {
    const p = new THREE.Group(); p.position.set(x, 1.15, z); g.add(p); legs.push(p);
    const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.85, 4, 10), m); l.position.y = -0.55; p.add(l);
    p.add(cyl(0.11, 0.12, 0.14, dark, [0, -1.08, 0], 10));
  }
  const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.6, 4, 10), dark); tail.position.set(0, 1.35, -1.05); tail.rotation.x = -0.5; g.add(tail);
  g.userData = { legs, head, neck, tail, tag: 'horse' };
  return shadowAll(g);
}
// a wagon facing +z
export function wagon() {
  const C = cityMats(), g = new THREE.Group();
  g.add(box(1.5, 0.12, 2.8, C.wood, [0, 0.95, 0])); for (const s of [-1, 1]) g.add(box(0.08, 0.45, 2.8, C.woodDark, [s * 0.75, 1.2, 0]));
  g.add(box(1.5, 0.45, 0.08, C.woodDark, [0, 1.2, -1.4])); g.add(box(1.5, 0.45, 0.08, C.woodDark, [0, 1.2, 1.4]));
  for (const [x, z] of [[-0.85, 1], [0.85, 1], [-0.85, -1], [0.85, -1]]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 8, 24), C.woodDark); w.rotation.y = Math.PI / 2; w.position.set(x, 0.5, z); g.add(w); g.add(box(0.06, 0.85, 0.06, C.woodDark, [x, 0.5, z])); }
  for (const s of [-1, 1]) g.add(box(0.07, 0.07, 2.2, C.woodDark, [s * 0.45, 0.95, 2.4]));
  for (let i = 0; i < 3; i++) g.add(cyl(0.3, 0.3, 0.7, C.wood, [-0.35 + i * 0.35, 1.4, -0.6 + i * 0.5], 14)); // barrels
  return shadowAll(g);
}
// a barrel (open top shows its contents if `fill` is a material)
export function barrel(fill = null) {
  const C = cityMats(), g = new THREE.Group();
  const pts = []; for (let i = 0; i <= 10; i++) { const v = i / 10; pts.push(new THREE.Vector2(0.42 + Math.sin(v * Math.PI) * 0.06, v * 1.1)); }
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 28), new THREE.MeshStandardMaterial({ color: 0x8a6440, roughness: 0.85, side: THREE.DoubleSide })));
  for (const y of [0.15, 0.95]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.455, 0.02, 6, 32), C.iron); b.rotation.x = Math.PI / 2; b.position.y = y; g.add(b); }
  if (fill) { const top = cyl(0.44, 0.44, 0.02, fill, [0, 1.0, 0], 32); g.add(top); g.userData.top = top; }
  return shadowAll(g);
}
// a wooden shed that can be smashed: smash(k) throws its walls and roof forward (+z)
export function shed({ w = 4, h = 3, d = 3.5, seed = 4 } = {}) {
  const C = cityMats(), r = R(seed), g = new THREE.Group(), parts = [];
  const add = (m, v, spin) => { g.add(m); parts.push({ m, p0: m.position.clone(), r0: m.rotation.clone(), v, spin, d: r() * 0.15 }); };
  add(box(w, h, 0.12, C.wood, [0, h / 2, -d / 2]), [0, 5, 9], [1.2, 0.3, 0]);
  add(box(0.12, h, d, C.woodDark, [-w / 2, h / 2, 0]), [-3, 4, 7], [0.4, 0, 1.4]);
  add(box(0.12, h, d, C.woodDark, [w / 2, h / 2, 0]), [3, 4, 7], [0.4, 0, -1.4]);
  add(box(w, h, 0.12, C.wood, [0, h / 2, d / 2]), [0, 3, 11], [-1.8, 0, 0.3]);
  add(box(w + 0.4, 0.14, d + 0.5, C.woodDark, [0, h + 0.1, 0], [0.08, 0, 0]), [0, 8, 6], [0.9, 0.6, 0.4]);
  for (let i = 0; i < 18; i++) add(box(0.12 + r() * 0.1, 0.06, 0.9 + r() * 0.8, C.wood, [(r() - 0.5) * w, 0.3 + r() * h, (r() - 0.5) * d], [r(), r(), r()]), [(r() - 0.5) * 8, 3 + r() * 7, 5 + r() * 8], [r() * 6, r() * 6, r() * 6]);
  g.smash = t => parts.forEach(P => { const tt = Math.max(0, t - P.d); P.m.position.set(P.p0.x + P.v[0] * tt, Math.max(0.05, P.p0.y + P.v[1] * tt - 9.8 * tt * tt * 0.5), P.p0.z + P.v[2] * tt);
    P.m.rotation.set(P.r0.x + P.spin[0] * tt, P.r0.y + P.spin[1] * tt, P.r0.z + P.spin[2] * tt); });
  return shadowAll(g);
}
