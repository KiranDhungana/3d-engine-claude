// Hands that really hold things. In the shot's build:  s.grab('r', obj, 'pen')   (once; the object stays in that hand)
//   kinds: pen (pen, scalpel, brush, syringe, spoon, tweezers, scissors) | bar (hammer, stick, rope, rail, phone, torch, knife in a fist) | mug (by its handle) | cup (glass, bottle, can)
//          ball (fruit, stone) | card (paper, photo, coin, key) | tray (a plate or book from below)
//   obj.userData.grip = { at: [x, y, z] where the hand holds it, axis: [0, 1, 0] its long direction (towards the working end), r: 0.006 thickness, tip: [x, y, z] its working end, out: [1, 0, 0] (mug: from the body to the handle) }
//   TOOLS.pen() scalpel() knife() hammer() mug() cup() bottle() phone() torch() paper() coin() ball() book() briefcase() spoon() brush() syringe() scissors() come with it already.
//   In a beat:  armR: { tip: V(...) }  puts the WORKING END of the held thing on that point (dir: [x, y, z] its direction, world); armR: { to } still puts the palm there.
//   s.held.r.on = t > 1   takes it (hidden and the hand free while false).  Two hands on one thing: armL/armR: { to: { obj, off } } and hands: 'edge'.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), FING = ['index', 'middle', 'ring', 'pinky'], { max, min } = Math;
const arr = a => (a && a.isVector3 ? a.clone() : V(...(a || [0, 0, 0])));
// the rotation that takes direction a1 to b1 and, as near as it can, a2 to b2
function align(a1, b1, a2, b2) { const f = (x, y) => { const X = x.clone().normalize(), Z = X.clone().cross(y).normalize(); return new THREE.Matrix4().makeBasis(X, Z.clone().cross(X), Z); }; return new THREE.Quaternion().setFromRotationMatrix(f(b1, b2).multiply(f(a1, a2).transpose())); }
const segDist = (p, a, b) => { const d = b.clone().sub(a), t = max(0, min(1, p.clone().sub(a).dot(d) / max(1e-9, d.lengthSq()))); return p.distanceTo(a.clone().addScaledVector(d, t)); };

