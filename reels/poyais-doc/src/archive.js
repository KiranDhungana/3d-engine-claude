// Archive shots for long-form videos: real public-domain photos, documents and footage, shown the documentary way.
// A slow camera drift over the picture (Ken Burns), an old-film look (grain, dust, flicker, gate weave), an optional
// photo print lying on a dark surface, and a small credit line. Files live in the reel's archive/ folder
// (archive.py finds them on Wikimedia Commons, downloads them and writes archive/CREDITS.txt).
//   const ARC = await loadArchive(['portrait.jpg', 'planes/']);        // 'name/' = footage: frames from archive.py video
//   function shot7({ makeStage, W, H }) { return archive({ makeStage, W, H }, ARC['portrait.jpg'], { dur: 4.2, move: 'push', look: 'sepia', credit: 'George Watson, 1804' }); }
// move: 'push' | 'pull' | 'left' | 'right' | 'up' | 'down' | 'still' | { from: [u, v, zoom], to: [u, v, zoom] }
//   (u, v = the point of the picture in the middle of the frame, 0..1 from the top left; zoom 1 = the picture just fills the frame)
//   focus: [u, v] aims push/pull at that point (a face, a signature).
// look: 'sepia' | 'bw' | 'color' | 'film' (colour footage with heavier grain).  print: true = a photo print on a dark desk.
// path: [[u, v, zoom, time], ...] drifts through several points (reading down a document); it replaces move.
// marks: the proof, drawn on the picture as the voice says it: [{ at: 1.2, box: [u0, v0, u1, v1], kind: 'highlight' | 'underline' | 'circle' | 'box' | 'spot', dur: 0.6 }]
//   ('spot' dims everything but the box). look 'document' = clean colour for scans and newspapers, light grain, no dust.
// footage: plays at its own fps from the shot's start (+ opts.in seconds); speed: 0.5 = slow motion.
import * as THREE from 'three';

const _arc = {};
const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('archive: cannot load ' + src)); i.src = src; });
export async function loadArchive(names, dir = 'archive/') {
  await Promise.all(names.filter(n => !_arc[n]).map(async n => {
    if (n.endsWith('/')) {
      const meta = await (await fetch(dir + n + 'frames.json')).json();
      const frames = await Promise.all(Array.from({ length: meta.n }, (_, k) => load(`${dir}${n}${String(k + 1).padStart(4, '0')}.${meta.ext || 'jpg'}`)));
      _arc[n] = { kind: 'video', frames, fps: meta.fps, w: frames[0].naturalWidth, h: frames[0].naturalHeight, credit: meta.credit };
    } else { const img = await load(dir + n); _arc[n] = { kind: 'photo', img, w: img.naturalWidth, h: img.naturalHeight }; }
  }));
  return _arc;
}

