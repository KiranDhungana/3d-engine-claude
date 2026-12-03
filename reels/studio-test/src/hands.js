// Cartoon hands with jointed fingers, for stick figures (small) and for macro shots (a big hand and forearm).
//   const h = makeHand({ side: 'r', color: 0xf2c9a5, sleeve: 0x2c63b8 }); scene.add(h); h.pose('pinch'); h.pose('open', 'fist', k)
// The hand's wrist is at the origin, the fingers point up (+y) and the palm faces +z. The forearm (and sleeve) runs down -y.
// Poses: relaxed open fist point pinch grip peace thumbsUp claw flat. handParts() is the bare hand used inside makeStick.
import * as THREE from 'three';

// per pose: curl of [index, middle, ring, little] (0 straight .. 1 curled), thumb curl, thumb swing out (0 tucked .. 1 out), finger spread
const POSES = {
  relaxed: { f: [0.25, 0.3, 0.35, 0.4], th: 0.2, out: 0.5, sp: 0.1 },
  open: { f: [0, 0, 0, 0], th: 0, out: 0.9, sp: 0.35 },
  flat: { f: [0, 0, 0, 0], th: 0, out: 0.2, sp: 0 },
  fist: { f: [1, 1, 1, 1], th: 0.9, out: 0.2, sp: 0 },
  point: { f: [0, 1, 1, 1], th: 0.8, out: 0.3, sp: 0 },
  pinch: { f: [0.55, 0.75, 0.9, 1], th: 0.55, out: 0.75, sp: 0 },
  grip: { f: [0.7, 0.72, 0.75, 0.78], th: 0.45, out: 0.6, sp: 0.05 },
  peace: { f: [0, 0, 1, 1], th: 0.8, out: 0.3, sp: 0.4 },
  thumbsUp: { f: [1, 1, 1, 1], th: -0.2, out: 1.2, sp: 0 },
  claw: { f: [0.55, 0.55, 0.55, 0.55], th: 0.4, out: 0.8, sp: 0.4 },
};
const mix = (a, b, k) => ({ f: a.f.map((x, i) => x + (b.f[i] - x) * k), th: a.th + (b.th - a.th) * k, out: a.out + (b.out - a.out) * k, sp: a.sp + (b.sp - a.sp) * k });

function cap(r, len, mat) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), mat); m.position.y = len / 2; return m; }

// a bare hand; W = palm width. side 1 = left hand, -1 = right hand (thumb on the inside)
export function handParts(mat, { W = 0.07, side = -1 } = {}) {
  const g = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.SphereGeometry(W * 0.5, 20, 14), mat); palm.scale.set(1, 1.05, 0.5); palm.position.y = W * 0.45; g.add(palm);
  const fingers = [];
  const lens = [1.0, 1.08, 1.0, 0.82];
  for (let i = 0; i < 4; i++) {
    const base = new THREE.Group(); base.position.set(side * (-W * 0.36 + i * W * 0.24), W * 0.9, 0); g.add(base);
    let parent = base; const segs = [];
    for (let s = 0; s < 3; s++) {
      const L = W * [0.32, 0.24, 0.2][s] * lens[i], r = W * [0.11, 0.1, 0.09][s];
      const j = new THREE.Group(); if (s) j.position.y = W * [0.32, 0.24, 0.2][s - 1] * lens[i]; parent.add(j); j.add(cap(r, L, mat)); segs.push(j); parent = j;
    }
    fingers.push({ base, segs });
  }
  // thumb: from the inner side of the palm, two segments
  const tb = new THREE.Group(); tb.position.set(side * W * 0.42, W * 0.35, W * 0.06); g.add(tb);
  const t1 = new THREE.Group(); tb.add(t1); t1.add(cap(W * 0.12, W * 0.26, mat));
  const t2 = new THREE.Group(); t2.position.y = W * 0.26; t1.add(t2); t2.add(cap(W * 0.11, W * 0.22, mat));
  g.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  const apply = P => {
    fingers.forEach((F, i) => { F.base.rotation.set(P.f[i] * 1.15, 0, side * (i - 1.5) * P.sp * 0.25, 'XYZ'); F.segs[1].rotation.x = P.f[i] * 1.45; F.segs[2].rotation.x = P.f[i] * 1.2; });
    tb.rotation.set(0.3 + P.th * 0.5, 0, side * (0.55 + P.out * 0.55), 'XYZ'); t1.rotation.x = P.th * 0.7; t2.rotation.x = P.th * 0.9;
  };
  const hand = { group: g, palm, fingers, pose(a = 'relaxed', b = null, k = 1) { const A = POSES[a] || POSES.relaxed; apply(b ? mix(A, POSES[b] || A, k) : A); } };
  hand.pose('relaxed');
  return hand;
}

// a big hand with a forearm and an optional sleeve, for macro shots: makeHand({ side: 'r', color, sleeve, cuff, scale })
export function makeHand({ side = 'r', color = 0xf2c9a5, sleeve = null, cuff = 0xf0efe8, scale = 1, W = 0.09 } = {}) {
  const s = side === 'l' ? 1 : -1, g = new THREE.Group(); g.scale.setScalar(scale);
  const skin = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
  const H = handParts(skin, { W, side: s }); g.add(H.group);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(W * 0.36, W * 4, 6, 16), skin); arm.position.y = -W * 2.1; arm.scale.z = 0.8; g.add(arm);
  if (sleeve != null) {
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(W * 0.52, W * 0.56, W * 3.6, 20), new THREE.MeshStandardMaterial({ color: sleeve, roughness: 0.85 })); sl.position.y = -W * 2.6; g.add(sl);
    if (cuff != null) { const cf = new THREE.Mesh(new THREE.CylinderGeometry(W * 0.54, W * 0.54, W * 0.35, 20), new THREE.MeshStandardMaterial({ color: cuff, roughness: 0.8 })); cf.position.y = -W * 0.75; g.add(cf); }
  }
  g.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
  H.group.userData.tag = 'hand';   // the hand itself is the subject; the forearm may run out of frame
  g.hand = H; g.pose = (a, b, k) => H.pose(a, b, k);
  // a point at the fingertips of the index finger and the thumb (world space), for putting objects in the hand
  g.tip = (which = 'index') => { const F = which === 'thumb' ? null : H.fingers[{ index: 0, middle: 1, ring: 2, little: 3 }[which] || 0]; const o = F ? F.segs[2] : H.group; return o.localToWorld(new THREE.Vector3(0, W * 0.2, 0)); };
  return g;
}
export const HAND_POSES = Object.keys(POSES);
