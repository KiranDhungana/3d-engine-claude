// Performances for makePerson: every beat is a situation, not a frozen pose.
//   const A = actor(person, { seed: 3, mirror: false, tempo: 1, size: 1 });         // each person gets their own rhythm, size and lopsidedness
//   update: A.play(t, [{ at: 0, do: 'awe', face: 'awe', look: V(0, 9, 0) }, { at: 0.9, do: 'cheer', face: 'glee', e: 1.2 }], { T, words, mood: 'joy' });
//   beat:  at (s) | do: an ACTS name, or (u, k) => parts | face: 'grin', 'grin*.6+awe*.4', or (u) => 'name' | e: energy 0.3..1.5
//          look: V, Object3D, fn(t) or 'away' | snap: how fast it arrives (default from e: calm 1.2 .. sharp 3.4) | hands: { l, r } | opt: values for the action
//          speak: true | pose: extra joint angles added on top | armL / armR: { to, pole, palm, w } puts that palm on a point
//   A point is a THREE.Vector3 (world), an Object3D, or a name on the person: mouth chin cheekL cheekR brow templeL templeR crown nape heart belly hipL hipR kneeL kneeR
//   moods (how they breathe, fidget, blink and dart): calm joy tense fear sad tired angry awe
// What it does by itself: springs with overshoot (hips first, hands last), a small wind-up before quick actions, feet planted with leg IK,
// hands that reach their target (arm IK), eyes before head before body, saccades, blinks on changes, uneven faces, breathing, weight shifts, tremble.
// Depends only on t. Every action gets u = seconds since its beat began and k = { e, s, m, opt, t }.
import * as THREE from 'three';
import { FACES } from './person.js';
import { speechAt } from './stick.js';
import { mouthAt } from './lipsync.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { sin, cos, abs, max, min, PI, exp } = Math, TAU = PI * 2;
const c01 = x => max(0, min(1, x)), ss = (x, a, b) => { const k = c01((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const hash = n => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const noise = (x, s = 0) => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return (hash(i + s * 57.3) * (1 - k) + hash(i + 1 + s * 57.3) * k) * 2 - 1; };
const pulse = (u, at, a = 0.12, d = 0.4) => (u < at ? 0 : u < at + a ? ss(u, at, at + a) : exp(-(u - at - a) / (d * 0.5)));   // a quick hit that dies away
const spring = (u, f, z) => { if (u <= 0) return 0; const w = TAU * f, wd = w * Math.sqrt(1 - z * z); return 1 - exp(-z * w * u) * (cos(wd * u) + (z * w / wd) * sin(wd * u)); };
const lerp = (a, b, k) => a + (b - a) * k;

// ---------- actions: (u, k) -> { joints..., pel:[x,y,z], footL/footR:[x,y,z], armL/armR:{to,pole,palm,w}, hands, sit, fk } ----------
// arms: x- forward/up, l z+ outward; elbows x- bend; pel and feet in metres from where the person stands
const REST = { lSh: [0.06, 0, 0.13], rSh: [0.03, 0, -0.14], lEl: [-0.28, 0, 0], rEl: [-0.34, 0, 0] };
const arc = (n, f) => n.map(f);
export const ACTS = {
  stand: () => ({ ...REST }),
  relaxed: (u, k) => ({ ...REST, pel: [0.035, -0.012, 0], pelvis: [0, 0, 0.04], spine: [0, 0, -0.06], lSh: [0.1, 0, 0.1], rEl: [-0.5, 0, 0] }),
  // ---- joy ----
  cheer: (u, k) => { const f = 1.55 + k.s * 0.25, p = (u * f) % 1, up = u < 0 ? 0 : max(0, sin(p * TAU - 0.5)), dn = max(0, -sin(p * TAU - 0.5)), j = up * 0.2 * k.e, c = dn * 0.085 * k.e, sw = sin(u * f * PI);
    return { pel: [0.03 * sw, j - c, 0.02 * up], footL: [0, j * 0.95, 0], footR: [0, j * 0.85, -0.05 * up], spine: [-0.1 * up + 0.14 * dn, 0.1 * sw, 0.06 * sw], chest: [-0.08 * up, 0, 0.05 * sw], head: [-0.22 + 0.2 * dn, 0.12 * sw, 0.08 * sw],
      lSh: [-0.25, 0, 2.35 + 0.35 * up - 0.45 * dn], rSh: [-0.3, 0, -2.2 - 0.4 * up + 0.5 * dn], lEl: [-0.25 - 0.75 * dn, 0, 0.1], rEl: [-0.3 - 0.9 * dn, 0, -0.1], lWr: [0, 0, 0.25 * sw], rWr: [0, 0, -0.2 * sw], hands: up > 0.4 ? 'open' : 'claw' }; },
  pump: (u, k) => { const f = 2.1 + k.s * 0.3, a = sin(u * f * TAU), h = max(0, a), tw = 0.22 * a; return { pel: [-0.03, -0.05 * max(0, -a) * k.e, 0], pelvis: [0, -0.06 * a, 0], spine: [-0.05, tw, -0.06], chest: [0, tw * 0.6, 0], head: [-0.15 - 0.05 * a, -tw * 0.6, 0.06], rSh: [-2.1 - 0.5 * h, 0, -0.3], rEl: [-1.5 + 1.25 * h, 0, 0], lSh: [0.25, 0, 0.3], lEl: [-1.35, 0, -0.3], hands: { l: 'fist', r: 'fist' }, footR: [0, 0, -0.07] }; },
  jump: (u, k) => { const T = 0.72, n = Math.floor(u / T), p = (u - n * T) / T, air = p > 0.28 && p < 0.82 ? sin((p - 0.28) / 0.54 * PI) : 0, cr = p <= 0.28 ? sin(p / 0.28 * PI) : p >= 0.82 ? sin((p - 0.82) / 0.18 * PI) * 0.7 : 0, j = air * 0.34 * k.e; return { pel: [0, j - 0.13 * cr, 0], footL: [0, j * 1.1 + air * 0.06, -0.08 * air], footR: [0, j, -0.16 * air], spine: [0.22 * cr - 0.12 * air, 0, 0], head: [-0.2 * air + 0.1 * cr, 0.1 * sin(u * 3), 0], lSh: [0.35 * cr - 0.3 * air, 0, 0.3 + 2.2 * air], rSh: [0.35 * cr - 0.5 * air, 0, -0.3 - 2.0 * air], lEl: [-0.5 - 0.5 * cr, 0, 0], rEl: [-0.6 - 0.5 * cr, 0, 0], hands: 'fist' }; },
  clap: (u, k) => { const f = 2.6 + k.s * 0.5, o = 0.05 + 0.13 * abs(sin(u * f * PI)); return { pel: [0.02 * sin(u * f), -0.02 * abs(sin(u * f * PI)), 0], spine: [0.02, 0.06 * sin(u * 2), 0.04 * sin(u * 2.2)], head: [-0.2, 0.08 * sin(u * 2), 0.06 * sin(u * 2.6)], armL: { to: { on: 'heart', off: [o, 0.1, 0.3] }, pole: [0.7, -0.7, 0], palm: [-1, 0, 0] }, armR: { to: { on: 'heart', off: [-o, 0.13, 0.3] }, pole: [-0.7, -0.7, 0], palm: [1, 0, 0] }, hands: 'flat' }; },
  pointUp: (u, k) => { const w = sin(u * 5 + k.s) * 0.07, p = pulse(u, 0.15, 0.1, 0.5); return { pel: [0.03, 0, -0.02], spine: [-0.14 - 0.05 * p, -0.12, 0.05], head: [-0.36, 0.1, 0.05], rSh: [-2.45 + w, 0, -0.3 - 0.15 * p], rEl: [-0.25 + 0.2 * p, 0, 0], rWr: [0.1 * w, 0, 0], lSh: [0.1, 0, 0.35], lEl: [-0.8, 0, -0.2], hands: { r: 'point', l: 'open' } }; },
  nudge: (u, k) => { const a = pulse(u, 0.2, 0.15, 0.6), b = pulse(u, 0.75, 0.15, 0.6); return { ...REST, pelvis: [0, 0.2, 0], spine: [0, 0.35, 0.08], chest: [0, 0.25, 0], head: [-0.08, 0.5, 0.1], lSh: [-0.5 - 0.35 * (a + b), 0, 0.55], lEl: [-1.1 + 0.4 * (a + b), 0, 0], rSh: [-1.9, 0, -0.55], rEl: [-0.4, 0, 0], hands: { r: 'point', l: 'open' } }; },
  laughBend: (u, k) => { const h = 0.5 + 0.5 * sin(u * 13), b = ss(u, 0.1, 0.5); return { pel: [0, -0.05 * b, -0.04 * b], spine: [0.28 * b + 0.05 * h, 0, 0.05], chest: [0.06 * h, 0, 0], head: [-0.22 + 0.06 * h, 0.12 * sin(u * 2), 0.1], armL: { to: 'belly', pole: [0.8, -0.2, -0.5], palm: [0, 0, -1] }, rSh: [0.1 - 0.5 * ss(u, 0.7, 0.9), 0, -0.45], rEl: [-0.9 + 0.4 * h, 0, 0], hands: { l: 'open', r: 'claw' } }; },
  // ---- wonder and shock ----
  awe: (u, k) => { const g = ss(u, 0, 1.4); return { pel: [0.02, 0, -0.035 * g], spine: [-0.14 * g, 0.04 * sin(u), 0.02], chest: [-0.1 * g, 0, 0], head: [-0.16 - 0.2 * g, 0.14 * sin(u * 0.9 + k.s), 0.06], lSh: [0.12 - 0.15 * g, 0, 0.2 + 0.32 * g], rSh: [0.12 - 0.2 * g, 0, -0.18 - 0.26 * g], lEl: [-0.5 - 0.35 * g, 0, 0.25], rEl: [-0.35 - 0.5 * g, 0, -0.2], lWr: [0, 0, 0.2 * g], hands: 'open' }; },
  handToHeart: (u, k) => ({ ...ACTS.awe(u, k), armR: { to: { on: 'heart', off: [0.02, 0.0, 0.02] }, pole: [-0.8, -0.5, -0.1], palm: [0.2, 0, -1] }, hands: { r: 'open', l: 'open' } }),
  handsOnHead: (u, k) => { const s = sin(u * 1.6) * 0.1; return { pel: [0, -0.015, -0.03], spine: [-0.08, s, 0.02], head: [-0.06, s * 1.4, 0.05 * sin(u * 2.1)], armL: { to: { on: 'templeL', off: [0.03, 0.08, -0.07] }, pole: [1, 0.15, 0.25], palm: [-1, 0, 0] }, armR: { to: { on: 'templeR', off: [-0.03, 0.08, -0.07] }, pole: [-1, 0.05, 0.25], palm: [1, 0, 0] }, hands: 'claw' }; },
  gasp: (u, k) => { const b = ss(u, 0, 0.35), h = pulse(u, 0, 0.1, 0.9); return { pel: [0, -0.03 * h, -0.07 * b], footR: [0, 0, -0.15 * b], spine: [-0.12 * b, 0.06, 0], chest: [-0.12 * h, 0, 0], head: [0.02, 0.06 * sin(u * 2), 0.04], armR: { to: { on: 'mouth', off: [0, -0.01, 0.03] }, pole: [-0.9, -0.6, 0.1], palm: [0, 0, -1] }, armL: { to: { on: 'heart', off: [0.0, -0.1, 0.04] }, pole: [0.9, -0.5, 0], palm: [0, 0, -1] }, hands: { r: 'open', l: 'claw' } }; },
  startle: (u, k) => { const h = pulse(u, 0, 0.08, 0.6), b = ss(u, 0.02, 0.25); return { pel: [0, -0.07 * h, -0.1 * b], footL: [0, 0.09 * pulse(u, 0.02, 0.1, 0.25), -0.18 * b], spine: [-0.2 * h, 0.12 * h, 0], chest: [-0.1 * h, 0, 0], neck: [0.1 * h, 0, 0], head: [-0.12 * h, 0.1, 0.06], lSh: [-0.85 * b, 0, 0.5 + 0.35 * h], rSh: [-0.65 * b, 0, -0.5 - 0.45 * h], lEl: [-1.55 * b, 0, 0.2], rEl: [-1.35 * b, 0, -0.3], lWr: [-0.5 * h, 0, 0], rWr: [-0.6 * h, 0, 0], hands: 'claw' }; },
  disbelief: (u, k) => { const w = ss(u, 0.1, 0.5), s = sin(u * 5.5) * exp(-u * 0.4); return { pel: [0.03, 0, 0], spine: [0.02, 0.05, 0.04], head: [0.06, 0.2 * s, 0.1], lSh: [-0.35, 0, 0.35 * w + 0.1], rSh: [-0.3, 0, -0.45 * w - 0.1], lEl: [-1.15 * w, 0, 0.55], rEl: [-0.95 * w, 0, -0.6], lWr: [0, 0, 0.35], rWr: [0, 0, -0.35], hands: 'open' }; },
  // ---- fear and weather ----
  shield: (u, k) => { const a = k.opt.hit || 0.43, fl = [0, 1, 2, 3, 4, 5].reduce((q, i) => q + pulse(u, 0.12 + i * a + hash(i + k.s) * 0.2, 0.05, 0.26) * (hash(i * 3 + k.s) > 0.5 ? 1 : -1), 0), af = min(1, abs(fl)); return { pel: [0.06 * fl, -0.12 - 0.07 * af, -0.04], footL: [0.06, 0, 0.1], footR: [-0.07, 0, -0.08], spine: [0.26 + 0.1 * af, 0.16 * fl, 0.12 * fl], head: [0.22, -0.2 * fl, -0.1 * fl], armL: { to: { on: 'brow', off: [0.09, 0.1 - 0.03 * af, 0.17] }, pole: [0.8, -0.3, 0.6], palm: [0, 0.4, 1] }, armR: { to: { on: 'crown', off: [-0.08, 0.07, 0.09 + 0.03 * fl] }, pole: [-0.9, 0.1, 0.5], palm: [0, 0.8, 0.6] }, hands: 'open' }; },
  swat: (u, k) => { const a = sin(u * 8.4 + k.s), b = sin(u * 8.4 + k.s + 2.1); return { pel: [0.05 * a, -0.08, 0], footL: [0.05, 0, 0.06], footR: [-0.05, 0, -0.06], spine: [0.1, 0.34 * a, 0.08 * b], chest: [0, 0.2 * a, 0], head: [0.1, -0.35 * a, 0.12 * b], lSh: [-1.55 + 0.5 * b, 0, 0.5 + 0.6 * a], rSh: [-1.6 - 0.45 * a, 0, -0.5 + 0.6 * b], lEl: [-1.0 + 0.6 * a, 0, 0], rEl: [-1.0 + 0.7 * b, 0, 0], hands: 'open' }; },
  stagger: (u, k) => { const a = sin(u * 6), d = exp(-u * 0.7); return { pel: [0.08 * a * d, -0.07, -0.1 * ss(u, 0, 0.4)], footL: [0.05, 0.1 * pulse(u, 0.05, 0.1, 0.2), -0.2 * ss(u, 0.05, 0.25)], footR: [-0.08, 0.1 * pulse(u, 0.38, 0.1, 0.2), -0.26 * ss(u, 0.38, 0.6)], spine: [-0.16 * d, 0.2 * a * d, 0.16 * a * d], head: [0.12, -0.2 * a * d, -0.12 * a * d], lSh: [-0.5, 0, 0.9 + 0.5 * a * d], rSh: [-0.4, 0, -1.0 + 0.5 * a * d], lEl: [-0.6, 0, 0], rEl: [-0.7, 0, 0], hands: 'open' }; },
  cower: (u, k) => ({ pel: [0, -0.24, -0.06], footL: [0.08, 0, 0.12], footR: [-0.08, 0, -0.1], spine: [0.5, 0.1 * sin(u * 3), 0], head: [0.3, 0, 0.1], armL: { to: { on: 'nape', off: [0.05, 0.06, 0] }, pole: [0.7, 0.4, 0.8] }, armR: { to: { on: 'crown', off: [-0.02, 0.04, -0.03] }, pole: [-0.7, 0.5, 0.8] }, hands: 'open' }),
  run: (u, k) => { const f = (k.opt.f || 1.55) * TAU, s = sin(u * f + k.s), c = cos(u * f + k.s), b = abs(c); return { fk: true, drop: -0.05 + 0.05 * b, pelvis: [0, 0.14 * s, 0.05 * c], spine: [0.24, -0.2 * s, 0], chest: [0, -0.12 * s, 0], head: [-0.05, 0.1 * s, 0], lHip: [-0.72 * s - 0.22, 0, 0.03], rHip: [0.72 * s - 0.22, 0, -0.03], lKn: [0.35 + 0.85 * max(0, -c), 0, 0], rKn: [0.35 + 0.85 * max(0, c), 0, 0], lAn: [0.2 * c, 0, 0], rAn: [-0.2 * c, 0, 0], lSh: [0.75 * s, 0, 0.12], rSh: [-0.75 * s, 0, -0.12], lEl: [-1.35 - 0.2 * s, 0, 0], rEl: [-1.35 + 0.2 * s, 0, 0], hands: 'fist' }; },
  runCover: (u, k) => { const r = ACTS.run(u, k); return { ...r, spine: [0.42, r.spine[1] * 0.6, 0], armL: { to: { on: 'crown', off: [0.02, 0.06, 0.02] }, pole: [0.7, 0.3, 0.7], palm: [0, 1, 0] }, hands: { l: 'open', r: 'fist' } }; },
  // ---- worry, sadness ----
  wring: (u, k) => { const a = u * 4.2, x = 0.02 * sin(a), y = 0.018 * cos(a); return { pel: [0.03, -0.01, 0], spine: [0.1, 0.03 * sin(u), 0.03], head: [0.1, 0.1 * sin(u * 0.9), 0.06], armL: { to: { on: 'belly', off: [0.03 + x, 0.14 + y, 0.17] }, pole: [0.9, -0.5, -0.2], palm: [-0.6, 0.2, -0.6] }, armR: { to: { on: 'belly', off: [-0.03 + y, 0.13 - x, 0.2] }, pole: [-0.9, -0.5, -0.2], palm: [0.6, 0, -0.7] }, hands: 'pinch' }; },
  rubNeck: (u, k) => { const s = sin(u * 6) * 0.02; return { ...REST, pel: [-0.04, -0.01, 0], pelvis: [0, 0, -0.05], spine: [0.06, 0.05, 0.08], head: [0.16, -0.18 + 0.06 * sin(u * 2), 0.14], armR: { to: { on: 'nape', off: [-0.03 + s, 0.02 + s, -0.0] }, pole: [-1, 0.35, 0.3], palm: [0, 0, 1] }, hands: { r: 'open' } }; },
  faceRub: (u, k) => { const d = 0.05 * ss(u, 0.35, 1.0); return { ...REST, spine: [0.16, 0, 0.03], head: [0.24, 0.05 * sin(u * 2), 0.04], armR: { to: { on: 'brow', off: [0, 0.02 - d, 0.02] }, pole: [-0.6, -0.8, 0.3], palm: [0, 0, -1] }, hands: { r: 'open' } }; },
  deflate: (u, k) => { const g = ss(u, 0, 1.1), br = pulse(u, 0.0, 0.25, 0.5); return { pel: [0.03 * g, -0.03 * g, -0.01], spine: [0.2 * g - 0.12 * br, 0, 0.03], chest: [0.14 * g - 0.14 * br, 0, 0], neck: [0.1 * g, 0, 0], head: [0.24 * g, 0.06, 0.07 * g], lSh: [-0.1 * g, 0, 0.06], rSh: [-0.1 * g, 0, -0.06], lEl: [-0.12, 0, 0], rEl: [-0.14, 0, 0] }; },
  bow: (u, k) => { const b = sin(u * 1.1 + k.s) * 0.02; return { pel: [0.02, 0, 0], spine: [0.1 + b, 0, 0.01], neck: [0.14, 0, 0], head: [0.3 + 0.08 * ss(u, 0.4, 1.6), 0.05, 0.03], armL: { to: { on: 'belly', off: [0.03, 0.02, 0.13] }, pole: [0.9, -0.5, -0.4], palm: [-0.2, 0, -1] }, armR: { to: { on: 'belly', off: [-0.03, 0.0, 0.16] }, pole: [-0.9, -0.5, -0.4], palm: [0.2, 0, -1] }, hands: 'flat' }; },
  comfort: (u, k) => { const pt = 0.02 * max(0, sin(u * 5)) * ss(u, 0.5, 0.7); return { spine: [0.06, 0.18, 0.05], head: [0.2, 0.3, 0.06], rSh: [0.02, 0, -0.1], rEl: [-0.2, 0, 0], lSh: [-0.3, 0, 0.7], armL: { to: k.opt.to, pole: [0.6, -0.8, -0.3], off: [0, pt, 0] }, hands: { l: 'open', r: 'relaxed' } }; },
  // ---- thinking, pride, showing off ----
  think: (u, k) => { const s = sin(u * 2.4) * 0.012; return { pel: [0.045, -0.01, 0], pelvis: [0, 0, 0.05], spine: [0.04, -0.08, -0.05], head: [-0.06, 0.16 + 0.05 * sin(u), 0.1], armR: { to: { on: 'chin', off: [0, -0.02 + s, 0.015] }, pole: [-0.4, -1, 0.2], palm: [0.2, 0, -1] }, armL: { to: { on: 'belly', off: [-0.1, 0.1, 0.1] }, pole: [0.9, -0.6, -0.3], palm: [0, 0.5, -0.8] }, hands: { r: 'pinch', l: 'relaxed' } }; },
  eureka: (u, k) => { const p = pulse(u, 0, 0.1, 0.5), b = abs(sin(u * 7)) * exp(-u * 1.6); return { pel: [0, 0.03 * p + 0.04 * b, 0], footL: [0, 0.03 * b, 0], footR: [0, 0.02 * b, 0], spine: [-0.1 * p, -0.1, -0.03], chest: [-0.12 * p, 0, 0], head: [-0.12 - 0.1 * p, 0.05, -0.06], rSh: [-2.15 - 0.3 * p, 0, -0.32], rEl: [-0.75 + 0.45 * p, 0, 0], lSh: [0.1, 0, 0.25 + 0.3 * p], lEl: [-0.8, 0, 0.1], hands: { r: 'point', l: 'open' } }; },
  hipsProud: (u, k) => { const r = sin(u * 3.2) * 0.02; return { pel: [0, 0.012 + r * 0.4, r], footL: [0.05, 0, 0.02], footR: [-0.05, 0, 0], spine: [-0.1, 0.1 * sin(u * 1.3), 0], chest: [-0.12, 0, 0], head: [-0.14, 0.14 * sin(u * 1.3), 0.04], armL: { to: { on: 'hipL', off: [0.05, 0.03, 0.02] }, pole: [1, 0.1, -0.45] }, armR: { to: { on: 'hipR', off: [-0.05, 0.03, 0.02] }, pole: [-1, 0.1, -0.45] }, hands: 'fist' }; },
  showman: (u, k) => { const a = sin(u * 2.6), b = sin(u * 2.6 + 0.8); return { pel: [0.06 * a, -0.02 * abs(a), 0], pelvis: [0, 0.14 * a, 0], spine: [-0.06, 0.2 * a, -0.06 * a], chest: [-0.06, 0.14 * a, 0], head: [-0.12, 0.28 * b, 0.07 * a], lSh: [-0.75 - 0.3 * a, 0, 0.95 + 0.45 * b], rSh: [-0.75 + 0.35 * a, 0, -0.95 + 0.4 * b], lEl: [-0.75 + 0.35 * b, 0, 0.35], rEl: [-0.75 - 0.35 * b, 0, -0.35], lWr: [-0.2 * a, 0, 0.4], rWr: [0.2 * a, 0, -0.4], hands: 'open' }; },
  beckon: (u, k) => { const w = sin(u * 9) * 0.5; return { ...REST, pel: [0, -0.02, 0.03], spine: [0.1, -0.15, 0], head: [-0.05, 0.12, 0.08], rSh: [-1.25, 0, -0.35], rEl: [-1.1 + w, 0, 0], rWr: [w * 0.6, 0, 0], lSh: [0.15, 0, 0.35], lEl: [-1.0, 0, 0], hands: { r: 'open', l: 'fist' } }; },
  // ---- hands at work ----
  work: (u, k) => { const a = sin(u * 5.2 + k.s), o = k.opt; return { pel: [0.02 * a, -0.04, 0.03], footL: [0.04, 0, 0.08], footR: [-0.03, 0, -0.06], spine: [0.16 + 0.03 * a, 0.05 * a, 0], head: [0.06, 0.05 * a, 0.05], armL: { to: o.l, pole: [0.8, -0.7, -0.2], off: [0, 0.012 * a, 0] }, armR: { to: o.r, pole: [-0.8, -0.7, -0.2], off: [0.02 * a, 0.015 * cos(u * 5.2), 0] }, hands: { l: 'grip', r: 'pinch' } }; },
  wipeBrow: (u, k) => { const s = sin(ss(u, 0.15, 0.7) * PI - PI / 2) * 0.07; return { ...REST, spine: [-0.06, 0.06, 0.02], head: [-0.08, 0.1, 0.1], armR: { to: { on: 'brow', off: [s, 0.02, 0.02] }, pole: [-0.9, 0.0, 0.4], palm: [0, 0.2, 1] }, lSh: [0.1, 0, 0.3], lEl: [-0.6, 0, 0], hands: { r: 'relaxed', l: 'open' } }; },
  pull: (u, k) => { const p = k.opt.k(k.t), e = k.e, q = k.opt.rest ? 0 : 1; return { pel: [0.05 * p, -0.1 * p * e, 0.05 * p], pelvis: [0, -0.14 * p, 0], footL: [0.05, 0, -0.05], footR: [-0.09, 0.07 * max(0, p - 0.75) * 4 * 0.25, 0.1], spine: [-0.1 + 0.32 * p, -0.14 + 0.26 * p, 0.1 - 0.12 * p], chest: [-0.06 + 0.14 * p, 0.08 * p, 0], head: [-0.12 + 0.16 * p, 0.06 - 0.1 * p, -0.07 * p], lSh: [-2.75 + 1.15 * p, 0, 0.16], lEl: [-0.22 - 1.05 * p, 0, 0], rSh: [-0.25 - 0.5 * p, 0, (-0.9 - 0.9 * p - 0.5 * q * sin(u * 3)) * 1], rEl: [-0.9 + 0.5 * p, 0, -0.3 * p], rWr: [0, 0, -0.3 * p], hands: { l: 'grip', r: p > 0.5 ? 'fist' : 'open' } }; },
  binos: (u, k) => { const y = sin(u * 1.5) * 0.4; return { pel: [0.03, -0.02, 0], footL: [0.06, 0, 0.06], footR: [-0.06, 0, -0.04], pelvis: [0, y * 0.25, 0], spine: [0.04, y * 0.4, 0], chest: [0, y * 0.3, 0], head: [0.02, 0.05, 0.02 * sin(u * 3)], armL: { to: { on: 'mouth', off: [0.05, 0.07, 0.1] }, pole: [0.9, -0.8, 0.1] }, armR: { to: { on: 'mouth', off: [-0.05, 0.07, 0.1] }, pole: [-0.9, -0.8, 0.1] }, hands: 'grip' }; },
  lowerAndShake: (u, k) => { const s = sin(u * 5.5) * exp(-u * 0.5) * 0.24; return { pel: [0.03, -0.015, -0.01], spine: [0.1, 0.05, 0], neck: [0.06, 0, 0], head: [0.14, s, 0.04], lSh: [-0.5, 0, 0.1], rSh: [0.02, 0, -0.1], lEl: [-1.2, 0, -0.2], rEl: [-0.2, 0, 0], hands: { l: 'grip', r: 'relaxed' } }; },
  mic: (u, k) => { const n = sin(u * 3.2 + k.s); return { pel: [0, -0.04, 0.07 + 0.015 * n], footR: [0, 0, 0.16], spine: [0.16 + 0.03 * n, 0.2, 0], head: [0.06 + 0.05 * sin(u * 6 + k.s), -0.15, 0.1], rSh: [-1.2 + 0.05 * n, 0, 0.12], rEl: [-0.35 - 0.08 * n, 0, 0], lSh: [-0.35, 0, 0.35], lEl: [-1.3 + 0.2 * n, 0, 0.5 + 0.2 * n], hands: { r: 'grip', l: 'open' } }; },
  // ---- sitting (feet free, root placed by the shot) ----
  drive: (u, k) => { const o = k.opt, st = (o.steer ? o.steer(k.t) : 0.12 * sin(u * 4)), j = o.jolt ? pulse(u, o.jolt === true ? 0 : o.jolt, 0.07, 0.4) : 0, w = o.wheel, r = 0.17, a = st; const pt = s => (w ? { obj: w, off: [s * r, 0.01, 0.02] } : null); return { fk: true, sitFK: true, drop: -0.45, pelvis: [0, 0, 0.04 * st], spine: [0.12 + 0.3 * j, 0.06 * st, -0.14 * st], chest: [0.1 * j, 0, -0.06 * st], head: [-0.12 + 0.26 * j + 0.03 * sin(u * 9), -0.2 * st, 0.12 * st], ...(w ? { armL: { to: pt(1), pole: [0.8, -0.8, 0] }, armR: { to: pt(-1), pole: [-0.8, -0.8, 0] } } : { lSh: [-1.15 - 0.2 * st, 0, 0.12], rSh: [-1.15 + 0.2 * st, 0, -0.12], lEl: [-0.55, 0, 0], rEl: [-0.55, 0, 0] }), hands: 'grip' }; },
  honk: (u, k) => { const s = max(0, sin(u * 9)); const d = ACTS.drive(u, k); return { ...d, spine: [0.2 + 0.08 * s, -0.1, 0.04], head: [-0.1 + 0.1 * s, 0.22 * sin(u * 3), 0.1], armR: undefined, rSh: [-1.5 + 0.5 * s, 0, -0.1], rEl: [-1.0 + 0.5 * s, 0, 0], hands: { l: 'grip', r: 'flat' } }; },
  sitSlump: (u, k) => { const b = sin(u * 1.6) * 0.02; return { fk: true, sitFK: true, drop: -0.45, spine: [0.42 + b, 0.04 * sin(u * 0.8), 0.02], head: [-0.04, 0.06 * sin(u * 1.3), 0.06], armL: { to: 'kneeL', pole: [0.9, 0, -0.5] }, armR: { to: 'kneeR', pole: [-0.9, 0, -0.5] }, hands: 'relaxed' }; },
  sitHeadInHands: (u, k) => ({ fk: true, sitFK: true, drop: -0.45, spine: [0.58, 0, 0.02], chest: [0.1, 0, 0], head: [0.2, 0.12 * sin(u * 4) * exp(-u), 0], armL: { to: { on: 'templeL', off: [0.03, 0.01, 0.03] }, pole: [0.5, -1, 0.3], palm: [-1, 0, 0] }, armR: { to: { on: 'templeR', off: [-0.03, 0.01, 0.03] }, pole: [-0.5, -1, 0.3], palm: [1, 0, 0] }, hands: 'open' }),
  // ---- talk with the hands ----
  explain: (u, k) => { const a = sin(u * 3.1 + k.s), b = sin(u * 4.3 + k.s * 2); return { pel: [0.03 * a, -0.01, 0], spine: [0.04, 0.08 * a, 0.03 * b], head: [0.02 * b, 0.08 * a, 0.06 * b], lSh: [-0.45 - 0.2 * a, 0, 0.25 + 0.12 * b], rSh: [-0.5 + 0.2 * b, 0, -0.25], lEl: [-1.35 + 0.3 * a, 0, 0.2], rEl: [-1.3 - 0.3 * b, 0, -0.25], lWr: [0.2 * b, 0, 0.2], rWr: [0.2 * a, 0, -0.2], hands: 'open' }; },
  pointAt: (u, k) => { const j = pulse(u, 0.06, 0.08, 0.35); return { pel: [0.02, -0.02, 0.05], footL: [0, 0, 0.12], spine: [0.06 + 0.05 * j, -0.1, 0.03], head: [-0.03, 0, 0.05], lSh: [0.1, 0, 0.25], lEl: [-0.7, 0, 0], armR: { to: k.opt.to, pole: [-0.6, -0.9, 0], reach: 0.95 }, hands: { r: 'point', l: 'open' } }; },
  coverMouth: (u, k) => ({ ...REST, pel: [-0.03, -0.01, -0.02], spine: [-0.03, 0.05, 0.03], head: [0.05, 0.05 * sin(u * 1.4), 0.07], armL: { to: { on: 'mouth', off: [0.01, -0.01, 0.025] }, pole: [0.6, -0.9, 0.2], palm: [0, 0, -1] }, armR: { to: { on: 'belly', off: [0.08, 0.1, 0.11] }, pole: [-0.9, -0.5, -0.3], palm: [0, 0.4, -0.9] }, hands: { l: 'open', r: 'relaxed' } }),
};
const MOODS = { calm: { br: 0.24, ba: 0.012, sway: 1, tr: 0, sac: 1, bl: 3.2, face: 0.5 }, joy: { br: 0.5, ba: 0.018, sway: 1.5, tr: 0, sac: 1.1, bl: 2.6, face: 1.1 }, tense: { br: 0.45, ba: 0.012, sway: 0.6, tr: 0.25, sac: 1.6, bl: 2.2, face: 0.8 }, fear: { br: 0.95, ba: 0.028, sway: 0.8, tr: 1, sac: 2.2, bl: 1.5, face: 1.2 }, sad: { br: 0.2, ba: 0.02, sway: 0.5, tr: 0.15, sac: 0.5, bl: 2.1, face: 0.6 }, tired: { br: 0.3, ba: 0.022, sway: 1.2, tr: 0, sac: 0.5, bl: 1.5, face: 0.5 }, angry: { br: 0.6, ba: 0.02, sway: 0.8, tr: 0.35, sac: 1, bl: 3.4, face: 1.2 }, awe: { br: 0.3, ba: 0.025, sway: 0.7, tr: 0, sac: 0.8, bl: 4.4, face: 0.7 } };
const DELAY = { pel: 0, footL: 0.02, footR: 0.05, pelvis: 0, spine: 0.025, chest: 0.05, neck: 0.04, head: 0.07, lSh: 0.05, rSh: 0.065, lEl: 0.09, rEl: 0.11, lWr: 0.14, rWr: 0.15, drop: 0 };
const JOINTS = ['pelvis', 'spine', 'chest', 'neck', 'head', 'lSh', 'rSh', 'lEl', 'rEl', 'lWr', 'rWr', 'lHip', 'rHip', 'lKn', 'rKn', 'lAn', 'rAn', 'pel', 'footL', 'footR'];
const FD = n => (/brow/.test(n) ? 0 : /eye/.test(n) ? 0.025 : /cheek|nose/.test(n) ? 0.06 : /jaw/.test(n) ? 0.1 : 0.075);
const SWAPLR = n => (/^l[A-Z]/.test(n) ? 'r' + n.slice(1) : /^r[A-Z]/.test(n) ? 'l' + n.slice(1) : n === 'footL' ? 'footR' : n === 'footR' ? 'footL' : n === 'armL' ? 'armR' : n === 'armR' ? 'armL' : n);
const flipName = n => (typeof n === 'string' ? n.replace(/([LR])$/, (m) => (m === 'L' ? 'R' : 'L')) : n);
function mirrored(p) {
  const o = {}; for (const k in p) { const v = p[k]; if (v === undefined) continue; const n = SWAPLR(k);
    if (k === 'hands') o.hands = typeof v === 'string' ? v : { l: v.r, r: v.l };
    else if (k === 'armL' || k === 'armR') { const fx = a => (a ? [-a[0], a[1], a[2]] : a), t = v.to; o[n] = { ...v, pole: fx(v.pole), palm: fx(v.palm), off: fx(v.off), to: typeof t === 'string' ? flipName(t) : t && t.on ? { on: flipName(t.on), off: fx(t.off) } : t }; }
    else if (k === 'pel' || k === 'footL' || k === 'footR') o[n] = [-v[0], v[1], v[2]];
    else if (Array.isArray(v)) o[n] = [v[0], -v[1], -v[2]]; else o[n] = v; }
  return o;
}
function faceOf(f, u) { if (typeof f === 'function') f = f(u); if (!f) return {}; if (typeof f !== 'string') return f; const out = {}; for (const part of f.split('+')) { const [n, w] = part.split('*'), F = FACES[n.trim()] || {}, k = w === undefined ? 1 : +w; for (const s in F) out[s] = (out[s] || 0) + F[s] * k; } return out; }
const _a = V(), _b = V(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
// two bones (upper at a joint, lower below it, both straight down at rest): aims the end at a world point. bulge +1 = knee (forward), -1 = elbow (back)
function solve(upper, lower, b, target, pole, bulge, w = 1) {
  const par = upper.parent; par.updateWorldMatrix(true, false);
  const a = lower.position.length(), d = par.worldToLocal(_a.copy(target)).clone().sub(upper.position), L = THREE.MathUtils.clamp(d.length(), abs(a - b) + 0.02, (a + b) * 0.995); d.normalize();
  const cs = THREE.MathUtils.clamp((a * a + b * b - L * L) / (2 * a * b), -1, 1), bend = PI - Math.acos(cs);
  const pl = pole.clone().applyQuaternion(par.getWorldQuaternion(_q).invert()); pl.addScaledVector(d, -pl.dot(d)); if (pl.lengthSq() < 1e-5) pl.set(0, 0, bulge).addScaledVector(d, -d.z * bulge); pl.normalize();
  const rx = bulge > 0 ? bend : -bend, h0 = V(0, -a - b * cos(rx), -b * sin(rx)).normalize(), e0 = V(0, -a, 0); e0.addScaledVector(h0, -e0.dot(h0)).normalize(); if (e0.lengthSq() < 0.5) e0.set(0, 0, bulge);
  const B0 = new THREE.Matrix4().makeBasis(h0, e0, h0.clone().cross(e0)), B1 = new THREE.Matrix4().makeBasis(d, pl, d.clone().cross(pl)), q = new THREE.Quaternion().setFromRotationMatrix(B1.multiply(B0.transpose()));
  const ql = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), rx);
  if (w >= 0.999) { upper.quaternion.copy(q); lower.quaternion.copy(ql); } else { upper.quaternion.slerp(q, w); lower.quaternion.slerp(ql, w); }
}
// the working end of the held thing on a point: the wrist turns (never past what a wrist can do), then the arm brings it there
function tipTo(s, q, tg, pole, dir, palm, Wp, w) {
  const j = s.j, h = s.held[q], sh = j[q + 'Sh'], el = j[q + 'El'], wr = j[q + 'Wr'], fore = wr.position.length(), SQ = [sh.quaternion.clone(), el.quaternion.clone(), wr.quaternion.clone()], wp = o => o.getWorldPosition(V());
  const D = dir.lengthSq() > 1e-4 ? dir.clone().normalize() : h.drink ? V(0, 0.8, -0.62).applyQuaternion(s.root.getWorldQuaternion(new THREE.Quaternion())).normalize() : tg.clone().sub(wp(sh)).normalize().multiplyScalar(0.55).add(V(0, -0.8, 0)).normalize(), dn = V(0, -1, 0), pN = s.hands[q].palmN, from = wp(el); let Q = null;
  const Q0 = new THREE.Quaternion().setFromUnitVectors(h.dir, D); const E = tg.clone().sub(from).normalize();
  // the roll about the tool that suits the hand best (a sinusoid, so its peak is exact and never jumps)
  const rot = a => new THREE.Quaternion().setFromAxisAngle(D, a).multiply(Q0), score = a => { const R = rot(a); return dn.clone().applyQuaternion(R).dot(E) + (Wp > 0.01 ? 0.5 * pN.clone().applyQuaternion(R).dot(palm.clone().normalize()) : 0.25 * pN.clone().applyQuaternion(R).dot(V(0, -1, 0))); }, s0 = score(0), s1 = score(PI / 2), s2 = score(PI), mid = (s0 + s2) / 2; Q = rot(Math.atan2(s1 - mid, (s0 - s2) / 2));
  const err = V();
  for (let k = 0; k < 3; k++) {
    const ss_ = s.root.scale.x, tip = h.tip.clone().multiplyScalar(ss_).applyQuaternion(Q), wt = tg.clone().sub(tip).add(err); solve(sh, el, fore, wt, pole, -1, 1); el.updateWorldMatrix(true, true);
    const L = el.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(Q), a = 2 * Math.acos(min(1, abs(L.w))); if (a > 1.15) L.slerp(new THREE.Quaternion(), 1 - 1.15 / a); wr.quaternion.copy(L); wr.updateWorldMatrix(true, false); err.add(tg.clone().sub(wr.localToWorld(h.tip.clone())).multiplyScalar(0.9));
  }
  if (w < 0.999) { sh.quaternion.slerp(SQ[0], 1 - w); el.quaternion.slerp(SQ[1], 1 - w); wr.quaternion.slerp(SQ[2], 1 - w); }
}
export function actor(s, { seed = 0, mirror = false, tempo = null, size = null } = {}) {
  const j = s.j, id = seed + 1, amp = size ?? 0.9 + hash(id * 3.1) * 0.22, spd = tempo ?? 0.92 + hash(id * 5.7) * 0.18, lop = (hash(id * 7.3) - 0.5) * 0.34, browLop = (hash(id * 11.9) - 0.5) * 0.3;
  s.setPose({}); s.root.updateMatrixWorld(true);
  const base = j.pelvis.position.clone(), inv = new THREE.Matrix4().copy(s.root.matrixWorld).invert(), RA = {}; for (const q of ['l', 'r']) RA[q] = j[q + 'An'].getWorldPosition(V()).applyMatrix4(inv);
  const shin = j.lAn.position.length(), fore = j.lWr.position.length(), PALM = 0.085;
  const face = s.face, P3 = { mouth: [0, -0.05, 0.06], chin: [0, -0.09, 0.055], cheekL: [0.055, -0.035, 0.035], cheekR: [-0.055, -0.035, 0.035], brow: [0, 0.055, 0.06], templeL: [0.075, 0.03, -0.02], templeR: [-0.075, 0.03, -0.02], crown: [0, 0.14, -0.03], nape: [0, -0.06, -0.15] };
  const wq = o => o.getWorldQuaternion(new THREE.Quaternion());
  const point = (p, off) => {      // -> world point
    let o; const add = (v, a, q) => (a ? v.add(V(...a).multiplyScalar(s.root.scale.x).applyQuaternion(q)) : v);
    if (!p) return null; if (p.isVector3) o = p.clone(); else if (p.isObject3D) o = p.getWorldPosition(V()); else if (p.obj) { p.obj.updateWorldMatrix(true, false); o = p.obj.localToWorld(V(...(p.off || [0, 0, 0]))); }
    else { const n = p.on || p, f = P3[n]; if (f) { o = face.localToWorld(V(...f)); add(o, p.off, wq(face)); }
      else { const J = { heart: [j.chest, [0, 0.12, 0.155]], belly: [j.spine, [0, 0.02, 0.15]], hipL: [j.pelvis, [0.16, 0.06, 0.02]], hipR: [j.pelvis, [-0.16, 0.06, 0.02]], kneeL: [j.lKn, [0, 0.06, 0.09]], kneeR: [j.rKn, [0, 0.06, 0.09]] }[n]; o = J[0].localToWorld(V(...J[1])); add(o, p.off, wq(J[0])); } }
    return add(o, off, wq(s.root));
  };
  const me = { person: s, point,
    play(t, beats, { T = t, words = null, mood = 'calm', life = 1 } = {}) {
      const M = MOODS[mood] || MOODS.calm, B = beats.map(b => ({ e: 1, ...b }));
      // ---- how far each beat has arrived (a spring; the next one takes over) ----
      const speedOf = b => (b.snap ?? (1.1 + b.e * 1.35)) * spd, damp = b => b.damp ?? (b.e > 0.7 ? 0.56 : 0.78);
      const arrive = (b, i, d) => { if (i === 0) return 1; const u = t - b.at - d, f = speedOf(b); let v = spring(u, f, damp(b)); if (b.e > 0.8 && u < 0 && u > -0.16) v -= 0.09 * b.e * sin((u + 0.16) / 0.16 * PI); return v; };
      const acts = B.map(b => { const u = (t - b.at), k = { e: b.e, s: id * 1.7, t, opt: b.opt || {}, m: mirror }; let p = typeof b.do === 'function' ? b.do(max(0, u) * (b.rate || spd), k) : (ACTS[b.do] || ACTS.stand)(max(0, u) * (b.rate || spd), k); p = { ...p }; for (const q of ['armL', 'armR']) if (b[q]) p[q] = b[q]; if (b.hands) p.hands = b.hands; const mir = b.mirror ?? mirror; return mir && !b.keepSide ? mirrored(p) : p; });
      const pose = {}, live = B.map((b, i) => i === 0 || t > b.at - 0.2 && true);
      for (const n of JOINTS) { const out = [0, 0, 0]; let prev = [0, 0, 0]; for (let i = 0; i < B.length; i++) { if (!live[i]) break; const v = acts[i][n] || [0, 0, 0], g = (i === 0 ? 1 : arrive(B[i], i, (DELAY[n] ?? 0.05))); for (let q = 0; q < 3; q++) out[q] += (v[q] - prev[q]) * g; prev = v; }
        pose[n] = out; }
      let drop = 0, pd = 0, fk = 0, pf = 0; B.forEach((b, i) => { if (!live[i]) return; const g = i === 0 ? 1 : c01(arrive(b, i, 0)); const d = acts[i].drop || 0, f = acts[i].fk ? 1 : 0; drop += (d - pd) * g; fk += (f - pf) * g; pd = d; pf = f; });
      // ---- which beat is on, gaze ----
      let cur = 0; while (cur + 1 < B.length && B[cur + 1].at <= t) cur++;
      const bc = B[cur], sit = acts[cur].sitFK;
      // for mocap.js: how much the current beat is a big acting move (not stand/relaxed), so recorded motion makes room for it
      { const big = b => (b && b.do && b.do !== 'stand' && b.do !== 'relaxed' ? 1 : 0), w = cur === 0 ? 1 : ss(t, bc.at, bc.at + 0.3); s.root.userData.actW = big(cur ? B[cur - 1] : null) * (1 - w) + big(bc) * w; }
      if (sit) for (const n of ['lHip', 'rHip', 'lKn', 'rKn']) pose[n] = (bc.legs || { lHip: [-1.5, 0, 0.1], rHip: [-1.5, 0, -0.1], lKn: [1.25, 0, 0], rKn: [1.25, 0, 0] })[n] || [0, 0, 0];
      // ---- life: breath, weight, tremble, small head moves ----
      const ph = id * 2.3, br = sin(t * M.br * TAU + ph), E = life * amp;
      const jit = (f, i) => noise(t * f, id * 13 + i);
      pose.chest[0] -= br * M.ba; pose.spine[0] += br * M.ba * 0.4; for (const q of ['lSh', 'rSh']) pose[q][2] += (q === 'lSh' ? 1 : -1) * (br * M.ba * 0.9);
      const sw = jit(0.42, 1) * 0.022 * M.sway * E; if (!fk) { pose.pel[0] += sw; pose.pelvis[2] += sw * 0.9; pose.spine[2] -= sw * 1.5; pose.pel[1] += jit(0.6, 2) * 0.004; }
      pose.pelvis[1] += jit(0.33, 3) * 0.05 * M.sway * E; pose.chest[1] -= jit(0.5, 4) * 0.04 * E; pose.head[1] += jit(0.8, 5) * 0.06 * E; pose.head[0] += jit(0.9, 6) * 0.04 * E; pose.head[2] += jit(0.6, 7) * 0.05 * E;
      for (const [n, i] of [['lEl', 8], ['rEl', 9], ['lWr', 10], ['rWr', 11]]) { pose[n][0] += jit(0.9, i) * 0.07 * E; pose[n][2] += jit(0.7, i + 4) * 0.05 * E; }
      if (M.tr) { const tr = M.tr * E; pose.head[1] += jit(17, 20) * 0.014 * tr; pose.lEl[0] += jit(19, 21) * 0.035 * tr; pose.rEl[0] += jit(18, 22) * 0.035 * tr; pose.spine[2] += jit(15, 23) * 0.008 * tr; }
      // ---- gaze: eyes first, then the head, then a little of the body ----
      const mouth = B[cur].speak ? mouthAt(words, T) : null, speak = mouth ? mouth.a * (0.35 + 0.65 * mouth.stress) : B[cur].speak ? speechAt(words, T) : 0;
      s.root.updateWorldMatrix(true, false); const eyeAt = V(0, base.y + 0.72, 0.1);
      const angle = b => { let l = typeof b.look === 'function' ? b.look(t) : b.look; if (!l) return [0, 0]; if (l === 'away') return [0.7 * (hash(id) > 0.5 ? 1 : -1), -0.25]; if (l === 'down') return [0, -0.6]; const w = l.isObject3D ? l.getWorldPosition(_b) : _b.copy(l), v = s.root.worldToLocal(w.clone()).sub(eyeAt); return [THREE.MathUtils.clamp(Math.atan2(v.x, max(0.15, v.z)), -1.3, 1.3), THREE.MathUtils.clamp(Math.atan2(v.y, Math.hypot(v.x, v.z)), -0.9, 1.0)]; };
      const A = B.map(angle), mixA = (f, d) => { let y = 0, p = 0, py = 0, pp = 0; for (let i = 0; i < B.length; i++) { const g = i === 0 ? 1 : spring(t - B[i].at - d, f, 0.8); y += (A[i][0] - py) * g; p += (A[i][1] - pp) * g; py = A[i][0]; pp = A[i][1]; } return [y, p]; };
      const eyeA = mixA(7, 0), headA = mixA(2.2 * spd, 0.08), bodyA = mixA(1.5 * spd, 0.16);
      const hasAct = 0.55; pose.head[1] += headA[0] * 0.42; pose.neck[1] += headA[0] * 0.16; pose.chest[1] += bodyA[0] * 0.1; pose.spine[1] += bodyA[0] * 0.08; pose.head[0] -= headA[1] * 0.3 * hasAct; pose.neck[0] -= headA[1] * 0.2 * hasAct;
      if (speak) { pose.head[0] += 0.07 * speak * sin(T * 8 + ph); pose.head[2] += 0.04 * sin(T * 4.3 + ph) * speak; pose.lEl[0] -= 0.16 * speak * sin(T * 5 + ph); pose.rEl[0] -= 0.2 * speak * sin(T * 6.1 + ph); }
      if (mouth) { pose.head[0] += 0.085 * mouth.stress * mouth.a; pose.chest[0] += 0.02 * mouth.stress * mouth.a; }      // a nod on the stressed syllables
      // ---- the body ----
      for (const n of ['lSh', 'rSh', 'lEl', 'rEl', 'spine', 'chest']) if (pose[n]) pose[n] = pose[n].map((v, q) => v);
      s.setPose({ ...pose, drop });
      j.pelvis.position.x = base.x + pose.pel[0]; j.pelvis.position.z = base.z + pose.pel[2]; j.pelvis.position.y += pose.pel[1];
      s.root.updateMatrixWorld(true);
      if (fk < 0.99) {
        const fwd = V(0, 0, 1).applyQuaternion(wq(s.root));
        for (const q of ['l', 'r']) { const f = pose['foot' + q.toUpperCase()], lift = max(0, f[1]), tg = s.root.localToWorld(V(RA[q].x + f[0], RA[q].y + lift + (f[2] < -0.1 ? 0.02 : 0), RA[q].z + f[2])), pole = fwd.clone().add(V(q === 'l' ? 0.16 : -0.16, 0, 0).applyQuaternion(wq(s.root)));
          solve(j[q + 'Hip'], j[q + 'Kn'], shin, tg, pole, 1, 1 - fk); j[q + 'Kn'].updateWorldMatrix(true, false);
          const flat = wq(j[q + 'Kn']).invert().multiply(wq(s.root)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), lift * 2.2 + (f[2] < -0.1 ? 0.25 : 0))); j[q + 'An'].quaternion.slerp(flat, 1 - fk); }
      }
      s.root.updateMatrixWorld(true);
      // ---- hands on targets ----
      s.root.userData.miss = {};      // reel.py check reads how far each hand ends up from its target
      for (const [q, key] of [['l', 'armL'], ['r', 'armR']]) {
        const tg = V(), pole = V(), palm = V(), dir = V(); let W = 0, Wp = 0, reach = 0, Wt = 0;      // Wt: the working end of the held thing goes to the target (armR: { tip })
        for (let i = 0; i < B.length; i++) { if (!live[i]) break; const a = acts[i][key]; if (!a || !(a.to || a.tip)) continue; const g = i === 0 ? 1 : c01(arrive(B[i], i, 0.04)), out = i + 1 < B.length && t > B[i + 1].at - 0.2 ? c01(arrive(B[i + 1], i + 1, 0.04)) : 0, w = max(0, g - out) * (a.w ?? 1); if (w < 0.004) continue;
          const aim = a.tip || a.to, pt = point(aim, a.off); tg.addScaledVector(pt, w); if (a.tip) { Wt += w; if (a.dir) dir.addScaledVector(V(...(a.dir.isVector3 ? a.dir.toArray() : a.dir)), w); } const rq = wq(aim.on || typeof aim === 'string' ? j.chest : s.root); pole.addScaledVector(V(...(a.pole || [q === 'l' ? 0.8 : -0.8, -0.8, -0.2])).applyQuaternion(rq), w); W += w; reach = max(reach, a.reach || 0);
          if (a.palm) { palm.addScaledVector(V(...a.palm).applyQuaternion(rq), w); Wp += w; } }
        (s.root.userData.armW ||= {})[q] = W > 0.004 ? min(1, W) : 0;
        if (W > 0.004) { tg.multiplyScalar(1 / W); const el = j[q + 'El'], wr = j[q + 'Wr']; solve(j[q + 'Sh'], el, fore + PALM, tg, pole, -1, min(1, W)); wr.quaternion.slerp(new THREE.Quaternion(), min(1, W) * 0.8); el.updateWorldMatrix(true, true);
          if (W > 0.9 && !reach) { el.updateWorldMatrix(true, false); s.root.userData.miss[q] = el.localToWorld(V(0, -(fore + PALM), 0)).distanceTo(tg); }
          if (Wt > 0.3 && s.held && s.held[q] && s.held[q].on) { tipTo(s, q, tg, pole, dir, palm, Wp, min(1, Wt / W) * min(1, W)); if (W > 0.9) s.root.userData.miss[q] = j[q + 'Wr'].localToWorld(s.held[q].tip.clone()).distanceTo(tg); }
          else if (Wp > 0.004) { const H = s.hands[q], Q = wq(wr), ax = V(0, -1, 0).applyQuaternion(Q), n = H.palmN.clone().applyQuaternion(Q); n.addScaledVector(ax, -n.dot(ax)); const g = palm.clone().normalize(); g.addScaledVector(ax, -g.dot(ax)); if (n.lengthSq() > 1e-4 && g.lengthSq() > 1e-3) { n.normalize(); g.normalize(); let an = Math.atan2(n.clone().cross(g).dot(ax), n.dot(g)); an = THREE.MathUtils.clamp(an, -1.5, 1.5) * min(1, Wp); el.quaternion.multiply(_q.setFromAxisAngle(V(0, -1, 0), an * 0.55)); wr.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, -1, 0), an * 0.45)); } } }
      }
      const hp = p => (typeof p === 'string' ? { l: p, r: p } : p || {}), hc = hp(acts[cur].hands), hb = hp(cur ? acts[cur - 1].hands : null), hk = cur === 0 ? 1 : ss(t, bc.at + 0.03, bc.at + 0.22);
      for (const q of ['l', 'r']) s.hands[q].pose(hb[q] || 'relaxed', hc[q] || 'relaxed', hk);
      // ---- the face: brows and eyes first, mouth and jaw a moment later, uneven, never still ----
      const Fs = B.map((b, i) => faceOf(b.face || 'neutral', max(0, t - b.at))), F = {}, names = new Set(); Fs.forEach(f => Object.keys(f).forEach(n => names.add(n)));
      for (const n of names) { let v = 0, prev = 0; for (let i = 0; i < B.length; i++) { const x = Fs[i][n] || 0, g = i === 0 ? 1 : spring(t - B[i].at - FD(n), 3.0 + 1.6 * B[i].e, 0.62); v += (x - prev) * g; prev = x; } F[n] = v * (0.92 + amp * 0.1); }
      const mf = M.face * life, add = (n, v) => { F[n] = (F[n] || 0) + v; };
      const side = (n, k) => { const v = F[n] || 0; if (v > 0.05) { add(n + 'L', v * k); add(n + 'R', -v * k); } };
      side('mouthSmile', lop); side('mouthFrown', -lop * 0.7); side('browOuterUp', browLop); side('browDown', -browLop * 0.8); side('mouthUpperUp', lop); side('eyeSquint', browLop * 0.5); side('mouthStretch', lop * 0.8);
      add('browInnerUp', jit(1.1, 30) * 0.16 * mf); add('browOuterUpL', jit(0.9, 31) * 0.15 * mf); add('browOuterUpR', jit(0.9, 32) * 0.15 * mf); add('eyeSquint', max(0, jit(0.7, 33)) * 0.16 * mf); add('mouthPress', max(0, jit(0.8, 34)) * 0.16 * mf); add('mouthStretchL', max(0, jit(1.0, 35)) * 0.14 * mf); add('mouthSmileR', jit(0.8, 36) * 0.1 * mf); add('jawOpen', jit(1.3, 37) * 0.06 * mf + (M.br > 0.6 ? 0.12 * max(0, br) : 0)); add('noseSneer', max(0, jit(1.2, 38)) * 0.08 * mf); if (speak) { add('browOuterUp', 0.3 * speak * max(0, sin(T * 3.1 + ph))); add('cheekSquint', 0.2 * speak); }
      if (mouth) { add('browOuterUp', 0.32 * mouth.stress * mouth.a); add('browInnerUp', 0.18 * mouth.stress * mouth.a); }
      for (const n in F) if (F[n] < 0) F[n] = 0;
      // eyes: what the head has not turned yet, plus darts; blinks on their own beat and on big changes
      const cell = Math.floor(t * 1.15 * M.sac + id * 3.7), dx = (hash(cell * 1.3 + id) - 0.5) * 0.34 * (bc.look ? 0.45 : 1), dy = (hash(cell * 2.7 + id) - 0.5) * 0.2 * (bc.look ? 0.45 : 1);
      const lx = THREE.MathUtils.clamp((eyeA[0] - headA[0] * 0.62) * 1.3 + dx, -1, 1), ly = THREE.MathUtils.clamp((eyeA[1] - headA[1] * 0.3) * 1.1 + dy, -1, 1);
      const bt = M.bl * (0.8 + 0.4 * hash(id * 2.9)), bp = (t + ph * 0.7 + bt * 0.35) % bt, blk = (p, d = 0.16) => (p >= 0 && p < d ? sin(p / d * PI) : 0); let bl = t < 0.4 ? 0 : blk(bp); for (let i = 1; i < B.length; i++) if (A[i][0] !== A[i - 1][0] && B[i].e < 1) bl = max(bl, blk(t - B[i].at + 0.02));
      s.setLive({ t, F, talk: mouth ? 0 : speak, mouth, lookX: lx, lookY: ly, blink: bl });
      return me;
    } };
  return me;
}
