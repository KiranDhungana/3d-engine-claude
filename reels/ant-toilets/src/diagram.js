// Glowing documentary diagrams for long-form videos: org charts, money trails, who-knew-whom maps, timelines.
// Neon cards (with a photo from the archive if you like) appear one by one, glowing lines draw between them,
// money / people flow along a line as moving dots, and the camera drifts in 3D, then can glide from card to card.
//   function shot9({ makeStage, W, H }) { return diagram({ makeStage, W, H }, {
//     dur: 7, title: 'THE MONEY TRAIL',
//     nodes: [{ id: 'mac', label: 'GREGOR MACGREGOR', sub: '"Cazique of Poyais"', img: ARC['macgregor_watson.jpg'], at: [0.5, 0.22], t: 0.3 },
//             { id: 'bonds', label: 'POYAIS BONDS', sub: '£200,000 · 1822', at: [0.25, 0.62], t: 1.4, color: '#ffc04d' }],
//     links: [{ from: 'mac', to: 'bonds', t: 1.0, label: 'sold', flow: true }],
//     focus: [[3.0, 'bonds', 1.5], [5.0, null, 1]] }); }
// at: [x, y] on the board, 0..1 from the top left. t: when it appears (seconds into the shot). links: elbow lines (org-chart style);
// curve: true for a smooth arc; flow: dots travel along it; dashed: true for a doubtful link. focus: [[t, nodeId | null, zoom], ...].
// colour: one accent for the whole chart (color) or per node / link; red ('#ff4d4d') for a victim or a loss.
import * as THREE from 'three';

const ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);
const easeOut = k => k < 0 ? 0 : k > 1 ? 1 : 1 - (1 - k) ** 3;
const hex = c => new THREE.Color(c);

function card({ label, sub = '', img = null, color = '#4fc3ff', w = 640 }) {
  const ph = img ? 300 : 0, h = 120 + ph + (sub ? 56 : 0), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  const r = 22, rr = (x, y, ww, hh) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.closePath(); };
  g.fillStyle = 'rgba(6,14,24,0.92)'; rr(6, 6, w - 12, h - 12); g.fill();
  g.strokeStyle = color; g.lineWidth = 5; g.shadowColor = color; g.shadowBlur = 18; rr(6, 6, w - 12, h - 12); g.stroke(); g.shadowBlur = 0;
  if (img) { const s = Math.min(img.naturalWidth / (w - 60), img.naturalHeight / ph), sw = (w - 60) * s, sh = ph * s;
    g.save(); g.beginPath(); g.rect(30, 30, w - 60, ph); g.clip(); g.filter = 'grayscale(0.55) contrast(1.1)'; g.drawImage(img, (img.naturalWidth - sw) / 2, Math.max(0, (img.naturalHeight - sh) * 0.25), sw, sh, 30, 30, w - 60, ph); g.restore();
    g.fillStyle = color; g.globalAlpha = 0.12; g.fillRect(30, 30, w - 60, ph); g.globalAlpha = 1; g.strokeStyle = color; g.lineWidth = 2; g.strokeRect(30, 30, w - 60, ph); }
  g.textAlign = 'center'; g.fillStyle = '#eaf6ff'; let fs = 46; g.font = `800 ${fs}px Arial, sans-serif`; while (g.measureText(label).width > w - 60 && fs > 20) g.font = `800 ${--fs}px Arial, sans-serif`;
  g.fillText(label, w / 2, ph + (img ? 30 : 0) + 78);
  if (sub) { g.fillStyle = color; g.font = '500 34px Georgia, serif'; g.fillText(sub, w / 2, ph + (img ? 30 : 0) + 128); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { tex: t, aspect: w / h };
}
function textPlane(text, { size = 0.32, color = '#9fdcff', font = '700 72px Arial, sans-serif' } = {}) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = font; const tw = Math.ceil(g.measureText(text).width) + 40; c.width = tw; c.height = 110;
  g.font = font; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 5; g.textBaseline = 'middle'; g.fillText(text, 20, 58);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size * tw / 110 * 1.4, size * 1.4), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
  m.userData.text = true; return m;
}

