// Chapter cards for the documentary: a dark frame, a thin gold rule, the chapter number small and the title large, a slow push.
import * as THREE from 'three';

function textMesh(text, { px = 120, font = 'Georgia, serif', weight = 700, color = '#f1e6cf', h = 0.3, spacing = 0 } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = `${weight} ${px}px ${font}`;
  const w = Math.ceil(g.measureText(text).width + spacing * text.length) + 40; c.width = w; c.height = Math.round(px * 1.5);
  g.font = `${weight} ${px}px ${font}`; g.fillStyle = color; g.textBaseline = 'middle';
  if (spacing) { let x = 20; for (const ch of text) { g.fillText(ch, x, c.height / 2); x += g.measureText(ch).width + spacing; } } else g.fillText(text, 20, c.height / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(h * w / c.height, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false }));
  m.userData.text = true; return m;
}

export function card({ makeStage, W = 1280, H = 720 }, top, title, dur = 2.9) {
  const scene = makeStage({}); for (const o of [...scene.children]) o.visible = false; scene.background = new THREE.Color(0x0a0908); scene.fog = null;
  const g = new THREE.Group(); scene.add(g);
  const a = textMesh(top.toUpperCase(), { px: 70, font: 'Arial, sans-serif', weight: 600, color: '#c9a45c', h: 0.13, spacing: 14 }); a.position.y = 0.3; g.add(a);
  const b = textMesh(title, { px: 130, h: 0.36 }); b.position.y = -0.05; g.add(b);
  if (b.geometry.parameters.width > 3.4) b.scale.setScalar(3.4 / b.geometry.parameters.width);
  const rule = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.006), new THREE.MeshBasicMaterial({ color: 0xc9a45c, transparent: true, toneMapped: false })); rule.position.y = 0.17; g.add(rule);
  const c = new THREE.PerspectiveCamera(30, W / H, 0.1, 50);
  return { scene, camera: c, update(t) {
    const k = Math.min(1, t / 0.8), e = k * k * (3 - 2 * k), out = Math.max(0, Math.min(1, (dur - t) / 0.5));
    for (const m of [a, b]) m.material.opacity = e * out; rule.material.opacity = e * out; rule.scale.x = 0.2 + 0.8 * e;
    c.position.set(0, 0.05, 4.2 - t * 0.12); c.lookAt(0, 0.05, 0);
    return { ao: 0, bloom: 0.2, grade: { vignette: 0.5, contrast: 1.05 } };
  } };
}
