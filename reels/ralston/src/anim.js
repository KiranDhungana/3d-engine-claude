import * as THREE from 'three';
import { ASPECT } from './size.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeOut = t => 1 - (1 - clamp(t)) ** 3;
export const easeIn = t => clamp(t) ** 3;
export const easeInOut = t => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
export const range = (t, a, b) => clamp((t - a) / (b - a));

// keyframes: [[time, value(number|array)], ...]
export function kf(t, keys, ease = smooth) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) {
      const k = ease((t - t0) / (t1 - t0));
      return Array.isArray(v0) ? v0.map((x, j) => lerp(x, v1[j], k)) : lerp(v0, v1, k);
    }
  }
  return keys[keys.length - 1][1];
}

export const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function cam(fov = 35) {
  const c = new THREE.PerspectiveCamera(fov, ASPECT, 0.005, 300);
  return c;
}
export function place(c, pos, look, roll = 0) {
  c.position.set(...pos);
  c.up.set(Math.sin(roll), Math.cos(roll), 0);
  c.lookAt(...look);
}
// subtle handheld drift
export function shake(t, amp = 1, seed = 0) {
  const f = (a, b, c) => Math.sin(t * a + seed) * 0.5 + Math.sin(t * b + seed * 2.3) * 0.3 + Math.sin(t * c + seed * 4.1) * 0.2;
  return [f(1.3, 2.9, 5.1) * 0.006 * amp, f(1.7, 3.3, 4.7) * 0.006 * amp, f(0.9, 2.1, 6.3) * 0.004 * amp];
}