const LOOKS = {
  sepia: { grade: { sat: 0.12, tint: [1.08, 0.96, 0.78], contrast: 1.08, vignette: 0.55 }, grain: 0.10, dust: 1 },
  bw: { grade: { sat: 0.0, tint: [1, 1, 1], contrast: 1.15, vignette: 0.5 }, grain: 0.10, dust: 1 },
  color: { grade: { sat: 0.92, tint: [1.02, 1.0, 0.96], contrast: 1.04, vignette: 0.35 }, grain: 0.05, dust: 0 },
  film: { grade: { sat: 0.8, tint: [1.05, 0.98, 0.9], contrast: 1.1, vignette: 0.45 }, grain: 0.12, dust: 0.6 },
  document: { grade: { sat: 0.85, tint: [1.03, 1.0, 0.95], contrast: 1.06, vignette: 0.28 }, grain: 0.04, dust: 0 },
};
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const grainTex = (() => { let t = null; return () => t || (t = (() => { const x = canvasTex(256, 256, (g, w, h) => { const d = g.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.colorSpace = THREE.NoColorSpace; return x; })()); })();

export function archive({ makeStage, W = 1080, H = 1920 }, item, opts = {}) {
  if (!item) throw new Error('archive(): item not loaded (add it to loadArchive)');
  const { dur = 4, move = 'push', focus = [0.5, 0.45], look = 'sepia', print = false, credit = item.credit || '', speed = 1, tilt = -0.035 } = opts;
  const L = LOOKS[look] || LOOKS.sepia, A = W / H;
  const scene = makeStage({}); scene.background = new THREE.Color(0x0b0a09); scene.fog = null;
  for (const o of [...scene.children]) o.visible = false;   // the stage's floor / shadow catcher would hide the lower half of the overlays
  const tex = new THREE.Texture(item.kind === 'video' ? item.frames[0] : item.img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true;
  const ia = item.w / item.h, ph = 1, pw = ia;                                   // the picture: 1 unit tall
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  const group = new THREE.Group(); group.add(pic); scene.add(group);
  const marks = opts.marks || [], mC = document.createElement('canvas'); mC.width = 1600; mC.height = Math.round(1600 / ia); const mg = mC.getContext('2d'), mT = new THREE.CanvasTexture(mC); mT.colorSpace = THREE.SRGBColorSpace;
  const markM = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: mT, transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, toneMapped: false }));
  markM.position.z = 0.0005; markM.renderOrder = 10; markM.visible = marks.length > 0; group.add(markM);
  const sC = document.createElement('canvas'); sC.width = 400; sC.height = Math.round(400 / ia); const sg = sC.getContext('2d'), sT = new THREE.CanvasTexture(sC);   // the spotlight: a plain dark veil with a hole
  const spotM = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: sT, transparent: true, depthWrite: false, toneMapped: false }));
  spotM.position.z = 0.001; spotM.renderOrder = 11; spotM.visible = marks.some(m => m.kind === 'spot'); group.add(spotM);
  function drawMarks(t) {
    sg.clearRect(0, 0, sC.width, sC.height); mg.fillStyle = '#fff'; mg.fillRect(0, 0, mC.width, mC.height); const X = u => u * mC.width, Y = v => v * mC.height, lw = mC.width / 260;
    for (const m of marks) {
      const k = ease((t - m.at) / (m.dur || 0.6)); if (k <= 0) continue; const [u0, v0, u1, v1] = m.box, x0 = X(u0), y0 = Y(v0), x1 = X(u1), y1 = Y(v1);
      mg.save(); mg.lineCap = mg.lineJoin = 'round';
      if (m.kind === 'spot') { const f = sC.width / mC.width, a0 = x0 * f, b0 = y0 * f, a1 = x1 * f, b1 = y1 * f; sg.fillStyle = `rgba(0,0,0,${0.62 * k})`; sg.fillRect(0, 0, sC.width, b0); sg.fillRect(0, b1, sC.width, sC.height - b1); sg.fillRect(0, b0, a0, b1 - b0); sg.fillRect(a1, b0, sC.width - a1, b1 - b0); }
      else if (m.kind === 'underline') { mg.strokeStyle = m.color || 'rgb(200,40,40)'; mg.lineWidth = lw * 1.3; mg.beginPath(); mg.moveTo(x0, y1 + lw); mg.lineTo(x0 + (x1 - x0) * k, y1 + lw * (1 + Math.sin(k * 9) * 0.3)); mg.stroke(); }
      else if (m.kind === 'circle') { mg.strokeStyle = m.color || 'rgb(200,40,40)'; mg.lineWidth = lw * 1.4; mg.beginPath(); mg.ellipse((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) * 0.62, (y1 - y0) * 0.75, -0.05, -1.9, -1.9 + 6.6 * k); mg.stroke(); }
      else if (m.kind === 'box') { mg.strokeStyle = m.color || 'rgb(200,40,40)'; mg.lineWidth = lw; const P = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], L = 2 * (x1 - x0 + y1 - y0); let left = L * k; mg.beginPath(); mg.moveTo(x0, y0);
        for (let i = 1; i < 5 && left > 0; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], d = Math.hypot(bx - ax, by - ay), f = Math.min(1, left / d); mg.lineTo(ax + (bx - ax) * f, ay + (by - ay) * f); left -= d; } mg.stroke(); }
      else { mg.fillStyle = m.color || 'rgb(255,224,90)'; mg.fillRect(x0, y0, (x1 - x0) * k, y1 - y0); }
      mg.restore();
    }
    mT.needsUpdate = true; sT.needsUpdate = true;
  }
  if (print) {                                                                   // a print with a white border on a dark desk, a soft shadow under it
    const b = 0.045, card = new THREE.Mesh(new THREE.PlaneGeometry(pw + b * 2, ph + b * 2.6), new THREE.MeshBasicMaterial({ color: 0xe9e2d2, toneMapped: false }));
    card.position.set(0, -b * 0.3, -0.002); group.add(card);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(pw + 0.4, ph + 0.4), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, w * 0.25, w / 2, h / 2, w * 0.5); r.addColorStop(0, 'rgba(0,0,0,0.75)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false, toneMapped: false }));
    sh.position.set(0.03, -0.04, -0.004); group.add(sh);
    const desk = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#1a130d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { g.strokeStyle = `rgba(${60 + Math.random() * 40},${40 + Math.random() * 25},${20 + Math.random() * 15},0.25)`; g.lineWidth = 1 + Math.random() * 3; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + Math.random() * 20 - 10, w * 0.7, y + Math.random() * 20 - 10, w, y + Math.random() * 16 - 8); g.stroke(); } }), toneMapped: false }));
    desk.material.map.wrapS = desk.material.map.wrapT = THREE.RepeatWrapping; desk.material.map.repeat.set(8, 8); desk.position.z = -0.01; scene.add(desk);
    group.rotation.z = tilt;
  }
  // the film layer in front of the lens: grain, dust specks and the odd hair (redrawn per frame, the same every render)
  const c = new THREE.PerspectiveCamera(30, A, 0.01, 100), tanH = Math.tan(THREE.MathUtils.degToRad(15));
  const film = new THREE.Group(); c.add(film); scene.add(c);
  const grain = new THREE.Mesh(new THREE.PlaneGeometry(2 * tanH * 0.1 * A * 1.02, 2 * tanH * 0.1 * 1.02), new THREE.MeshBasicMaterial({ map: grainTex(), transparent: true, opacity: L.grain, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }));
  grain.position.z = -0.1; grain.renderOrder = 50; film.add(grain);
  const dustC = document.createElement('canvas'); dustC.width = 640; dustC.height = Math.round(640 / A); const dg = dustC.getContext('2d'), dustT = new THREE.CanvasTexture(dustC);
  const dust = new THREE.Mesh(grain.geometry, new THREE.MeshBasicMaterial({ map: dustT, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  dust.position.z = -0.0999; dust.renderOrder = 51; film.add(dust);
  if (credit) {
    const ct = canvasTex(1024, 64, (g, w, h) => { g.font = '500 30px Georgia, serif'; g.fillStyle = 'rgba(235,228,214,0.82)'; g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 6; g.fillText(credit, 8, 42); });
    const ch = 2 * tanH * 0.1 * 0.03, cw = ch * 16, cm = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    cm.position.set(-tanH * 0.1 * A + cw / 2 + tanH * 0.1 * 0.06, -tanH * 0.1 + ch * 1.4, -0.0998); cm.renderOrder = 52; film.add(cm);
  }
  // camera path: where the frame's centre is on the picture (u, v) and how far in (zoom)
  const P = { push: [[focus[0], focus[1], 1.0], [focus[0], focus[1], 1.14]], pull: [[focus[0], focus[1], 1.16], [focus[0], focus[1], 1.0]],
    left: [[0.62, 0.5, 1.12], [0.38, 0.5, 1.12]], right: [[0.38, 0.5, 1.12], [0.62, 0.5, 1.12]], up: [[0.5, 0.6, 1.12], [0.5, 0.4, 1.12]], down: [[0.5, 0.4, 1.12], [0.5, 0.6, 1.12]], still: [[0.5, 0.5, 1.03], [0.5, 0.5, 1.03]] };
  const path = typeof move === 'object' ? [move.from, move.to] : (P[move] || P.push);
  // distance at which the picture just covers the frame (a print shows its border: a little further back)
  const cover = (Math.max(ia >= A ? ph : pw / A, 1e-3) / 2) / tanH * (print ? 1.32 : 1);
  return {
    scene, camera: c,
    update(t) {
      let k = ease(t / Math.max(dur, 0.1)), [u0, v0, z0] = path[0], [u1, v1, z1] = path[1];
      if (opts.path) { const Q = opts.path; let i = 0; while (i < Q.length - 2 && t > Q[i + 1][3]) i++; const a0 = Q[i], a1 = Q[Math.min(i + 1, Q.length - 1)];
        [u0, v0, z0] = a0; [u1, v1, z1] = a1; k = a1 === a0 ? 0 : ease((t - a0[3]) / Math.max(a1[3] - a0[3], 0.05)); }
      const z = z0 + (z1 - z0) * k, d = cover / z, hh = tanH * d, hw = hh * A;
      let u = u0 + (u1 - u0) * k, v = v0 + (v1 - v0) * k;
      // keep the frame inside the picture (prints may show the desk)
      let x = (u - 0.5) * pw, y = (0.5 - v) * ph;
      if (!print) { x = Math.max(-pw / 2 + hw, Math.min(pw / 2 - hw, x)); y = Math.max(-ph / 2 + hh, Math.min(ph / 2 - hh, y)); if (hw > pw / 2) x = 0; if (hh > ph / 2) y = 0; }
      const fr = Math.floor(t * 30), wv = L.dust ? 0.0012 * d : 0;                      // gate weave
      c.position.set(x + (hash(fr) - 0.5) * wv, y + (hash(fr + 7) - 0.5) * wv, d); c.lookAt(x, y, 0); c.rotation.z = 0;
      if (item.kind === 'video') { const i = Math.min(item.frames.length - 1, Math.max(0, Math.floor(((opts.in || 0) + t * speed) * item.fps))); if (tex.image !== item.frames[i]) { tex.image = item.frames[i]; tex.needsUpdate = true; } }
      const fl = L.dust ? 0.93 + 0.07 * hash(fr * 3.1) : 1; pic.material.color.setScalar(fl);
      grain.material.map.offset.set(hash(fr * 1.7), hash(fr * 2.3));
      dg.clearRect(0, 0, dustC.width, dustC.height);
      if (L.dust) {
        for (let i = 0; i < 9 * L.dust; i++) { const a = hash(fr * 13 + i), b = hash(fr * 17 + i * 3), r = 0.6 + hash(fr * 5 + i) * 2.2; dg.fillStyle = hash(i + fr) > 0.5 ? 'rgba(12,10,8,0.7)' : 'rgba(240,232,220,0.55)'; dg.beginPath(); dg.arc(a * dustC.width, b * dustC.height, r, 0, 6.3); dg.fill(); }
        if (hash(fr * 0.37) > 0.8) { const x0 = hash(fr * 9) * dustC.width; dg.strokeStyle = 'rgba(230,222,205,0.35)'; dg.lineWidth = 1; dg.beginPath(); dg.moveTo(x0, 0); dg.lineTo(x0 + (hash(fr) - 0.5) * 8, dustC.height); dg.stroke(); }
        if (hash(fr * 0.71) > 0.9) { const x0 = hash(fr * 4) * dustC.width, y0 = hash(fr * 6) * dustC.height; dg.strokeStyle = 'rgba(10,8,6,0.6)'; dg.lineWidth = 1.2; dg.beginPath(); dg.moveTo(x0, y0); dg.quadraticCurveTo(x0 + 20, y0 + 10, x0 + 8, y0 + 34); dg.stroke(); }
      }
      dustT.needsUpdate = true;
      if (marks.length) drawMarks(t);
      return { grade: L.grade, bloom: 0.08, ao: 0, exposure: 1 };
    },
  };
}

// the stand-in for a Blender shot (blender/shots.py) in the three.js edit: a dark frame that reel.py render replaces.
//   { start: 12.4, end: 18.0, blender: 'hall', build: blenderSlot }
export function blenderSlot({ makeStage, W = 1280, H = 720 }) {
  const scene = makeStage({}); for (const o of [...scene.children]) o.visible = false; scene.background = new THREE.Color(0x101010);
  const c = new THREE.PerspectiveCamera(30, W / H, 0.1, 10); c.position.set(0, 0, 1);
  return { scene, camera: c, update() { return { ao: 0, bloom: 0, qaIgnore: true }; } };
}
