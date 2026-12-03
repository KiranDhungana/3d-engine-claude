// Skin, hair and eyes for makePerson (called once per loaded person, so it costs nothing per character).
//   skin: light that bleeds red past the shadow edge, pores, oily nose and forehead, blushed cheeks, nose and ears, moist lips, and a soft hairline (roots shaded into the scalp)
//   hair: an opaque core plus a see-through fringe, and a band of shine along the strands;  eyes: lid shadow, pink corners, a catchlight
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { min, max, exp, abs, floor } = Math;
const ss = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const R = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
// pores: small soft pits of different depth, tileable
let _pores = null;
function pores() {
  if (_pores) return _pores; const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = R(77); g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 900; i++) { const x = r() * N, y = r() * N, q = 1.2 + r() * 2.2, d = 0.1 + r() * 0.32; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { if (x + ox < -8 || x + ox > N + 8 || y + oy < -8 || y + oy > N + 8) continue; const G = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q); G.addColorStop(0, `rgba(20,20,20,${d})`); G.addColorStop(1, 'rgba(20,20,20,0)'); g.fillStyle = G; g.fillRect(x + ox - q, y + oy - q, q * 2, q * 2); } }
  _pores = new THREE.CanvasTexture(c); _pores.wrapS = _pores.wrapT = THREE.RepeatWrapping; _pores.repeat.set(27, 27); _pores.anisotropy = 8; return _pores;
}
function pixels(map, N = 256) { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(map.image, 0, 0, N, N); return g.getImageData(0, 0, N, N).data; }

