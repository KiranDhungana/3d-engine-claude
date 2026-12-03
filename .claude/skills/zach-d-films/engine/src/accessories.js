// Accessories for makeStick characters (and makeHuman where the joints match): one call dresses a character.
//   accessorize(s, ['tie', 'watch', { name: 'medals', n: 3 }, { name: 'mustache', color: 0x3a2416 }])
// Each item is a name or { name, color, ... }. Returns { name: Object3D } so a shot can animate one (a swinging badge...).
// Neck and chest: tie bowtie scarf necklace stethoscope medals nametag pocketPens suspenders
// Waist and back: belt backpack satchel     Shoulders: epaulettes     Wrists: watch bracelet
// Head and face: mustache beard goatee headMirror headphones earrings eyepatch bandana headband monocle
// Hand-held props go on s.j.rWr / s.j.lWr (see things.js and hands.js).
import * as THREE from 'three';

const M = (color, rough = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
const B = (w, h, d, m, p) => { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.position.set(...p); return x; };
const S = (r, m, p, s = [1, 1, 1], seg = 16) => { const x = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg / 2), m); x.position.set(...p); x.scale.set(...s); return x; };
const C = (r0, r1, h, m, p, seg = 16) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m); x.position.set(...p); return x; };
const T = (r, tube, m, p, rot = [0, 0, 0], arc = Math.PI * 2) => { const x = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 32, arc), m); x.position.set(...p); x.rotation.set(...rot); return x; };
const grp = (...o) => { const g = new THREE.Group(); o.forEach(x => g.add(x)); return g; };

// the head's face points +z; its centre is 0.2 above the head pivot, radius 0.2
const HY = 0.2, HR = 0.2;
const onHead = (x, y, out = 0.004) => [x, HY + y, Math.sqrt(Math.max(0, (HR * 0.96) ** 2 - x * x - y * y)) + out];

