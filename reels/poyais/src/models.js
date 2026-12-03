// Real scanned models from Poly Haven (CC0), served from models/ (a link to library/polyhaven/<id>/<id>_1k.gltf).
//   await loadModels(['WoodenChair_01', ...]);   once, before the shots build
//   const m = model('WoodenChair_01', { h: 0.95, at: [x, 0, z], ry: 0.3 });   a clone, feet on y = at[1], h = height in metres (or w = width)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const LIB = {};
export async function loadModels(ids) {
  const L = new GLTFLoader();
  await Promise.all(ids.filter(i => !LIB[i]).map(async i => {
    const g = await L.loadAsync(`models/${i}/${i}_1k.gltf`), s = g.scene;
    s.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; const m = o.material; if (m && m.map) m.map.anisotropy = 8; } });
    const b = new THREE.Box3().setFromObject(s), size = b.getSize(new THREE.Vector3());
    LIB[i] = { s, b, size };
  }));
  return LIB;
}
export const modelSize = i => LIB[i].size.clone();
export function model(i, { h, w, k, at = [0, 0, 0], ry = 0 } = {}) {
  const e = LIB[i]; if (!e) throw new Error('model not loaded: ' + i);
  const sc = k ?? (h ? h / e.size.y : w ? w / Math.max(e.size.x, e.size.z) : 1);
  const inner = e.s.clone(true), c = e.b.getCenter(new THREE.Vector3());
  inner.position.set(-c.x, -e.b.min.y, -c.z);
  const g = new THREE.Group(); g.add(inner); g.scale.setScalar(sc); g.rotation.y = ry; g.position.set(...at);
  g.userData.model = i; return g;
}
