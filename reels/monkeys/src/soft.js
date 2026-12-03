// Rounded edges and depth lighting (realism kit).
//   softBox(w, h, d)      a box geometry whose edges are slightly rounded (cached); use instead of BoxGeometry
//   hardBrick(w, h, d, mat, p, W, H)  a sharp wall piece whose bricks line up with its neighbours (pieces of one wall must not be rounded)
//   depthSun(scene, {at, size}) pulls the key light far back so everything casts shadows, with sharp, well-aimed shadows
//   shaft(scene, from, to, opts) a visible beam that animates itself
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { lightShaft } from './props.js';
const cache = new Map();
export function softBox(w, h, d, max = 0.03) {
  const k = [w, h, d, max].map(v => v.toFixed(4)).join(); if (cache.has(k)) return cache.get(k);
  const r = Math.min(max, 0.22 * Math.min(w, h, d)), g = r < 0.0015 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, r);
  cache.set(k, g); return g;
}
export const softUnit = new RoundedBoxGeometry(1, 1, 1, 1, 0.09);   // for instanced small parts
export function hardBrick(w, h, d, mat, p, W, H) {
  const g = new THREE.BoxGeometry(w, h, d), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i) + p[0], y = P.getY(i) + p[1], z = P.getZ(i) + p[2]; U.setXY(i, ((Math.abs(N.getX(i)) > 0.5 ? z : x) + W / 2) / W, y / H); }
  const m = new THREE.Mesh(g, mat); m.position.set(...p); return m;
}
export function depthSun(scene, { at = [0, 11, 5], size = 14, map = 4096 } = {}) {
  const k = scene.userData.key, dir = k.position.clone().normalize();
  k.target.position.set(...at); k.target.updateMatrixWorld(); k.position.set(...at).addScaledVector(dir, 90);
  const c = k.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = 1; c.far = 190; c.updateProjectionMatrix();
  k.shadow.mapSize.set(map, map); k.shadow.bias = -0.0003; k.shadow.normalBias = 0.035; return k;
}
export function shaft(scene, from, to, { r0 = 0.5, r1 = 1.1, color = 0xffe2b0, opacity = 0.3 } = {}) {
  const m = lightShaft(new THREE.Vector3(...from), new THREE.Vector3(...to), r0, r1, color, opacity); m.raycast = () => {}; m.userData.noShadow = true; scene.add(m);
  (scene.userData.ticks ||= []).push(t => m.tick(t)); return m;
}
