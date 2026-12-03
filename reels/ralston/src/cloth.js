// Clothes that move: folds that appear where a limb bends (elbows, knees, armpits, waist), standing wrinkles, and a hem that swings.
// finishCloth(scene) once per loaded person (masks from the rest pose); liveCloth(person parts) gives each character its own uniforms.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, exp, abs, acos, sin } = Math, NAMES = /^(cloth|garment|garment2)$/;
const ss = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export function finishCloth(scene) {
  scene.updateMatrixWorld(true); const b = {}; scene.traverse(o => { if (o.isBone) b[o.name] = o.getWorldPosition(V()); });
  const limbs = []; for (const s of ['l', 'r']) limbs.push([b['lowerarm_' + s], b['hand_' + s].clone().sub(b['upperarm_' + s]).normalize(), V(0, 0, 1), 0.055, 0.13, s === 'l' ? 0 : 1], [b['calf_' + s], b['foot_' + s].clone().sub(b['thigh_' + s]).normalize(), V(0, 0, -1), 0.075, 0.15, s === 'l' ? 2 : 3], [b['upperarm_' + s], b['lowerarm_' + s].clone().sub(b['upperarm_' + s]).normalize(), V(0, -1, 0), 0.06, 0.125, s === 'l' ? 4 : 5]);
  const waist = b.spine_01.clone(); waist.y += 0.03; const zW = b.spine_01.y, foot = b.foot_l.y, p = V(), d = V();
  scene.traverse(o => { if (!o.isMesh || !NAMES.test(o.material.name) || o.geometry.attributes.aFold) return;
    const P = o.geometry.attributes.position, n = P.count, A = new Float32Array(n * 4), H = new Float32Array(n), isG = o.material.name !== 'cloth'; let lo = 1e9; for (let i = 0; i < n; i++) lo = min(lo, P.getY(i));
    for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i); let best = 0.02, k = i * 4; A[k + 3] = 7;
      for (const [c, ax, inn, w, rad, id] of limbs) { d.copy(p).sub(c); const s = d.dot(ax), out = d.clone().addScaledVector(ax, -s), r = out.length(); if (r > rad) continue; if (id > 3 && p.y < zW) continue; const m = (id > 3 ? 0.6 * ss(-0.2, 0.5, -out.y / max(1e-4, r)) : 1) * exp(-((s / w) ** 2)) * (1 - ss(rad * 0.75, rad, r)); if (m > best) { best = m; A[k] = s; A[k + 1] = r > 1e-4 ? out.dot(inn) / r : 0; A[k + 2] = m; A[k + 3] = id; } }
      if (A[k + 3] === 7 || (A[k + 3] > 3 && best < 0.25)) { const s = p.y - waist.y, m = exp(-((s / 0.085) ** 2)) * (1 - ss(0.2, 0.24, abs(p.x))); if (m > best) { A[k] = s; A[k + 1] = min(1, max(-1, p.z * 8)); A[k + 2] = m; A[k + 3] = 6; } }
      if (isG && abs(p.x) < 0.34) H[i] = ss(zW - 0.05, min(lo, zW - 0.2), p.y) * ss(0, 0.2, zW - lo); }
    o.geometry.setAttribute('aFold', new THREE.BufferAttribute(A, 4)); o.geometry.setAttribute('aHem', new THREE.BufferAttribute(H, 1)); });
}
const GLSL = `varying vec3 vFo; varying vec3 vOP; varying float vFi;
float ch(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ch(i), ch(i + vec2(1, 0)), f.x), mix(ch(i + vec2(0, 1)), ch(i + vec2(1, 1)), f.x), f.y); }
float clothH(){ float k = vFo.z, inner = 0.3 + 0.7 * smoothstep(-0.5, 0.8, vFo.y), n = cn(vec2(vFo.y * 2.3 + vFi * 7.0, vFo.x * 34.0)) + 1.4 * cn(vOP.xy * 14.0 + vOP.z * 9.0), a = vFo.x * (vFi > 5.5 ? 105.0 : 150.0) + n * 5.5 + vFo.y * 1.6, rid = 1.0 - abs(sin(a));
  float folds = k * inner * (rid * rid * 0.0042 + 0.0022 * cn(vec2(a * 0.8, vFo.y * 3.0)));
  vec2 q = vec2(vOP.x + vOP.z * 0.7, vOP.y); float still = cn(q * vec2(11.0, 6.0)) * 0.0042 + cn(q * vec2(26.0, 13.0) + 5.0) * 0.0014; return folds + still; }
`;
function patch(m) {
  const u = m.userData.u = { uBend: { value: new Array(8).fill(0) }, uSway: { value: V() } };
  m.onBeforeCompile = s => { s.uniforms.uBend = u.uBend; s.uniforms.uSway = u.uSway;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFold; attribute float aHem; uniform float uBend[8]; uniform vec3 uSway; varying vec3 vFo; varying vec3 vOP; varying float vFi;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFo = vec3(aFold.xy, aFold.z * uBend[int(aFold.w + 0.5)]); vFi = aFold.w; vOP = position; transformed += uSway * aHem * aHem + normal * (aHem * 0.014 * sin(position.x * 21.0 + position.z * 17.0 + uSway.x * 60.0) * min(1.0, length(uSway.xz) * 40.0));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float hh = clothH(); vec2 dH = vec2(dFdx(hh), dFdy(hh)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1) * faceDirection; vec3 g = sign(det) * (dH.x * R1 + dH.y * R2); normal = normalize(abs(det) * normal - g); }`); };
  m.customProgramCacheKey = () => 'cloth2' + (m.normalMap ? 'n' : '') + (m.bumpMap ? 'b' : ''); return m;
}
const angle = q => 2 * acos(min(1, abs(q.w)));
// each character gets its own clothes' materials; returns update(t, pel): call after posing
export function liveCloth(meshes, j) {
  const us = []; for (const m of meshes) if (NAMES.test(m.material.name) && m.geometry.attributes.aFold) { const c = m.material.clone(); c.name = m.material.name; m.material = patch(c); us.push(c.userData.u); }
  const dn = V(0, -1, 0), v = V(); const seed = 1;
  return (t = 0) => { if (!us.length) return; const el = q => min(1, angle(j[q + 'El'].quaternion) / 1.5), kn = q => min(1, angle(j[q + 'Kn'].quaternion) / 1.4), sh = q => { v.copy(dn).applyQuaternion(j[q + 'Sh'].quaternion); return min(1, acos(max(-1, min(1, -v.y))) / 1.5); };
    const w = min(1, (abs(j.spine.rotation.x) + abs(j.chest.rotation.x) + abs(j.mid.rotation.x)) * 1.5 + (abs(j.spine.rotation.y) + abs(j.spine.rotation.z)) * 1.1);
    const B = [el('l'), el('r'), kn('l'), kn('r'), sh('l'), sh('r'), w, 0], hp = (j.lHip.rotation.x - j.rHip.rotation.x) || 0, sw = V(0.012 * sin(t * 1.3 + seed) - j.pelvis.position.x * 0.55 + j.pelvis.rotation.z * -0.12, 0, 0.01 * sin(t * 1.05 + 2) - j.pelvis.position.z * 0.5 + 0.02 * sin(hp * 2));
    sw.x = max(-0.09, min(0.09, sw.x)); sw.z = max(-0.09, min(0.09, sw.z)); for (const u of us) { for (let i = 0; i < 8; i++) u.uBend.value[i] = B[i]; u.uSway.value.copy(sw); } };
}