export function attachGrips(s) {
  s.held = { l: null, r: null };
  for (const q of ['l', 'r']) { const H = s.hands[q], pose = H.pose.bind(H); H.pose = (a, b, k) => { const h = s.held[q]; if (h) h.obj.visible = h.on && h.show; if (h && h.on) h.apply(); else pose(a, b, k); }; }
  s.grab = (q, obj, kind = 'bar', o = {}) => { const h = s.held[q] = grip(s, q, obj, kind, o); s.hands[q].group.add(obj); h.apply(); return h; };
  s.drop = q => { const h = s.held[q]; if (h) { h.obj.removeFromParent(); s.held[q] = null; } };
}
function grip(s, q, obj, kind, o) {
  const H = s.hands[q], G = H.rig, S = s.j, g = { at: [0, 0, 0], axis: [0, 1, 0], r: 0.012, tip: null, out: [1, 0, 0], ...(obj.userData.grip || {}), ...o };
  const J = (f, n) => S[q + f + n], root = G.at['hand_' + q], rel = n => G.at[n + '_' + q].clone().sub(root), dn = V(0, -1, 0), pN = H.palmN.clone().normalize(), ac = G.across.clone().normalize(), I = rel('index_01'), M = rel('middle_01'), R = rel('ring_01');
  const curl = Object.fromEntries(FING.map(f => [f, [0, 0, 0]])); let thumb = [0, 0, 0], spread = 0;      // thumb: flex, across the palm, twist
  const qF = (f, n) => new THREE.Quaternion().setFromAxisAngle(G.axis, curl[f][n - 1]);
  const qT = n => { const x = new THREE.Quaternion().setFromAxisAngle(G.thAxis, thumb[0] * [0.35, 0.6, 0.75][n - 1]); return n === 1 ? new THREE.Quaternion().setFromAxisAngle(dn, thumb[1] * G.opp).multiply(x) : x; };
  // joint points of a finger in the wrist's frame: [knuckle, joint, joint, tip]
  const chain = f => { const m = new THREE.Matrix4(), pts = [], isT = f === 'thumb'; let last = null; for (let n = 1; n <= 3; n++) { const j = J(f, n); m.multiply(new THREE.Matrix4().compose(j.position, isT ? qT(n) : qF(f, n), V(1, 1, 1))); pts.push(V().setFromMatrixPosition(m)); last = J(f, n === 3 ? 3 : n + 1).position; } const L = J(f, 3).position.clone().multiplyScalar(isT ? 0.85 : 0.95); pts.push(L.applyMatrix4(m)); return pts; };
  const RF = 0.0078, samples = f => { const c = chain(f), out = []; for (let n = 1; n < 4; n++) for (const k of [0.35, 0.7, 1]) out.push(c[n - 1].clone().lerp(c[n], k)); return out; };
  // close a finger joint by joint until it touches
  const wrap = (f, dist, limit = [1.5, 1.7, 1.2], rad = RF) => { for (let n = 0; n < 3; n++) for (let c = curl[f][n]; c <= limit[n]; c += 0.03) { const prev = curl[f][n]; curl[f][n] = c; if (samples(f).slice(n * 3).some(p => dist(p) < rad)) { curl[f][n] = max(0, prev); break; } } };
  const touchThumb = (target, rad = 0.009) => { let best = 1e9, b = thumb; for (let a = -0.3; a <= 1.5; a += 0.1) for (let u = -0.4; u <= 1.5; u += 0.1) { thumb = [a, u, 0]; const c = chain('thumb'), d = Math.abs(target(c[3].clone().lerp(c[2], 0.25)) - rad) + (target.side ? target.side(c[3]) : 0); if (d < best) { best = d; b = thumb; } } thumb = b; };
  const axL = arr(g.axis).normalize(), atL = arr(g.at); let Q, P;      // the object's turn and where its grip point sits, in the wrist's frame
  const line = (dir, r, half = 0.09) => { const a = P.clone().addScaledVector(dir, -half), b = P.clone().addScaledVector(dir, half); return p => segDist(p, a, b) - r; };
  const any = v => (Math.abs(v.x) < 0.9 ? V(1, 0, 0) : V(0, 0, 1)), perp = (v, d) => v.clone().addScaledVector(d, -v.dot(d)).normalize();
  if (kind === 'pen') {
    curl.index = [0.62, 0.72, 0.36]; curl.middle = [0.8, 0.9, 0.5]; curl.ring = [1.02, 1.15, 0.7]; curl.pinky = [1.12, 1.2, 0.75];
    const ci = chain('index'), cm = chain('middle'), pad = ci[3].clone().lerp(ci[2], 0.3).lerp(cm[3].clone().lerp(cm[2], 0.45), 0.35); thumb = [0.2, 0.6, 0]; const web = I.clone().lerp(rel('thumb_02'), 0.22).addScaledVector(pN, 0.004).addScaledVector(dn, -0.004);
    const inw = pN.clone().addScaledVector(dn, -0.35).normalize(); P = pad.clone().addScaledVector(inw, RF + g.r * 0.6).addScaledVector(dn, 0.001); const dir = P.clone().sub(web).normalize(); const L = line(dir, g.r, 0.07);
    Q = align(axL, dir, perp(any(axL), axL), ac); wrap('index', L, [0.95, 1.0, 0.6]); L.side = p => 0.6 * Math.abs(p.clone().sub(P).dot(dir)) + 0.5 * max(0, p.clone().sub(P).dot(inw) * -1 + 0.004); touchThumb(L);
  } else if (kind === 'card') {
    curl.index = [0.5, 0.75, 0.35]; curl.middle = [0.55, 0.8, 0.45]; curl.ring = [0.75, 0.95, 0.6]; curl.pinky = [0.85, 1.0, 0.65]; const ci = chain('index'), n = pN.clone().addScaledVector(dn, -0.55).normalize(); P = ci[3].clone().lerp(ci[2], 0.2).addScaledVector(n, RF + 0.002); const dir = dn.clone().multiplyScalar(0.85).addScaledVector(pN, 0.5).normalize();
    Q = align(axL, dir, arr(g.out), n); const t = p => p.distanceTo(P); touchThumb(t, 0.008);
  } else if (kind === 'ball') {
    P = M.clone().lerp(R, 0.4).addScaledVector(dn, 0.018).addScaledVector(pN, g.r + 0.013); const d = p => p.distanceTo(P) - g.r; for (const f of FING) wrap(f, d); d.side = p => 0.25 * max(0, p.clone().sub(P).dot(ac) + 0.2 * g.r); touchThumb(d); Q = align(axL, ac.clone().negate(), any(axL), dn);
  } else if (kind === 'tray') {
    for (const f of FING) curl[f] = [0.06, 0.1, 0.06]; thumb = [0.0, -0.2, 0]; P = M.clone().lerp(R, 0.5).addScaledVector(dn, 0.03).addScaledVector(pN, 0.02); Q = align(axL, pN, arr(g.out), dn);
  } else {      // bar, mug, cup: the thing lies across the palm and every finger closes on it
    P = M.clone().lerp(R, 0.35).addScaledVector(dn, kind === 'cup' ? 0.012 : 0.026 - min(0.012, g.r * 0.4)).addScaledVector(pN, g.r + 0.0135); const up = ac.clone().negate(), dir = kind === 'mug' || kind === 'cup' ? up : up.clone().addScaledVector(dn, 0.16).normalize();
    Q = align(axL, dir, perp(arr(g.out), axL), perp(kind === 'mug' ? pN.clone().negate().addScaledVector(dn, 0.2) : dn, dir)); const L = line(dir, g.r, 0.07); for (const f of FING) wrap(f, L); L.side = p => 0.12 * Math.abs(p.clone().sub(P).dot(dir) - 0.02); touchThumb(L);
  }
  obj.quaternion.copy(Q); obj.position.copy(P).sub(atL.clone().multiply(obj.scale).applyQuaternion(Q));
  if (kind === 'mug' || kind === 'cup') { const back = dn.clone().negate().addScaledVector(pN, 0.15), inv = Q.clone().invert(), d = perp(back.applyQuaternion(inv), axL), top = arr(g.tip); g.tip = d.multiplyScalar(kind === 'mug' ? 0.041 : 0.035).addScaledVector(axL, top.dot(axL)); }      // a drink's working end is the rim on the drinker's side
  const tip = g.tip ? arr(g.tip).multiply(obj.scale).applyQuaternion(Q).add(obj.position) : P.clone(), dirL = kind === 'mug' || kind === 'cup' ? axL.clone().applyQuaternion(Q) : g.tip ? tip.clone().sub(P).normalize() : axL.clone().applyQuaternion(Q);
  return { obj, kind, drink: kind === 'mug' || kind === 'cup', on: true, show: true, tip, dir: dirL, at: P, apply() { for (const f of FING) for (let n = 1; n <= 3; n++) J(f, n).quaternion.copy(qF(f, n)); for (let n = 1; n <= 3; n++) J('thumb', n).quaternion.copy(qT(n)); } };
}
// ---------- things that know how to be held ----------
const std = (color, roughness = 0.6, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...x }), steel = () => std(0xd4d9dd, 0.2, { metalness: 0.92 });
const cyl = (a, b, h, m, y = 0, x = 0, z = 0, seg = 20) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, seg), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const make = (grip, ...parts) => { const g = new THREE.Group(); g.add(...parts); g.userData.grip = grip; g.userData.tag = undefined; return g; };
// every tool's long direction is +y, its working end up
export const TOOLS = {
  pen: (c = 0x1f3f8a) => make({ at: [0, -0.005, 0], axis: [0, 1, 0], r: 0.0045, tip: [0, 0.05, 0] }, cyl(0.0045, 0.0045, 0.12, std(c, 0.35), -0.028), cyl(0.001, 0.0042, 0.018, steel(), 0.041), cyl(0.0047, 0.0047, 0.02, steel(), -0.08)),
  scalpel: () => make({ at: [0, 0, 0], axis: [0, 1, 0], r: 0.004, tip: [0, 0.058, 0] }, box(0.008, 0.11, 0.0035, steel(), 0, -0.032), (() => { const sh = new THREE.Shape(); sh.moveTo(-0.004, 0); sh.lineTo(0.004, 0); sh.quadraticCurveTo(0.005, 0.02, -0.003, 0.036); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.0012, bevelEnabled: false }), std(0xf2f6f8, 0.08, { metalness: 1 })); m.position.y = 0.022; m.castShadow = true; return m; })()),
  brush: (c = 0xb8742e) => make({ at: [0, 0, 0], axis: [0, 1, 0], r: 0.0045, tip: [0, 0.06, 0] }, cyl(0.0045, 0.0035, 0.14, std(c, 0.5), -0.04), cyl(0.006, 0.005, 0.016, steel(), 0.036), cyl(0.001, 0.006, 0.022, std(0x3a2a20, 0.9), 0.054)),
  spoon: () => make({ at: [0, 0, 0], axis: [0, 1, 0], r: 0.004, tip: [0, 0.07, 0] }, box(0.007, 0.13, 0.003, steel(), 0, -0.02), (() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 20, 12), steel()); m.scale.set(0.8, 1.25, 0.32); m.position.y = 0.062; m.castShadow = true; return m; })()),
  syringe: () => { const gl = std(0xe8f4f6, 0.05, { transparent: true, opacity: 0.45 }), p = cyl(0.0035, 0.0035, 0.06, steel(), -0.085); const g = make({ at: [0, -0.005, 0], axis: [0, 1, 0], r: 0.009, tip: [0, 0.1, 0] }, cyl(0.009, 0.009, 0.085, gl), cyl(0.0078, 0.0078, 0.05, std(0xcfe6ea, 0.1, { transparent: true, opacity: 0.7 }), 0.014), cyl(0.0012, 0.0012, 0.055, steel(), 0.073, 0, 0, 8), cyl(0.0105, 0.0105, 0.006, steel(), -0.044), p, cyl(0.011, 0.011, 0.004, steel(), -0.115)); g.plunger = p; return g; },
  scissors: () => { const g = make({ at: [0, -0.03, 0], axis: [0, 1, 0], r: 0.006, tip: [0, 0.075, 0] }); for (const k of [-1, 1]) { const b = box(0.007, 0.095, 0.002, steel(), k * 0.002, 0.03, k * 0.0012); b.rotation.z = k * 0.05; g.add(b); const r = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.003, 8, 20), steel()); r.position.set(k * 0.014, -0.055, 0); r.castShadow = true; g.add(r); const l = box(0.006, 0.04, 0.003, steel(), k * 0.007, -0.028); l.rotation.z = -k * 0.25; g.add(l); } return g; },
  knife: () => make({ at: [0, 0, 0], axis: [0, 1, 0], r: 0.011, tip: [0, 0.19, 0], out: [1, 0, 0] }, cyl(0.011, 0.012, 0.11, std(0x3a2418, 0.6), -0.005), (() => { const sh = new THREE.Shape(); sh.moveTo(-0.012, 0); sh.lineTo(0.012, 0); sh.quadraticCurveTo(0.013, 0.1, -0.012, 0.14); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.002, bevelEnabled: false }), steel()); m.position.y = 0.05; m.castShadow = true; return m; })()),
  hammer: () => make({ at: [0, 0, 0], axis: [0, 1, 0], r: 0.013, tip: [0.055, 0.2, 0], out: [1, 0, 0] }, cyl(0.011, 0.013, 0.3, std(0x9a6a3a, 0.6), 0.06), (() => { const h = cyl(0.018, 0.018, 0.1, std(0x4a4e54, 0.35, { metalness: 0.7 }), 0.2); h.rotation.z = Math.PI / 2; return h; })()),
  torch: () => make({ at: [0, 0, 0], axis: [0, 1, 0], r: 0.016, tip: [0, 0.1, 0] }, cyl(0.016, 0.016, 0.15, std(0x2a2c30, 0.4, { metalness: 0.5 })), cyl(0.026, 0.017, 0.04, std(0x2a2c30, 0.4, { metalness: 0.5 }), 0.09), cyl(0.023, 0.023, 0.003, new THREE.MeshBasicMaterial({ color: 0xfff4d0 }), 0.111)),
  stick: (L = 0.8, r = 0.014, c = 0x8a5a30) => make({ at: [0, 0, 0], axis: [0, 1, 0], r, tip: [0, L * 0.75, 0] }, cyl(r * 0.9, r, L, std(c, 0.75), L * 0.25)),
  phone: () => make({ at: [0, 0, 0], axis: [0, 1, 0], r: 0.021, tip: [0, 0.08, 0], out: [0, 0, 1] }, box(0.066, 0.14, 0.009, std(0x15171b, 0.25)), box(0.06, 0.128, 0.001, new THREE.MeshBasicMaterial({ color: 0x9fd0ff }), 0, 0, -0.0052)),
  handset: () => make({ at: [0, 0, 0], axis: [0, 1, 0], r: 0.015, tip: [0, 0.085, 0.02], out: [0, 0, 1] }, box(0.028, 0.17, 0.026, std(0x1b1c1f, 0.45)), (() => { const c = cyl(0.03, 0.025, 0.034, std(0x1b1c1f, 0.45), 0.085, 0, 0.018); c.rotation.x = Math.PI / 2; return c; })(), (() => { const c = cyl(0.03, 0.025, 0.034, std(0x1b1c1f, 0.45), -0.085, 0, 0.018); c.rotation.x = Math.PI / 2; return c; })()),
  mug: (c = 0xe9e6da) => { const h = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0065, 10, 24), std(c, 0.35)); h.position.x = 0.05; h.castShadow = true; return make({ at: [0.074, 0, 0], axis: [0, 1, 0], r: 0.0075, tip: [-0.042, 0.048, 0], out: [1, 0, 0] }, cyl(0.042, 0.039, 0.095, std(c, 0.35), 0, 0, 0, 32), cyl(0.037, 0.037, 0.004, std(0x4a2412, 0.2), 0.046, 0, 0, 32), h); },
  cup: () => make({ at: [0, 0, 0], axis: [0, 1, 0], r: 0.033, tip: [0, 0.06, 0.03] }, cyl(0.036, 0.03, 0.115, std(0xdff0f6, 0.05, { transparent: true, opacity: 0.35 }), 0, 0, 0, 32), cyl(0.032, 0.029, 0.07, std(0x9fd0e6, 0.1, { transparent: true, opacity: 0.6 }), -0.015, 0, 0, 32)),
  bottle: (c = 0x3a6a3a) => make({ at: [0, 0, 0], axis: [0, 1, 0], r: 0.03, tip: [0, 0.16, 0] }, cyl(0.031, 0.031, 0.16, std(c, 0.15, { transparent: true, opacity: 0.85 }), 0, 0, 0, 28), cyl(0.011, 0.03, 0.05, std(c, 0.15, { transparent: true, opacity: 0.85 }), 0.1), cyl(0.011, 0.011, 0.04, std(c, 0.15), 0.14)),
  ball: (r = 0.036, c = 0xc8382a) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), std(c, 0.5)); m.castShadow = true; return make({ at: [0, 0, 0], axis: [0, 1, 0], r }, m); },
  coin: () => { const m = cyl(0.014, 0.014, 0.0025, std(0xd8b04a, 0.25, { metalness: 0.9 }), 0.01, 0, 0, 32); m.rotation.x = Math.PI / 2; return make({ at: [0, 0, 0], axis: [0, 1, 0], out: [0, 0, 1], tip: [0, 0.024, 0] }, m); },
  // printed papers read the right way from both sides (the back face shows the same page, un-mirrored)
  paper: (w = 0.15, h = 0.2, map = null) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 8, 8), std(0xf4efe2, 0.9, { side: map ? THREE.FrontSide : THREE.DoubleSide, map })); m.position.y = h * 0.42; const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, 0.012 * Math.sin(P.getX(i) * 18) - 0.25 * Math.max(0, P.getY(i) + h * 0.1) ** 2); m.geometry.computeVertexNormals(); m.castShadow = true;
    const parts = [m]; if (map) { const bm = map.clone(); bm.wrapS = THREE.RepeatWrapping; bm.repeat.x = -1; bm.offset.x = 1; bm.needsUpdate = true; const b = new THREE.Mesh(m.geometry, std(0xf4efe2, 0.9, { side: THREE.BackSide, map: bm })); b.position.copy(m.position); parts.push(b); }
    return make({ at: [0, 0, 0], axis: [0, 1, 0], out: [0, 0, 1], tip: [0, h * 0.8, 0] }, ...parts); },
  // a closed leather case carried by its top handle: it hangs below the fist (take(s, 'r', 'briefcase'))
  briefcase: (color = 0x4a2a18) => { const L = std(color, 0.55), B = std(0xc8a058, 0.3, { metalness: 0.8 }), W = 0.44, H = 0.32, D = 0.1;
    return make({ at: [0, 0, 0], axis: [1, 0, 0], r: 0.011, out: [0, -1, 0], tip: [0, -0.2, 0] }, box(W, H, D, L, 0, -0.035 - H / 2), cyl(0.011, 0.011, 0.13, L, 0, 0, 0, 10).rotateZ(Math.PI / 2),
      box(0.02, 0.035, 0.02, L, -0.065, -0.018), box(0.02, 0.035, 0.02, L, 0.065, -0.018), box(0.035, 0.025, 0.012, B, -W * 0.3, -0.06, D / 2 + 0.006), box(0.035, 0.025, 0.012, B, W * 0.3, -0.06, D / 2 + 0.006)); },
  book: (c = 0x7a2a22) => make({ at: [0, 0, -0.01], axis: [0, 0, 1], out: [0, 1, 0], tip: [0, 0.1, 0.02] }, box(0.15, 0.21, 0.004, std(c, 0.7), 0, 0, 0), box(0.15, 0.21, 0.004, std(c, 0.7), 0, 0, 0.03), box(0.142, 0.202, 0.026, std(0xf0ead8, 0.9), 0.002, 0, 0.015)),
};
export const gripKind = { pen: 'pen', scalpel: 'pen', brush: 'pen', spoon: 'pen', syringe: 'pen', scissors: 'pen', knife: 'bar', hammer: 'bar', torch: 'bar', stick: 'bar', phone: 'bar', handset: 'bar', mug: 'mug', cup: 'cup', bottle: 'cup', ball: 'ball', coin: 'card', paper: 'card', book: 'tray', briefcase: 'bar' };
// s = person: take(s, 'r', 'mug') makes the thing and puts it in the hand
export function take(s, q, name, ...a) { const t = TOOLS[name](...a); s.grab(q, t, gripKind[name]); return t; }
