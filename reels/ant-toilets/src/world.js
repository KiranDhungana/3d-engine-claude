// Real light and real surfaces (Poly Haven, CC0, in people/world): a photographed sky lights the scene and fills every
// reflection, and scanned materials (colour, bumps, roughness, contact shadow) replace flat colours.
//   const W = await loadWorld({ skies: ['lebombo'], surfaces: ['wood_floor_deck', 'plastered_wall_02'] });   // top of shots.js
//   in a shot:  useSky(scene, W.sky.lebombo, { turn: 1.2, dim: 0.6 });   floor.material = W.surface('wood_floor_deck', { size: 2 });
// Skies: potsdamer_platz (city street, overcast) lebombo (sunny room, big windows) studio_small_08 (soft studio)
//   kloofendal_48d_partly_cloudy_puresky (open sky, sun) venice_sunset (golden hour) brown_photostudio_02 (warm studio)
// Surfaces: concrete_floor_02 brick_wall_001 red_brick_03 wood_floor_deck laminate_floor_02 asphalt_02 plastered_wall_02
//   painted_plaster_wall rocky_terrain_02 aerial_beach_01 (sand)
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const ROOT = 'people/world/';
const _sky = {}, _tex = {};
export async function loadWorld({ skies = [], surfaces = [] } = {}) {
  const rg = new RGBELoader(), tl = new THREE.TextureLoader();
  await Promise.all([
    ...skies.map(async n => { if (_sky[n]) return; const t = await rg.loadAsync(`${ROOT}sky/${n}.hdr`); t.mapping = THREE.EquirectangularReflectionMapping; _sky[n] = t; }),
    ...surfaces.map(async n => { if (_tex[n]) return; const [diff, nor, rough, ao] = await Promise.all(['diff', 'nor', 'rough', 'ao'].map(k => tl.loadAsync(`${ROOT}tex/${n}_${k}.jpg`)));
      diff.colorSpace = THREE.SRGBColorSpace; for (const t of [diff, nor, rough, ao]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; } _tex[n] = { diff, nor, rough, ao }; }),
  ]);
  return { sky: _sky, surface };
}

// where the sun (the brightest patch) is in a sky photo: u across the image (0..1) and its height (0 horizon .. 1 overhead)
export function sunOf(tex) {
  if (tex.userData.sun) return tex.userData.sun;
  const { data, width: w, height: h } = tex.image, n = data.length / (w * h), F = THREE.DataUtils.fromHalfFloat, half = tex.type === THREE.HalfFloatType;
  let best = -1, bu = 0, bv = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * n, L = half ? F(data[i]) + F(data[i + 1]) + F(data[i + 2]) : data[i] + data[i + 1] + data[i + 2]; if (L > best) { best = L; bu = (x + 0.5) / w; bv = (y + 0.5) / h; } }
  return (tex.userData.sun = { u: bu, height: Math.cos(bv * Math.PI) });
}
// the same sky photo spun around by du of its width (a copy; the original stays)
const _rolled = new Map();
function rollSky(tex, du) {
  const { data, width: w, height: h } = tex.image, n = data.length / (w * h), sh = ((Math.round(du * w) % w) + w) % w;
  const key = tex.uuid + ':' + sh; if (_rolled.has(key)) return _rolled.get(key);
  const out = new data.constructor(data.length);
  for (let y = 0; y < h; y++) { const r = y * w * n; out.set(data.subarray(r, r + (w - sh) * n), r + sh * n); out.set(data.subarray(r + (w - sh) * n, r + w * n), r); }
  const t = new THREE.DataTexture(out, w, h, tex.format, tex.type); for (const k of ['mapping', 'colorSpace', 'minFilter', 'magFilter', 'flipY', 'generateMipmaps', 'wrapS', 'wrapT']) t[k] = tex[k];
  t.needsUpdate = true; t.userData.sun = { ...sunOf(tex), u: (sunOf(tex).u + sh / w) % 1 }; _rolled.set(key, t); return t;
}
// the sun's direction in the world for a sky photo as it is used
export function sunDir(tex) { const s = sunOf(tex), phi = (s.u - 0.5) * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - s.height ** 2)); return new THREE.Vector3(Math.cos(phi) * r, s.height, Math.sin(phi) * r).normalize(); }

// light the scene with a photographed sky.
//   sunAt: where its sun goes, as a compass angle seen from the subject: 0 = behind them (-z), PI/2 = from their right (+x),
//          -PI/2 = from -x, PI = from the camera side (+z). The scene's key (shadow) light moves there too, so shadows agree.
//   turn: spin the photo by this angle instead (radians). dim: scale the stage's fill lights so the sky does the filling.
//   show: also see the photo behind (blur softens it); strength: how much light the sky gives.
export function useSky(scene, tex, { strength = 1, turn = 0, dim = 0.55, show = false, blur = 0.05, sunAt = null, keyLight = true } = {}) {
  let sky = tex;
  if (sunAt !== null) { const want = Math.atan2(-Math.cos(sunAt), Math.sin(sunAt)) / (Math.PI * 2) + 0.5; sky = rollSky(tex, want - sunOf(tex).u); }
  else if (turn) sky = rollSky(tex, turn / (Math.PI * 2));
  scene.environment = sky; scene.environmentIntensity = strength;
  if (show) { scene.background = sky; scene.backgroundBlurriness = blur; scene.traverse(o => { if (o.isMesh && o.renderOrder === -10) o.visible = false; }); }
  scene.traverse(o => { if (o.isHemisphereLight || o.isAmbientLight) o.intensity *= dim; });
  if (sunAt !== null && keyLight) { const d = sunDir(sky); if (d.y < 0.12) d.y = 0.12; d.normalize();
    scene.traverse(o => { if (o.isDirectionalLight && o.castShadow) { const tg = o.target.position, dist = o.position.distanceTo(tg) || 10; o.position.copy(tg).addScaledVector(d, dist); } }); }
  scene.userData.photoSky = sky; return scene;
}

// a scanned material. size: metres one tile of the texture covers (1 to 3 is life size); repeat: [u, v] tiles instead;
// tint: multiply the colour; bump: normal strength; extra: more MeshStandardMaterial options
export function surface(name, { size = 2, repeat = null, tint = 0xffffff, bump = 1, w = 10, h = 10, rotate = 0, ...extra } = {}) {
  const T = _tex[name]; if (!T) throw new Error(`surface ${name} not loaded: add it to loadWorld({ surfaces })`);
  const rep = repeat || [w / size, h / size], c = t => { const x = t.clone(); x.needsUpdate = true; x.repeat.set(rep[0], rep[1]); x.rotation = rotate; return x; };
  return new THREE.MeshStandardMaterial({ map: c(T.diff), normalMap: c(T.nor), normalScale: new THREE.Vector2(bump, bump), roughnessMap: c(T.rough), roughness: 1,
    aoMap: c(T.ao), aoMapIntensity: 1, color: tint, ...extra });
}