export function diagram({ makeStage, W = 1280, H = 720 }, o = {}) {
  const { dur = 6, nodes = [], links = [], color = '#4fc3ff', title = '', focus = [], tilt = 0.18, glow = 2.6 } = o;
  const A = W / H, BW = 16, BH = BW / Math.max(A, 1.0001) * (A >= 1 ? 1 : 1);   // the board: 16 wide (landscape), height from the frame
  const bh = A >= 1 ? 9 : 16 * 1.6;
  const P = ([u, v]) => new THREE.Vector3((u - 0.5) * BW, (0.5 - v) * bh, 0);
  const scene = makeStage({}); for (const ob of [...scene.children]) ob.visible = false;
  scene.background = new THREE.Color(0x03070d); scene.fog = null;
  const board = new THREE.Group(); scene.add(board);
  // a faint grid and a soft centre glow behind everything
  const gc = document.createElement('canvas'); gc.width = gc.height = 1024; const gg = gc.getContext('2d'); const grd = gg.createRadialGradient(512, 512, 40, 512, 512, 560);
  grd.addColorStop(0, 'rgba(30,80,120,0.55)'); grd.addColorStop(1, 'rgba(3,7,13,0)'); gg.fillStyle = grd; gg.fillRect(0, 0, 1024, 1024);
  gg.strokeStyle = 'rgba(80,160,220,0.10)'; gg.lineWidth = 2; for (let i = 0; i <= 1024; i += 64) { gg.beginPath(); gg.moveTo(i, 0); gg.lineTo(i, 1024); gg.stroke(); gg.beginPath(); gg.moveTo(0, i); gg.lineTo(1024, i); gg.stroke(); }
  const gt = new THREE.CanvasTexture(gc); gt.colorSpace = THREE.SRGBColorSpace;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(BW * 2.4, bh * 2.4), new THREE.MeshBasicMaterial({ map: gt, toneMapped: false, depthWrite: false }));
  back.position.z = -1.2; board.add(back);
  // nodes
  const N = {};
  for (const n of nodes) {
    const col = n.color || color, { tex, aspect } = card({ label: n.label, sub: n.sub, img: n.img && (n.img.img || n.img), color: col });
    const w = n.w || (n.img ? 3.4 : 3.6), h = w / aspect, g = new THREE.Group(); g.position.copy(P(n.at));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }));
    m.userData.text = true; g.add(m);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.08, h + 0.08), new THREE.MeshBasicMaterial({ color: hex(col).multiplyScalar(glow), transparent: true, opacity: 0, toneMapped: false, depthWrite: false }));
    halo.position.z = -0.01; g.add(halo); board.add(g); N[n.id] = { n, g, m, halo, w, h };
  }
  // links: a path of points (elbow or arc), drawn as thin glowing strips that grow along the path
  const L = links.map(l => {
    const a = N[l.from], b = N[l.to]; if (!a || !b) throw new Error(`diagram link ${l.from} -> ${l.to}: unknown node`);
    const pa = a.g.position.clone(), pb = b.g.position.clone(), down = pb.y < pa.y;
    const s = pa.clone().add(new THREE.Vector3(0, (down ? -1 : 1) * a.h / 2, 0)), e = pb.clone().add(new THREE.Vector3(0, (down ? 1 : -1) * b.h / 2, 0));
    let pts;
    if (l.curve) { const mid = s.clone().lerp(e, 0.5).add(new THREE.Vector3(0, 0.9, 0)); pts = new THREE.QuadraticBezierCurve3(s, mid, e).getPoints(40); }
    else if (Math.abs(s.x - e.x) < 0.05) pts = [s, e];
    else { const my = (s.y + e.y) / 2; pts = [s, new THREE.Vector3(s.x, my, 0), new THREE.Vector3(e.x, my, 0), e]; }
    const col = hex(l.color || b.n.color || color).multiplyScalar(glow), segs = [], lens = []; let total = 0;
    for (let i = 0; i < pts.length - 1; i++) { const d = pts[i].distanceTo(pts[i + 1]); lens.push(d); total += d; }
    for (let i = 0; i < pts.length - 1; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.045), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: l.dashed ? 0.55 : 1, toneMapped: false, depthWrite: false }));
      m.position.z = -0.02; board.add(m); segs.push(m);
    }
    const dots = l.flow ? Array.from({ length: 5 }, () => { const d = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), new THREE.MeshBasicMaterial({ color: hex(l.color || color).multiplyScalar(glow * 1.5), transparent: true, toneMapped: false, depthWrite: false })); d.position.z = -0.01; board.add(d); return d; }) : [];
    const lab = l.label ? textPlane(l.label, { size: 0.26, color: l.color || '#9fdcff' }) : null; if (lab) { const q = pts[Math.floor(pts.length / 2)].clone().lerp(pts[Math.ceil(pts.length / 2) - 1 < 0 ? 0 : Math.ceil(pts.length / 2) - 1], 0.5); lab.position.set(q.x + 0.15, q.y + 0.22, 0.01); lab.material.opacity = 0; board.add(lab); }
    const at = d => { let k = d; for (let i = 0; i < lens.length; i++) { if (k <= lens[i]) return pts[i].clone().lerp(pts[i + 1], lens[i] ? k / lens[i] : 0); k -= lens[i]; } return pts[pts.length - 1].clone(); };
    return { l, pts, segs, lens, total, dots, lab, at, t0: l.t ?? Math.max(N[l.from].n.t || 0, 0) + 0.3, td: l.dur || 0.8 };
  });
  const head = title ? textPlane(title, { size: 0.5, color: '#ffffff', font: '800 72px Arial, sans-serif' }) : null;
  if (head) { head.position.set(-BW / 2 + 0.4 + head.geometry.parameters.width / 2, bh / 2 - 0.55, 0.02); board.add(head); }
  const c = new THREE.PerspectiveCamera(32, A, 0.05, 200), base = (bh / 2) / Math.tan(THREE.MathUtils.degToRad(16)) * 1.08;
  const fk = [[0, null, 1], ...focus];
  return {
    scene, camera: c,
    update(t) {
      for (const k in N) { const { n, g, m, halo } = N[k], a = easeOut((t - (n.t || 0)) / 0.5); g.scale.setScalar(0.85 + 0.15 * a); m.material.opacity = a; halo.material.opacity = 0.35 * a * (0.8 + 0.2 * Math.sin(t * 3 + g.position.x)); g.visible = a > 0.001; }
      for (const r of L) {
        const k = ease((t - r.t0) / r.td), d = r.total * k; let left = d;
        r.segs.forEach((m, i) => { const a = r.pts[i], b = r.pts[i + 1], len = Math.min(r.lens[i], Math.max(0, left)); left -= r.lens[i]; m.visible = len > 0.001;
          if (!m.visible) return; const dir = b.clone().sub(a).normalize(), mid = a.clone().addScaledVector(dir, len / 2); m.position.set(mid.x, mid.y, -0.02); m.scale.x = len; m.rotation.z = Math.atan2(dir.y, dir.x);
          if (r.l.dashed) m.material.opacity = 0.35 + 0.25 * (Math.sin(t * 8 + i) > 0); });
        r.dots.forEach((dt, i) => { const on = k >= 1; dt.visible = on; if (on) { const f = ((t * 0.45 + i / r.dots.length) % 1); dt.position.copy(r.at(f * r.total)); dt.position.z = -0.01; } });
        if (r.lab) r.lab.material.opacity = easeOut((t - r.t0 - r.td * 0.6) / 0.4);
      }
      if (head) head.material.opacity = easeOut(t / 0.6);
      // camera: drift in 3D, gliding to focused cards
      let i = 0; while (i < fk.length - 1 && t >= fk[i + 1][0]) i++;     // fk[i] is the latest focus; glide 1.1 s from the one before it
      const prev = fk[Math.max(0, i - 1)], now = fk[i], kk = i === 0 ? 1 : ease((t - now[0]) / 1.1);
      const tgt = id => id && N[id] ? N[id].g.position.clone() : new THREE.Vector3(0, 0, 0);
      const cur = tgt(prev[1]).lerp(tgt(now[1]), kk), zz = base / ((prev[2] || 1) + ((now[2] || 1) - (prev[2] || 1)) * kk), dr = t / Math.max(dur, 1);
      c.position.set(cur.x + Math.sin(dr * 1.4) * 0.6 - tilt * zz * 0.25, cur.y - 0.25 + Math.cos(dr * 1.1) * 0.2, zz * (1 - 0.06 * dr));
      c.lookAt(cur.x, cur.y, 0);
      return { bloom: 1.6, ao: 0, exposure: 1, grade: { sat: 1.05, contrast: 1.08, vignette: 0.42 } };
    },
  };
}