// where the hair really is (points on its opaque parts) and its colour
function hairPoints(hair) {
  const N = 256, px = pixels(hair.material.map, N), P = hair.geometry.attributes.position, U = hair.geometry.attributes.uv, I = hair.geometry.index, pts = [], col = [0, 0, 0]; let n = 0; const r = R(5), a = V(), b = V(), c = V(); const flip = hair.material.map.flipY;
  const tri = I ? I.count / 3 : P.count / 3, at = (k) => (I ? I.getX(k) : k);
  for (let t = 0; t < tri; t++) { const [i, j, k] = [at(t * 3), at(t * 3 + 1), at(t * 3 + 2)]; a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, j); c.fromBufferAttribute(P, k);
    const size = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2, m = min(60, 3 + floor(size / 0.000004));      // about a point every 2 mm
    for (let q = 0; q < m; q++) { let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, tx = U.getX(i) * w + U.getX(j) * u + U.getX(k) * v, ty = U.getY(i) * w + U.getY(j) * u + U.getY(k) * v, X = min(N - 1, max(0, floor((tx - floor(tx)) * N))), Y0 = floor((ty - floor(ty)) * N), Y = min(N - 1, max(0, flip ? N - 1 - Y0 : Y0)), o = (Y * N + X) * 4;
      if (px[o + 3] < 140) continue; pts.push(a.x * w + b.x * u + c.x * v, a.y * w + b.y * u + c.y * v, a.z * w + b.z * u + c.z * v); col[0] += px[o]; col[1] += px[o + 1]; col[2] += px[o + 2]; n++; } }
  return { pts, col: n ? col.map(v => v / n / 255) : [0.2, 0.15, 0.1] };
}
// per-vertex masks on the skin: x blush, y oil, z hairline (roots), w mouth
function faceMasks(skin, hair, eyeL, eyeR) {
  const P = skin.geometry.attributes.position, n = P.count, A = new Float32Array(n * 4), mid = eyeL.clone().add(eyeR).multiplyScalar(0.5), e = eyeL.distanceTo(eyeR), p = V(); let nose = V(mid.x, mid.y - 0.65 * e, -9);
  for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i); if (abs(p.x - mid.x) < 0.15 * e && p.y < mid.y - 0.3 * e && p.y > mid.y - 1.05 * e && p.z > nose.z) nose.copy(p); }
  const g = (x, y, z, r) => exp(-((p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2) / (r * r)), H = hair ? hairPoints(hair) : null, cell = 0.012, grid = new Map(), key = (x, y, z) => x * 73856093 ^ y * 19349663 ^ z * 83492791;
  if (H) for (let i = 0; i < H.pts.length; i += 3) { const k = key(floor(H.pts[i] / cell), floor(H.pts[i + 1] / cell), floor(H.pts[i + 2] / cell)); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
  const reach = 0.0085;
  for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i); if (p.y < mid.y - 2.6 * e) continue; const X = abs(p.x - mid.x), k = i * 4;
    const ear = ss(0.98 * e, 1.12 * e, X) * ss(mid.y - 1.15 * e, mid.y - 0.8 * e, p.y) * (1 - ss(mid.y + 0.4 * e, mid.y + 0.6 * e, p.y)) * (1 - ss(mid.z - 0.9 * e, mid.z - 0.5 * e, p.z));
    A[k] = min(1, 0.75 * g(mid.x + 0.72 * e, mid.y - 0.72 * e, nose.z - 0.55 * e, 0.5 * e) + 0.75 * g(mid.x - 0.72 * e, mid.y - 0.72 * e, nose.z - 0.55 * e, 0.5 * e) + 0.45 * g(nose.x, nose.y, nose.z, 0.32 * e) + 0.8 * ear);
    A[k + 1] = min(1, g(nose.x, nose.y, nose.z, 0.3 * e) + 0.8 * g(nose.x, nose.y + 0.35 * e, nose.z - 0.12 * e, 0.28 * e) + 0.75 * g(mid.x, mid.y + 0.85 * e, nose.z - 0.35 * e, 0.6 * e) + 0.4 * g(mid.x, nose.y - 1.0 * e, nose.z - 0.25 * e, 0.25 * e));
    A[k + 3] = min(1, 1.4 * g(mid.x, nose.y - 0.5 * e, nose.z - 0.22 * e, 0.42 * e));
    if (H && p.y > mid.y - 0.1 * e) { const cx = floor(p.x / cell), cy = floor(p.y / cell), cz = floor(p.z / cell); let d2 = 1; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const L = grid.get(key(cx + a, cy + b, cz + c)); if (L) for (const q of L) { const dx = H.pts[q] - p.x, dy = H.pts[q + 1] - p.y, dz = H.pts[q + 2] - p.z, d = dx * dx + dy * dy + dz * dz; if (d < d2) d2 = d; } }
      A[k + 2] = (1 - ss(0.002, reach, Math.sqrt(d2))) * ss(mid.y - 0.05 * e, mid.y + 0.35 * e, p.y) * (1 - 0.0 * X); }
  }
  skin.geometry.setAttribute('aFace', new THREE.BufferAttribute(A, 4)); return H ? H.col : [0.2, 0.15, 0.1];
}
const NOISE = `float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float nse(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hsh(i), hsh(i + vec2(1, 0)), f.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), f.x), f.y); }
`;
function skinMaterial(map, hairCol) {
  const m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.55, specularIntensity: 0.75, sheen: 0.3, sheenColor: new THREE.Color(0xffc4b0), sheenRoughness: 0.5, bumpMap: pores(), bumpScale: 1.25, color: 0xfaf4ef, emissive: 0x3a0d06, emissiveIntensity: 0.1, emissiveMap: map }), hc = new THREE.Color().setRGB(...hairCol, THREE.SRGBColorSpace).multiplyScalar(0.7);
  m.onBeforeCompile = s => {
    s.uniforms.uHair = { value: hc };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFace; varying vec4 vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace = aFace;');
    // light that wraps past the edge of the shadow, red the furthest
    const chunk = THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'vec3 wrapK = vec3(0.36, 0.17, 0.11); vec3 skinIrr = clamp((dot(geometryNormal, directLight.direction) + wrapK) / (1.0 + wrapK), 0.0, 1.0); skinIrr *= mix(skinIrr, vec3(1.0), 0.55) * directLight.color;\n\treflectedLight.directDiffuse += skinIrr * BRDF_Lambert( material.diffuseColor );');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFace; uniform vec3 uHair;\n' + NOISE).replace('#include <lights_physical_pars_fragment>', chunk)
      .replace('#include <map_fragment>', `#include <map_fragment>
float lipK = vFace.w * smoothstep(0.02, 0.1, (diffuseColor.r - diffuseColor.g) / max(0.05, diffuseColor.r) - 0.4);
diffuseColor.rgb *= mix(vec3(1.0), vec3(1.1, 0.8, 0.77), min(1.0, vFace.x) * 0.45);
float mot = nse(vMapUv * 60.0) * 0.6 + nse(vMapUv * 150.0) * 0.4; diffuseColor.rgb *= mix(vec3(0.955, 0.93, 0.92), vec3(1.035, 1.03, 1.03), mot);
float root = smoothstep(0.02, 1.0, vFace.z); root *= mix(0.55 + 0.75 * nse(vMapUv * vec2(1100.0, 420.0)), 1.0, smoothstep(0.55, 1.0, root)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * 0.5, uHair, 0.72), clamp(root, 0.0, 1.0) * 0.8);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor - 0.06 - 0.17 * vFace.y + 0.1 * (mot - 0.5) - 0.2 * lipK + 0.25 * root, 0.2, 1.0);');
  };
  m.customProgramCacheKey = () => 'skin3'; return m;
}
function eyeMaterial(map) {
  const m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, alphaTest: 0.4, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.05 });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader
    .replace('#include <map_fragment>', `#include <map_fragment>
vec3 en = normalize(vNormal); float white = smoothstep(0.35, 0.6, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.92, 0.89, 0.87), vec3(0.95, 0.74, 0.7), smoothstep(0.55, 0.95, abs(en.x))), white);
diffuseColor.rgb *= 1.0 - 0.5 * smoothstep(0.1, 0.65, en.y) - 0.15 * smoothstep(0.25, 0.8, -en.y);`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec3 rv = reflect(-normalize(vViewPosition), normalize(vNormal)); totalEmissiveRadiance *= 1.0 - 0.7 * smoothstep(0.08, 0.62, en.y); totalEmissiveRadiance += vec3(1.0, 0.98, 0.94) * (0.9 * smoothstep(0.955, 0.992, dot(rv, normalize(vec3(-0.34, 0.46, 0.82)))) + 0.16 * smoothstep(0.965, 0.99, dot(rv, normalize(vec3(0.4, -0.3, 0.86))))); }`); };
  m.customProgramCacheKey = () => 'eye3'; return m;
}
function hairMaterials(map) {
  const base = { map, roughness: 0.5, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.1, anisotropy: 0.6, anisotropyRotation: Math.PI / 2, specularIntensity: 0.55 };
  const core = new THREE.MeshPhysicalMaterial({ ...base, alphaTest: 0.5, alphaToCoverage: true }), fringe = new THREE.MeshPhysicalMaterial({ ...base, transparent: true, depthWrite: false, alphaTest: 0.02, forceSinglePass: true });
  core.name = 'hair'; fringe.name = 'hairfringe'; return { core, fringe };
}
// turns a loaded person's plain skin, hair and eyes into the finished ones
export function finish(scene) {
  let albedo = 0.62;
  scene.updateMatrixWorld(true); const by = {}, bone = {}; scene.traverse(o => { if (o.isBone) bone[o.name] = o; if (o.isMesh) by[o.material.name] = o; });
  const hair = by.hair, skin = by.skin, w = b => b.getWorldPosition(V());
  if (skin && skin.material.map) { { const px = pixels(skin.material.map, 64); let s = 0, n = 0; for (let i = 0; i < px.length; i += 4) { const l = (px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114) / 255; if (l > 0.08) { s += l; n++; } } albedo = n ? s / n : 0.62; } const col = faceMasks(skin, hair, w(bone.eye_l), w(bone.eye_r)), m = skinMaterial(skin.material.map, col); m.name = 'skin'; skin.material = m; }
  if (by.eye) { const m = eyeMaterial(by.eye.material.map); m.name = 'eye'; by.eye.material = m; }
  if (hair) { const G = hair.geometry; if (G.index && G.attributes.uv && G.attributes.normal && !G.attributes.tangent) G.computeTangents();      // smooth shine along the strands
    const M = hairMaterials(hair.material.map); hair.material = M.core; const f = new THREE.SkinnedMesh(hair.geometry, M.fringe); f.bind(hair.skeleton, hair.bindMatrix); f.name = 'hairfringe'; f.renderOrder = 3; if (hair.morphTargetDictionary) { f.morphTargetDictionary = hair.morphTargetDictionary; f.morphTargetInfluences = hair.morphTargetInfluences.slice(); } hair.parent.add(f); }
  return albedo;      // how light the skin is (main.js: the film light)
}