const ITEMS = {
  // ----- neck and chest (in the chest group: the neck is at y 0.36, the torso front at z = f) -----
  tie: ({ f, color = 0xb3262a }) => { const m = M(color, 0.5); const knot = B(0.035, 0.03, 0.02, m, [0, 0.32, f + 0.01]);
    const sh = new THREE.Shape(); sh.moveTo(-0.018, 0); sh.lineTo(0.018, 0); sh.lineTo(0.03, -0.24); sh.lineTo(0, -0.28); sh.lineTo(-0.03, -0.24); sh.closePath();
    const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: false }), m); blade.position.set(0, 0.305, f + 0.004); return grp(knot, blade); },
  bowtie: ({ f, color = 0x1a1a1e }) => { const m = M(color, 0.5); const w = [-1, 1].map(s => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.06, 4), m); c.rotation.z = s * Math.PI / 2; c.position.set(s * 0.032, 0.315, f + 0.012); c.scale.z = 0.4; return c; });
    return grp(...w, S(0.012, m, [0, 0.315, f + 0.016])); },
  scarf: ({ f, color = 0xc23b3b }) => { const m = M(color, 0.9); return grp(T(0.075, 0.03, m, [0, 0.35, 0], [Math.PI / 2, 0, 0]), B(0.06, 0.2, 0.025, m, [0.04, 0.24, f + 0.02])); },
  necklace: ({ f, color = 0xe8c060 }) => { const m = M(color, 0.3, { metalness: 0.8 }); const n = T(0.07, 0.005, m, [0, 0.31, 0.02], [Math.PI / 2 - 0.5, 0, 0]); return grp(n, S(0.016, m, [0, 0.255, f + 0.01])); },
  stethoscope: ({ f, color = 0x2a2a30 }) => { const m = M(color, 0.4); const tube = T(0.08, 0.007, m, [0, 0.3, 0.015], [Math.PI / 2 - 0.35, 0, 0], Math.PI * 1.3); tube.rotation.z = -0.9;
    return grp(tube, C(0.016, 0.016, 0.008, M(0xc8ccd2, 0.2, { metalness: 0.9 }), [0.03, 0.17, f + 0.012])); },
  medals: ({ f, n = 3 }) => { const g = new THREE.Group(), cols = [[0xc23b3b, 0x2c63b8], [0x3a8a4a, 0xe8c060], [0x6a3ab8, 0xe8e2d0], [0xe88a2a, 0x2a2a30]];
    for (let i = 0; i < n; i++) { const c = cols[i % 4]; g.add(B(0.02, 0.014, 0.006, M(c[0]), [0.035 + i * 0.022, 0.25, f + 0.004])); g.add(B(0.006, 0.014, 0.0065, M(c[1]), [0.035 + i * 0.022, 0.25, f + 0.0045]));
      if (i < 2) { g.add(B(0.008, 0.025, 0.005, M(c[0]), [0.04 + i * 0.03, 0.225, f + 0.005])); g.add(C(0.012, 0.012, 0.005, M(0xe8c060, 0.3, { metalness: 0.8 }), [0.04 + i * 0.03, 0.2, f + 0.006]).rotateX(Math.PI / 2)); } }
    return g; },
  nametag: ({ f, color = 0xf4f1e8, text = '' }) => { const g = grp(B(0.06, 0.024, 0.005, M(color, 0.8), [-0.05, 0.25, f + 0.004]));
    if (text) { const c = document.createElement('canvas'); c.width = 128; c.height = 48; const x = c.getContext('2d'); x.fillStyle = '#f4f1e8'; x.fillRect(0, 0, 128, 48); x.fillStyle = '#1a1a1e'; x.font = 'bold 28px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 25);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const p = new THREE.Mesh(new THREE.PlaneGeometry(0.058, 0.022), new THREE.MeshBasicMaterial({ map: t })); p.position.set(-0.05, 0.25, f + 0.0075); g.add(p); }
    return g; },
  pocketPens: ({ f }) => grp(B(0.045, 0.04, 0.004, M(0xe2e2dc, 0.8), [0.05, 0.2, f + 0.004]), C(0.004, 0.004, 0.05, M(0x2c63b8), [0.04, 0.225, f + 0.007], 8), C(0.004, 0.004, 0.05, M(0xc23b3b), [0.055, 0.228, f + 0.007], 8)),   // on the left breast; the name tag goes on the right
  suspenders: ({ f, color = 0x8a2a2a }) => { const m = M(color, 0.7); return grp(...[-1, 1].map(s => B(0.018, 0.34, 0.006, m, [s * 0.05, 0.12, f + 0.004]))); },
  // ----- waist and back (in the spine group, the belly front at z = f) -----
  belt: ({ f, color = 0x3a2a1c, buckle = 0xd8c070 }) => grp(T(0.122, 0.014, M(color, 0.5), [0, -0.04, 0], [Math.PI / 2, 0, 0]), B(0.035, 0.028, 0.008, M(buckle, 0.3, { metalness: 0.8 }), [0, -0.04, f + 0.012])),
  backpack: ({ color = 0x3b6f4a }) => { const m = M(color, 0.85); return grp(B(0.2, 0.24, 0.1, m, [0, 0.16, -0.14]), B(0.16, 0.08, 0.04, m, [0, 0.08, -0.2])); },
  satchel: ({ f, color = 0x7a4a2a }) => { const m = M(color, 0.7); const strap = B(0.02, 0.5, 0.006, m, [0, 0.15, f + 0.006]); strap.rotation.z = 0.7; return grp(strap, B(0.14, 0.11, 0.05, m, [0.13, -0.05, 0.05])); },
  // ----- shoulders (on each shoulder joint) -----
  epaulettes: ({ color = 0xd8c070 }, s, side) => B(0.06, 0.012, 0.05, M(color, 0.35, { metalness: 0.6 }), [0, 0.02, 0]),
  // ----- wrists (on the wrist joint) -----
  watch: ({ color = 0x2a2a30 }) => grp(C(0.035, 0.035, 0.022, M(color, 0.5), [0, -0.005, 0], 16), C(0.022, 0.022, 0.008, M(0xe8e4d8, 0.2, { metalness: 0.5 }), [0, -0.005, 0.035]).rotateX(Math.PI / 2)),
  bracelet: ({ color = 0xe8c060 }) => C(0.034, 0.034, 0.014, M(color, 0.3, { metalness: 0.8 }), [0, -0.01, 0], 16),
  // ----- head and face (on the head pivot; the face is +z) -----
  mustache: ({ color = 0x2e2018 }) => { const m = M(color, 0.8); return grp(...[-1, 1].map(s => { const x = S(0.03, m, onHead(s * 0.026, -0.045, 0.006), [1.2, 0.5, 0.5]); x.rotation.z = s * 0.35; return x; })); },
  beard: ({ color = 0x2e2018 }) => { const m = M(color, 0.9); const b = new THREE.Mesh(new THREE.SphereGeometry(HR * 0.99, 28, 14, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.55, Math.PI * 0.4), m); b.position.y = HY; b.rotation.y = 0; return grp(b); },
  goatee: ({ color = 0x2e2018 }) => grp(S(0.028, M(color, 0.9), onHead(0, -0.13, 0.0), [0.9, 1.2, 0.6])),
  headMirror: ({ color = 0xdfe6ee }) => { const band = T(HR * 1.02, 0.012, M(0x2a2a30, 0.6), [0, HY + 0.07, 0], [Math.PI / 2 - 0.25, 0, 0]);
    const disc = C(0.065, 0.065, 0.012, M(color, 0.05, { metalness: 1 }), onHead(-0.02, 0.15, 0.03), 32); disc.rotation.x = Math.PI / 2 - 0.45; const hole = C(0.012, 0.012, 0.014, M(0x111114), [disc.position.x, disc.position.y, disc.position.z + 0.002], 12); hole.rotation.copy(disc.rotation);
    return grp(band, disc, hole); },
  headphones: ({ color = 0x1e1e24 }) => { const m = M(color, 0.4); return grp(T(HR * 1.08, 0.014, m, [0, HY, 0], [0, 0, 0], Math.PI), ...[-1, 1].map(s => { const c = C(0.06, 0.06, 0.04, m, [s * HR * 1.05, HY, 0], 20); c.rotation.z = Math.PI / 2; return c; })); },
  earrings: ({ color = 0xe8c060 }) => { const m = M(color, 0.3, { metalness: 0.8 }); return grp(...[-1, 1].map(s => S(0.012, m, [s * HR * 0.98, HY - 0.07, 0.02]))); },
  eyepatch: ({ color = 0x111114 }) => grp(C(0.04, 0.04, 0.006, M(color, 0.6), onHead(0.068, 0.025, 0.004), 20).rotateX(Math.PI / 2), T(HR * 0.99, 0.004, M(color, 0.6), [0, HY + 0.02, 0], [Math.PI / 2 + 0.2, 0, 0.15])),
  bandana: ({ color = 0xc23b3b }) => grp(new THREE.Mesh(new THREE.SphereGeometry(HR * 1.04, 28, 12, 0, Math.PI * 2, 0, 0.95), M(color, 0.85)).translateY(HY).rotateX(-0.2)),
  headband: ({ color = 0xe8e2d0 }) => grp(T(HR * 1.01, 0.018, M(color, 0.8), [0, HY + 0.1, 0], [Math.PI / 2 - 0.2, 0, 0])),
  monocle: ({ color = 0xe8c060 }) => { const r = T(0.045, 0.005, M(color, 0.3, { metalness: 0.8 }), onHead(-0.068, 0.025, 0.012)); r.lookAt(r.position.clone().multiplyScalar(2)); return grp(r); },
};
const WHERE = { tie: 'chest', bowtie: 'chest', scarf: 'chest', necklace: 'chest', stethoscope: 'chest', medals: 'chest', nametag: 'chest', pocketPens: 'chest', suspenders: 'chest',
  belt: 'spine', backpack: 'chest', satchel: 'spine', epaulettes: 'shoulders', watch: 'lWr', bracelet: 'rWr',
  mustache: 'head', beard: 'head', goatee: 'head', headMirror: 'head', headphones: 'head', earrings: 'head', eyepatch: 'head', bandana: 'head', headband: 'head', monocle: 'head' };

export function accessorize(s, items = []) {
  const made = {}, outfit = !!s.root.userData.outfit;
  for (const it of items) {
    const o = typeof it === 'string' ? { name: it } : it, mk = ITEMS[o.name]; if (!mk) { console.warn('no accessory', o.name); continue; }
    const at = o.on || WHERE[o.name];
    // the front of the body: a clothed torso is deeper than the bare stick line
    const f = at === 'spine' ? (outfit ? 0.093 : 0.04) : (outfit ? 0.088 : 0.04);
    if (at === 'shoulders') { made[o.name] = ['lSh', 'rSh'].map(k => { const x = mk(o, s, k); s.j[k].add(x); return x; }); }
    else { const x = mk({ ...o, f }); (s.j[at] || s.j.chest).add(x); made[o.name] = x; }
  }
  s.root.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  return made;
}
export const ACCESSORIES = Object.keys(ITEMS);
