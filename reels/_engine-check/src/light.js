// Film light for every shot with realistic people, by itself (main.js calls it): a soft key, a fill and a rim that follow the faces in view, set so faces sit at the mood's brightness;
// soft shadows (sharp at the contact, softer with distance). Nothing to write in a shot. Per SHOTS entry: film: false (off), film: { target: 0.4, side: -1, rimK: 1.5, ratio: 0.2 } (changes).
// New looks for lit(shot, 'x'): warmRoom coldRoom tense nightRoom candle office hospital sunny overcast snowDay storm2 sunset moon. Each has its own colours of key, fill and rim.
// For a place:  lampLight(scene, { at, color, power, on })   a lamp that really lights what is under it: light, soft shadow, glow and a faint cone
//               windowLight(scene, { from, to, color, power })   daylight falling in through a window: beam, light and dust
//               haze(scene, { color, near, far, dust: [x0, y0, z0, x1, y1, z1] })   air between things
import * as THREE from 'three';
import { LOOKS } from './lib.js';
import { lightShaft, glowSprite } from './props.js';
import { dust } from './dressing.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { max, min, abs } = Math;

// ---------- soft shadows: a blocker search, then a disk as wide as the blocker is far (called before any material is made) ----------
export function softShadows() {
  const C = THREE.ShaderChunk, src = C.shadowmap_pars_fragment, a = src.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )'), b = src.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', a); if (a < 0 || b < 0 || src.includes('vogelS')) return;
  C.shadowmap_pars_fragment = (src.slice(0, a) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			{ vec2 px = vec2( 1.0 ) / shadowMapSize; float an = 6.28318 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ), zb = 0.0, nb = 0.0, sr = clamp( shadowRadius * 0.0036, 2.5 * px.x, 0.035 );
			for ( int i = 0; i < 14; i ++ ) { vec2 o = vogelS( i, 14.0, an ) * sr; float z = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + o ) ); if ( z < shadowCoord.z ) { zb += z; nb += 1.0; } }
			if ( nb > 0.5 ) { float w = clamp( ( shadowCoord.z - zb / nb ) * shadowRadius, 1.6 * px.x, 0.04 ); shadow = 0.0; for ( int i = 0; i < 22; i ++ ) shadow += texture2DCompare( shadowMap, shadowCoord.xy + vogelS( i, 22.0, an ) * w, shadowCoord.z ); shadow /= 22.0; } }
		` + src.slice(b)).replace('float getShadow(', 'vec2 vogelS( int i, float n, float a ) { float r = sqrt( ( float( i ) + 0.5 ) / n ), t = float( i ) * 2.39996 + a; return vec2( cos( t ), sin( t ) ) * r; }\n\tfloat getShadow(');
}
// the shadow's softness for this scene: how wide the light is (a window 0.1, the sun 0.02)
export function shadowSoftness(scene, film) { const k = scene.userData.key; if (!k) return; const c = k.shadow.camera; k.shadow.radius = (c.far - c.near) * (film.soft ?? 0.07) / max(0.5, c.right - c.left); }

// ---------- the lights on the faces ----------
const DEF = { key: 0xffead2, fill: 0xbcd0ee, rim: 0xd6e6ff, ratio: 0.32, rimK: 1.0, target: 0.5, soft: 0.07 };
export function filmOf(look, over) { const L = LOOKS[look] || {}, st = L.stage || {}; return { ...DEF, ...(st.sunColor ? { key: st.sunColor } : {}), ...(st.rimColor ? { rim: st.rimColor } : {}), sunDir: st.sunDir, ...(L.film || {}), ...(over || {}) }; }
export function makeFilm(scene, film) {
  const mk = c => { const l = new THREE.PointLight(c, 0, 3.2, 1.6); scene.add(l); return l; }, key = mk(film.key), key2 = mk(film.key), fill = mk(film.fill), rim = mk(film.rim), all = [key, key2, fill, rim], F = V(), d = V(), r = V(), v = V(), p = V(), up = V(0, 1, 0);
  const people = []; scene.traverse(o => { if (o.userData.face) people.push(o); });
  let side = film.side || 0; const shown = f => { for (let q = f; q; q = q.parent) if (!q.visible) return false; return true; };
  const own = new Map(); for (const f of people) { const l = mk(film.key); own.set(f, { l, k: 0 }); }      // a small light of its own for a face the others leave dark
  return { gain: 1, exposure: 1, faces: people, own,
    // the centre of the faces in view, weighted by how big they are (so it never jumps), and the lights around it
    update(cam) {
      let W = 0, spread = 0; F.set(0, 0, 0); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); const L = [];
      for (const f of people) { if (!shown(f)) continue; f.getWorldPosition(p); v.copy(p).applyMatrix4(cam.matrixWorldInverse); const z = -v.z; if (z < 0.15) continue; v.applyMatrix4(cam.projectionMatrix); const k = (1 - THREE.MathUtils.smoothstep(max(abs(v.x), abs(v.y)), 0.85, 1.25)) / (z * z); if (k <= 0) continue; F.addScaledVector(p, k); W += k; L.push([p.clone(), k]); }
      for (const o of own.values()) o.l.intensity = 0;
      if (W < 1e-4) { for (const l of all) l.intensity = 0; return; }
      F.multiplyScalar(1 / W); for (const [q, k] of L) spread += q.distanceTo(F) * k / W;
      d.copy(cam.position).sub(F); const dist = d.length(); d.y *= 0.35; d.normalize(); r.crossVectors(up, d).normalize();
      if (!side) { const s = film.sunDir ? v.set(...film.sunDir).dot(r) : -1; side = s >= 0 ? 1 : -1; }
      const S = min(1.6, 0.78 + spread * 1.5), near = min(S, max(0.45, dist * 0.8)), far = 1 - THREE.MathUtils.smoothstep(dist, 3.4, 6), g = this.gain * far, E = S * S, put = (l, a, b, c, i) => { l.position.copy(F).addScaledVector(d, a).addScaledVector(r, side * b).addScaledVector(up, c); l.intensity = i * E; l.distance = 2.3 + S; };
      put(key, 0.62 * near, 0.78 * S, 0.5 * S, 1.15 * g); put(key2, 0.8 * near, 0.3 * S, 0.75 * S, 0.5 * g);      // two keys: a wide source is softer than a point
      put(fill, 0.85 * near, -0.75 * S, -0.05, 1.25 * film.ratio * (0.25 + g) * far); put(rim, -0.62 * S, -0.62 * S, 0.6 * S, 1.4 * film.rimK * far);
      for (const [f, o] of own) if (o.k > 0.001) { f.getWorldPosition(p); o.l.position.copy(p).addScaledVector(d, 0.42).addScaledVector(r, side * 0.2).addScaledVector(up, 0.1); o.l.position.addScaledVector(v.set(0, 0, 1).applyQuaternion(f.getWorldQuaternion(new THREE.Quaternion())).setY(0), 0.18); o.l.intensity = o.k; o.l.distance = 0.95; }
    } };
}

// ---------- moods ----------
const room = (o = {}) => ({ sunDir: [1.6, 5, 3.4], sun: 1.1, sunColor: 0xffe4c0, hemi: 0.26, hemiSky: 0xc6d4e6, hemiGround: 0x4a3628, rim: 0.5, rimColor: 0xa8c8ff, env: 0.28, sky: { top: 0x1c1510, mid: 0x1c1510, horizon: 0x1c1510, floorC: 0x1c1510 }, ...o });
const out = (o = {}) => ({ sunDir: [-6, 6, 6], sun: 2.2, sunColor: 0xfff0d8, hemi: 0.6, hemiSky: 0xc2dcf8, hemiGround: 0x8a8274, rim: 0.7, env: 0.6, sky: { top: 0x3f86d4, mid: 0x8cc0f0, horizon: 0xe4eef6, floorC: 0xb8b0a4 }, fog: [0xd2e4f2, 30, 150], ...o });
const add = (n, stage, film, grade = {}, ao = 0.9) => { LOOKS[n] = { stage, film, post: { grade: { sat: 1.04, contrast: 1.08, vignette: 0.34, ...grade }, ao } }; };
add('warmRoom', room(), { key: 0xffdcae, fill: 0x9fb6dc, rim: 0xb8d2ff, ratio: 0.3, target: 0.48, soft: 0.11 }, { tint: [1.03, 1, 0.95] });
add('coldRoom', room({ sunColor: 0xd4e4ff, hemiSky: 0xb0c8e8, hemiGround: 0x3a4250, sun: 0.9 }), { key: 0xdce9ff, fill: 0x6f8fc0, rim: 0xffe0b8, ratio: 0.24, target: 0.42, soft: 0.12 }, { tint: [0.96, 1, 1.06], sat: 0.92 });
add('tense', room({ sun: 0.7, hemi: 0.14, env: 0.18, sunDir: [2.4, 4, 1.2] }), { key: 0xffe2c0, fill: 0x4a6a9c, rim: 0x9fc4ff, ratio: 0.12, rimK: 1.7, target: 0.38, soft: 0.07 }, { contrast: 1.16, sat: 0.92, vignette: 0.5 }, 1.1);
add('nightRoom', room({ sun: 0.35, sunColor: 0x9fb8e8, hemi: 0.12, hemiSky: 0x5a74a8, hemiGround: 0x1c2233, env: 0.16, rim: 0.9 }), { key: 0xffc98a, fill: 0x3f5a94, rim: 0x86aeff, ratio: 0.16, rimK: 1.5, target: 0.33, soft: 0.1 }, { tint: [0.96, 0.99, 1.06], contrast: 1.14, vignette: 0.5 });
add('candle', room({ sun: 0.18, sunColor: 0xffb060, hemi: 0.08, env: 0.12, hemiGround: 0x2a1408 }), { key: 0xffa850, fill: 0x5a3418, rim: 0xffc080, ratio: 0.18, rimK: 0.9, target: 0.34, soft: 0.16 }, { tint: [1.05, 0.99, 0.9], contrast: 1.1, sat: 0.9, vignette: 0.5 });
add('office', room({ sun: 1.5, sunColor: 0xfff6ea, hemi: 0.55, hemiSky: 0xe8f0fa, hemiGround: 0x8a8880, env: 0.45, sky: { top: 0xdfe6ee, mid: 0xdfe6ee, horizon: 0xdfe6ee, floorC: 0xc8ccd0 } }), { key: 0xfff4e6, fill: 0xcfe0f6, rim: 0xffffff, ratio: 0.5, rimK: 0.7, target: 0.54, soft: 0.13 });
add('hospital', room({ sun: 1.4, sunColor: 0xf2fbff, hemi: 0.6, hemiSky: 0xe4f4f6, hemiGround: 0x93a8a8, env: 0.45, sky: { top: 0xd8e8ea, mid: 0xd8e8ea, horizon: 0xd8e8ea, floorC: 0xc0d0d0 } }), { key: 0xf6fcff, fill: 0xc4e4e6, rim: 0xffffff, ratio: 0.48, rimK: 0.7, target: 0.52, soft: 0.14 }, { tint: [0.97, 1.02, 1.01], sat: 0.96 });
add('sunny', out(), { key: 0xffeccc, fill: 0xa8c8f0, rim: 0xfff0d0, ratio: 0.38, rimK: 1.1, target: 0.54, soft: 0.022 }, { sat: 1.1 });
add('overcast', out({ sun: 1.0, sunColor: 0xe6eef6, hemi: 0.9, hemiSky: 0xd4e0ec, sky: { top: 0x8fa4b8, mid: 0xb4c4d2, horizon: 0xdce4ea, floorC: 0xa8b0b4 }, fog: [0xc6d2da, 16, 90] }), { key: 0xeaf2fa, fill: 0xb4c8dc, rim: 0xe8f2ff, ratio: 0.5, rimK: 0.7, target: 0.48, soft: 0.2 }, { sat: 0.94 });
add('snowDay', out({ sun: 1.9, hemi: 0.75, hemiGround: 0xdfe8f0, sky: { top: 0x5f86b0, mid: 0x9dbbd6, horizon: 0xdfeaf3, floorC: 0xeaf1f7 }, fog: [0xd3e2ee, 10, 60] }), { key: 0xfff2dc, fill: 0xcfe2fa, rim: 0xffffff, ratio: 0.45, target: 0.54, soft: 0.04 }, { tint: [0.97, 1, 1.04] });
add('storm2', out({ sun: 0.9, sunColor: 0xc8d8ea, hemi: 0.7, hemiSky: 0x9fb4c8, hemiGround: 0x6a7480, sky: { top: 0x3c4856, mid: 0x67747f, horizon: 0x98a4ac, floorC: 0x70767c }, fog: [0x8d99a3, 8, 60] }), { key: 0xd8e6f6, fill: 0x5f7896, rim: 0xcfe2ff, ratio: 0.22, rimK: 1.4, target: 0.4, soft: 0.12 }, { tint: [0.93, 1, 1.07], contrast: 1.13, vignette: 0.46 });
add('sunset', out({ sunDir: [-9, 2.6, 4], sun: 2.4, sunColor: 0xffb46a, hemi: 0.36, hemiSky: 0xb8a8d8, hemiGround: 0x5a4434, sky: { top: 0x3f5290, mid: 0xc0869a, horizon: 0xffbe84, floorC: 0xd89a78 }, fog: [0xf0b890, 18, 100] }), { key: 0xffc284, fill: 0x7a78b8, rim: 0xffb070, ratio: 0.26, rimK: 1.8, target: 0.46, soft: 0.03 }, { tint: [1.06, 0.99, 0.92] });
add('moon', out({ sunDir: [5, 8, 3], sun: 0.9, sunColor: 0x9fbcf6, hemi: 0.2, hemiSky: 0x4f66a0, hemiGround: 0x161c2c, rim: 1.2, rimColor: 0x9fc0ff, env: 0.25, sky: { top: 0x070d1e, mid: 0x101c38, horizon: 0x263a60, floorC: 0x0c1424 }, fog: [0x182440, 14, 70] }), { key: 0xa8c4ff, fill: 0x2c4274, rim: 0xb8d0ff, ratio: 0.2, rimK: 1.7, target: 0.32, soft: 0.05 }, { tint: [0.92, 0.98, 1.1], contrast: 1.14, vignette: 0.5 });
for (const n of ['teal', 'orange', 'pink', 'yellow', 'purple', 'mint', 'white']) if (LOOKS[n]) LOOKS[n].film = { key: 0xfff6ec, fill: 0xeaf2ff, rim: 0xffffff, ratio: 0.5, rimK: 1.0, target: 0.56, soft: 0.1 };
for (const [n, t] of [['night', 0.32], ['store', 0.42], ['fire', 0.48], ['gold', 0.48]]) if (LOOKS[n]) LOOKS[n].film = { ...(LOOKS[n].film || {}), target: t };

// ---------- lights of the place ----------
export function lampLight(scene, { at = [0, 2, 0], color = 0xffd6a0, power = 1, cone = 0.7, floor = 0, on = null, shade = true, shadow = true } = {}) {
  const g = new THREE.Group(); g.position.set(...at); scene.add(g); const sp = new THREE.SpotLight(color, 8 * power, 7, cone, 0.75, 1.5); sp.position.y = -0.05; sp.target.position.set(0, -2, 0); g.add(sp, sp.target); if (shadow) { sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -0.002; sp.shadow.normalBias = 0.02; sp.shadow.camera.near = 0.1; sp.shadow.camera.far = 8; sp.shadow.radius = 3; }
  const pt = new THREE.PointLight(color, 1.1 * power, 4, 1.6); pt.position.y = -0.25; g.add(pt); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.6), toneMapped: false })); bulb.position.y = -0.04; bulb.userData.noShadow = true; g.add(bulb);
  if (shade) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, 0.15, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0x2f4a40, roughness: 0.45, metalness: 0.3, side: THREE.DoubleSide })); s.position.y = 0.02; g.add(s); }
  const gl = glowSprite(color, 0.6); gl.material.opacity = 0.45; gl.position.y = -0.05; g.add(gl); const h = at[1] - floor, beam = lightShaft(V(at[0], at[1] - 0.06, at[2]), V(at[0], floor, at[2]), 0.1, Math.tan(cone * 0.85) * h, color, 0.1 * power); beam.raycast = () => {}; beam.userData.noShadow = true; scene.add(beam);
  const base = [sp.intensity, pt.intensity]; (scene.userData.ticks ||= []).push(t => { const k = on ? on(t) : 1; sp.intensity = base[0] * k; pt.intensity = base[1] * k; beam.visible = k > 0.1; beam.tick(t); gl.material.opacity = 0.45 * k; });
  return { group: g, spot: sp, point: pt };
}
export function windowLight(scene, { from = [-2, 2.4, -1], to = [0.4, 0, 0.6], color = 0xdcebff, power = 1, r = 0.45 } = {}) {
  const A = V(...from), B = V(...to), s = new THREE.SpotLight(color, 22 * power, 9, 0.5, 0.6, 1.3); s.position.copy(A).addScaledVector(A.clone().sub(B).normalize(), 0.5); s.target.position.copy(B); s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.002; s.shadow.normalBias = 0.02; s.shadow.radius = 2; scene.add(s, s.target);
  const b = lightShaft(A, B, r, r * 2.3, color, 0.26 * power); b.raycast = () => {}; b.userData.noShadow = true; scene.add(b); (scene.userData.ticks ||= []).push(t => b.tick(t)); dust(scene, { box: [min(A.x, B.x), 0.1, min(A.z, B.z), max(A.x, B.x), A.y, max(A.z, B.z) + 0.4], n: 90, size: 0.009 }); return s;
}
export function haze(scene, { color = 0x9aa4ae, near = 2, far = 14, dust: D = null } = {}) { scene.fog = new THREE.Fog(color, near, far); if (D) dust(scene, { box: D, n: 160, size: 0.01 }); }