// ---- camera moves: each returns { pos, look, fov? }; apply with move(c, m) ----
// k is eased progress; T the move's length in seconds. Vectors are [x, y, z].
const _lp = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
const _e = t => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
export const moves = {
  // a straight dolly from one spot to another, looking at look (or from lookA to lookB)
  dolly: (t, { from, to, look, lookTo = look, T = 3, ease = _e }) => { const k = ease(t / T); return { pos: _lp(from, to, k), look: _lp(look, lookTo, k) }; },
  // circle the target: angles in radians, height and radius can change during the move
  orbit: (t, { target, r = 6, r2 = r, h = 2, h2 = h, a0 = 0, a1 = 0.6, T = 3, ease = _e }) => { const k = ease(t / T), a = a0 + (a1 - a0) * k, R = r + (r2 - r) * k;
    return { pos: [target[0] + Math.sin(a) * R, h + (h2 - h) * k, target[2] + Math.cos(a) * R], look: target }; },
  // a crash zoom: hold, then rush in fast at `at` over `dur`
  crash: (t, { from, to, look, at = 0.4, dur = 0.25 }) => { const k = clamp((t - at) / dur); return { pos: _lp(from, to, 1 - (1 - k) ** 3), look }; },
  // the vertigo dolly-zoom: the camera moves while the fov changes so `width` metres at the target stay the same size
  dollyZoom: (t, { target, dir = [0, 0, 1], d0 = 6, d1 = 2.5, width = 2, h = 0, T = 2, ease = _e }) => { const d = d0 + (d1 - d0) * ease(t / T);
    return { pos: [target[0] + dir[0] * d, target[1] + h + dir[1] * d, target[2] + dir[2] * d], look: target, fov: 2 * Math.atan(width / 2 / d / ASPECT) * 180 / Math.PI }; },
  // follow something: subject(t) -> [x, y, z]; the camera sits at an offset and looks a little ahead
  chase: (t, { subject, offset = [0, 1.5, 5], ahead = [0, 0.5, -3], lag = 0 }) => { const s = subject(t - lag), s2 = subject(t);
    return { pos: [s[0] + offset[0], s[1] + offset[1], s[2] + offset[2]], look: [s2[0] + ahead[0], s2[1] + ahead[1], s2[2] + ahead[2]] }; },
  // a crane: rise and pull back while tilting down onto the target
  crane: (t, { target, from = [0, 1.5, 5], to = [0, 10, 14], T = 3, ease = _e }) => { const k = ease(t / T), p = _lp(from, to, k); return { pos: [target[0] + p[0], target[1] + p[1], target[2] + p[2]], look: target }; },
  // a slow push with a drift, the default "alive" move
  drift: (t, { pos, look, push = 0.25, sway = 0.15 }) => ({ pos: [pos[0] + Math.sin(t * 0.7) * sway, pos[1] + Math.sin(t * 0.5) * sway * 0.4, pos[2] - t * push], look }),
};
// frame subjects: returns { pos, look, fov } that fits the targets (Object3Ds or [x, y, z] points) from direction dir,
// with the subject sitting a little above centre, clear of the caption band. Use: move(c, frameOn([a.root, b.root], { dir: [0.4, 0.2, 1] }))
export function frameOn(targets, { dir = [0.3, 0.2, 1], pad = 1.15, fov = 38, aspect = ASPECT, raise = 0.1 } = {}) {
  const box = new THREE.Box3(), tmp = new THREE.Box3();
  for (const o of [].concat(targets)) {
    if (Array.isArray(o)) box.expandByPoint(new THREE.Vector3(...o));
    else { o.updateWorldMatrix(true, true); tmp.setFromObject(o); box.union(tmp); }
  }
  const sph = box.getBoundingSphere(new THREE.Sphere()), v = fov * Math.PI / 360, hh = Math.atan(Math.tan(v) * aspect);
  const d = sph.radius * pad / Math.sin(Math.min(v, hh)), n = new THREE.Vector3(...dir).normalize();
  const pos = sph.center.clone().addScaledVector(n, d), lookY = sph.center.y - raise * 2 * d * Math.tan(v);
  return { pos: pos.toArray(), look: [sph.center.x, lookY, sph.center.z], fov };
}
// ---- dialogue and story cameras (they read where the characters are, so call them after posing) ----
const _w = (o, y = 0) => { const v = new THREE.Vector3(); if (o.isObject3D) o.getWorldPosition(v); else v.set(...o); v.y += y; return v; };
const _fwd = o => (o.isObject3D ? new THREE.Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize() : new THREE.Vector3(0, 0, 1));
Object.assign(moves, {
  // talking head: a medium close-up of a character's head (pass s.j.head and s.root), pushing in slowly with a drift. side: -1 or 1 (which cheek)
  talk: (t, { head, body = null, side = 1, dist = 1.7, push = 0.08, h = 0.06, drift = 0.04, fov = 34 }) => {
    const c = _w(head, head.userData?.aim ?? 0.2), f = _fwd(body || head), r = new THREE.Vector3(f.z, 0, -f.x), d = Math.max(0.7, dist - t * push);
    const pos = c.clone().addScaledVector(f, d).addScaledVector(r, side * 0.32 * d).add(new THREE.Vector3(Math.sin(t * 0.8) * drift, h * d + Math.sin(t * 0.6) * drift * 0.5, 0));
    return { pos: pos.toArray(), look: [c.x, c.y - 0.075 * d, c.z], fov };
  },
  // over the shoulder: behind the listener's shoulder, looking at the speaker
  ots: (t, { speaker, listener, side = 1, back = 1.35, wide = 0.62, push = 0.05, fov = 36 }) => {
    const up = o => o.userData?.aim ?? 0.2, a = _w(listener, up(listener)), b = _w(speaker, up(speaker)), f = b.clone().sub(a).setY(0).normalize(), r = new THREE.Vector3(f.z, 0, -f.x);
    const pos = a.clone().addScaledVector(f, -(back - t * push)).addScaledVector(r, side * wide).add(new THREE.Vector3(0, 0.16, 0));
    return { pos: pos.toArray(), look: [b.x, b.y - 0.12, b.z], fov };
  },
  // straight down from above, turning slowly (maps, positions, crowds)
  topDown: (t, { target, h = 14, spin = 0.06, lower = 0.4, fov = 40 }) => {
    const c = _w(target), a = t * spin, hh = h - t * lower;
    return { pos: [c.x + Math.sin(a) * 0.5, c.y + hh, c.z + Math.cos(a) * 0.5], look: [c.x, c.y, c.z], fov };
  },
  // the opening: drop from the sky through the clouds to a bird's-eye view, then glide down a street (toward -z by default)
  // focus: a point (the characters) the glide settles on at the end
  descent: (t, { target = [0, 0, 0], T = 3.5, top = 130, air = 24, low = 9, glide = 26, dir = [0, 0, -1], focus = null, fov = 42 }) => {
    const k1 = _e(Math.min(1, t / (T * 0.55))), k2 = _e(clamp((t - T * 0.45) / (T * 0.55))), d = new THREE.Vector3(...dir).normalize();
    const p = new THREE.Vector3(...target).addScaledVector(d, -14 + glide * k2); p.y = top + (air - top) * k1 + (low - air) * k2;
    const look = p.clone().addScaledVector(d, 6 + 22 * k2 + 10 * (1 - k1)); look.y = target[1] + k2 * 2;
    if (focus) look.lerp(new THREE.Vector3(...focus), _e(clamp((t - T * 0.6) / (T * 0.4))));
    return { pos: p.toArray(), look: look.toArray(), fov };
  },
});
// ---- close-up cameras ----
Object.assign(moves, {
  // macro: very close on an object or a hand, a slow drift and push; returns dof too (use it in the shot's return)
  macro: (t, { target, dir = [0.4, 0.35, 1], dist = 0.45, push = 0.03, drift = 0.02, fov = 30 }) => {
    const c = _w(target), n = new THREE.Vector3(...dir).normalize(), d = Math.max(0.12, dist - t * push);
    const pos = c.clone().addScaledVector(n, d).add(new THREE.Vector3(Math.sin(t * 0.9) * drift, Math.sin(t * 0.7) * drift * 0.6, 0));
    return { pos: pos.toArray(), look: c.toArray(), fov, dof: { focus: d, aperture: 0.02 / Math.max(0.2, d), maxblur: 0.014 } };
  },
  // the same subject from a new angle every `every` seconds (each switch is a cut), drifting inside each angle.
  // angles: [{ dir: [x, y, z], dist, target? }]; the hook of a Short is this on a macro subject with every ~0.9
  reframe: (t, { target, angles, every = 1.0, push = 0.06, drift = 0.025, fov = 32 }) => {
    const i = Math.min(angles.length - 1, Math.floor(t / every)), u = t - i * every, A = angles[i], c = _w(A.target || target);   // an angle may aim at its own point
    const n = new THREE.Vector3(...A.dir).normalize(), d = Math.max(0.1, (A.dist ?? 0.6) - u * push);
    const pos = c.clone().addScaledVector(n, d).add(new THREE.Vector3(Math.sin(u * 1.3 + i) * drift, Math.cos(u * 1.1 + i) * drift * 0.5, 0));
    return { pos: pos.toArray(), look: c.toArray(), fov: A.fov ?? fov, cut: i, dof: { focus: d, aperture: 0.016 / Math.max(0.2, d), maxblur: 0.012 } };
  },
});
// a ready hook: three macro angles on the key subject in the first ~2.7 s (top, low side, extreme close)
export const HOOK_ANGLES = [{ dir: [0.05, 1, 0.35], dist: 0.75 }, { dir: [0.9, 0.15, 0.6], dist: 0.55 }, { dir: [-0.3, 0.3, 1], dist: 0.32 }];
// apply a move, with optional handheld shake and roll
export function move(c, m, { shakeAmp = 0, t = 0, roll = 0 } = {}) {
  const s = shakeAmp ? shake(t, shakeAmp) : [0, 0, 0];
  if (m.fov) c.fov = m.fov;
  place(c, [m.pos[0] + s[0], m.pos[1] + s[1], m.pos[2] + s[2]], m.look, roll);
}

// ---- IK helpers ----
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _pq = new THREE.Quaternion();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
// orient group so local -Y points along dir (world), local +Z as close as possible to hint (world)
export function aimNegY(group, dir, hint) {
  _y.copy(dir).normalize().negate();
  _z.copy(hint).addScaledVector(_y, -hint.dot(_y));
  if (_z.lengthSq() < 1e-8) _z.set(0, 0, 1).addScaledVector(_y, -_y.z);
  _z.normalize();
  _x.crossVectors(_y, _z).normalize();
  _m.makeBasis(_x, _y, _z);
  _q.setFromRotationMatrix(_m);
  group.parent.getWorldQuaternion(_pq);
  group.quaternion.copy(_pq.invert().multiply(_q));
  group.updateMatrixWorld(true);
}

// two-bone arm IK: target is the fist centre (world). pole = where the elbow should point. hint = desired fist +Z (world)
export function ikArm(h, side, target, pole, hint, a = 0.3, b = 0.335) {
  const sh = h.j[side + 'Sh'], el = h.j[side + 'El'], wr = h.j[side + 'Wr'];
  h.root.updateMatrixWorld(true);
  const S = sh.getWorldPosition(new THREE.Vector3());
  const D = target.clone().sub(S);
  const d = Math.min(D.length(), a + b - 1e-3);
  const dir = D.normalize();
  const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  const sinA = Math.sqrt(1 - cosA * cosA);
  const p = pole.clone().sub(S); p.addScaledVector(dir, -p.dot(dir)).normalize();
  const E = S.clone().addScaledVector(dir, a * cosA).addScaledVector(p, a * sinA);
  aimNegY(sh, E.clone().sub(S), hint);
  const T = S.clone().addScaledVector(dir, d);
  aimNegY(el, T.clone().sub(E), hint);
  wr.rotation.set(0, 0, 0); wr.updateMatrixWorld(true);
}
