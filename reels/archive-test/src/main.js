import * as THREE from 'three';
import { W as _W, H as _H, ASPECT, BAND as _BAND, CAPTIONS_ON } from './size.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
THREE.Sprite.prototype.raycast = function () {};      // glows are never hit by the frame check
import { softShadows, shadowSoftness, filmOf, makeFilm } from './light.js';
softShadows();
import { SHOTS, CAPTIONS, DURATION, FADES } from './shots.js';

const W = _W, H = _H;
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('stage').prepend(renderer.domElement);
{ const st = document.getElementById('stage').style; st.width = W + 'px'; st.height = H + 'px'; const ce = document.getElementById('cap'); if (ce && ASPECT > 1) { ce.style.top = Math.round(_BAND[0] * H) + 'px'; ce.style.fontSize = '40px'; } const hd = document.getElementById('hud'); if (hd && ASPECT > 1) { hd.style.left = '10px'; hd.style.top = (H + 10) + 'px'; } }

// ---------- shared environment (reflections for the metal) ----------
const SKY_FRAG = `
  uniform vec3 top, mid, horizon, floorC; varying vec3 vDir;
  void main(){
    vec3 d = normalize(vDir);
    float y = d.y;
    vec3 c = y > 0.0 ? mix(mix(horizon, mid, smoothstep(0.0,0.12,y)), top, smoothstep(0.1,0.8,y))
                     : mix(horizon, floorC, smoothstep(0.0,-0.08,y));
    gl_FragColor = vec4(c,1.0);
    #include <colorspace_fragment>
  }`;
export function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color(0x2b78d6) }, mid: { value: new THREE.Color(0x5b9fea) },
      horizon: { value: new THREE.Color(0x92c3f2) }, floorC: { value: new THREE.Color(0xa9cdf1) },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = (modelMatrix*vec4(position,1.)).xyz - cameraPosition; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z = gl_Position.w; }`,
    fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, toneMapped: false,
  });
}
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
{
  const s = new THREE.Mesh(new THREE.SphereGeometry(20, 64, 32), skyMaterial());
  s.material.toneMapped = true; envScene.add(s);
  const u = s.material.uniforms;
  u.top.value.set(0x9aa6b6); u.mid.value.set(0xb7c2cf); u.horizon.value.set(0xe2e6ea); u.floorC.value.set(0x5c6066);
  const panel = (w, h, pos, inten) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(inten, inten, inten), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); envScene.add(m);
  };
  panel(8, 4, [-6, 8, 6], 3.2);   // key softbox
  panel(4, 10, [9, 3, -2], 1.6); // rim strip
  panel(10, 3, [0, 4, -9], 1.0);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x7d8fa6 }));
  fl.rotation.x = -Math.PI / 2; fl.position.y = -1.2; fl.material.color.set(0x55595f); envScene.add(fl);
}
const envTex = pmrem.fromScene(envScene, 0.02).texture;

export function makeStage({ shadowSize = 3, sunDir = [-3, 6, 4], sun = 2.3, sunColor = 0xfff3e6, hemi = 0.75, hemiSky = 0xcfe4ff, hemiGround = 0x7f93ad,
  rim = 1.2, rimColor = 0xdbe9ff, sky = null, fog = null, env = 1.0 } = {}) {
  const scene = new THREE.Scene();
  scene.environment = envTex;
  scene.environmentIntensity = env;
  const skyM = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), skyMaterial());
  skyM.frustumCulled = false; skyM.renderOrder = -10;
  if (sky) for (const k of ['top', 'mid', 'horizon', 'floorC']) if (sky[k] != null) skyM.material.uniforms[k].value.set(sky[k]);
  scene.add(skyM); scene.userData.sky = skyM;
  // haze: [colour, near, far] fades the distance into the air
  if (fog) scene.fog = new THREE.Fog(fog[0], fog[1], fog[2]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: 0x1a3a66, opacity: 0.32 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  scene.add(new THREE.HemisphereLight(hemiSky, hemiGround, hemi));
  const key = new THREE.DirectionalLight(sunColor, sun);
  key.position.set(...sunDir); key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  const c = key.shadow.camera; c.left = c.bottom = -shadowSize; c.right = c.top = shadowSize; c.near = 0.5; c.far = 30;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  scene.add(key, key.target);
  const rimL = new THREE.DirectionalLight(rimColor, rim); rimL.position.set(4, 3, -5); scene.add(rimL);
  scene.userData.key = key;
  return scene;
}

// ---------- post ----------
const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const composer = new EffectComposer(renderer, rt);
const dummyScene = new THREE.Scene(), dummyCam = new THREE.PerspectiveCamera();
const renderPass = new RenderPass(dummyScene, dummyCam);
const bokeh = new BokehPass(dummyScene, dummyCam, { focus: 2, aperture: 0.002, maxblur: 0.01 });
// ambient occlusion: soft darkening where surfaces meet (corners, under carts, feet on the ground)
const gtao = new GTAOPass(dummyScene, dummyCam, W, H);
gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.5, thickness: 1.2, scale: 1.1, samples: 16 });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6 });
// glows, sparks, beams and smoke are not surfaces: keep them out of the occlusion
gtao.overrideVisibility = function () { const cache = this._visibilityCache; this.scene.traverse(o => { cache.set(o, o.visible); const m = o.material; if (o.isPoints || o.isLine || o.isSprite || (m && (m.transparent || m.blending === THREE.AdditiveBlending))) o.visible = false; }); };
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.25, 0.4, 1.6);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.28 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: new THREE.Vector3(0, 0, 0) }, uSat: { value: 1 }, uCon: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVig, uSat, uCon; uniform vec3 uTint, uLift; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime*7.13) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(l), c.rgb, uSat) * uTint;
      c.rgb = (c.rgb - 0.5) * uCon + 0.5 + uLift * (1.0 - l);
      vec2 q = vUv - 0.5; q.x *= ${ASPECT.toFixed(4)};
      c.rgb *= 1.0 - uVig * smoothstep(0.18, 0.62, length(q));
      c.rgb += (h(vUv*1280.0) - 0.5) * 0.018;
      gl_FragColor = c; }`,
});
composer.addPass(renderPass);
composer.addPass(gtao);
composer.addPass(bokeh);
composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.addPass(grade);


// ---------- edit effects: transitions between shots, impact frames ----------
// set per frame from the SHOTS entries (in / impacts) or from a shot's update() return { fx: {...} }
const fxPass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(0, 0) }, uShift: { value: new THREE.Vector2(0, 0) },
    uZoom: { value: 0 }, uFlash: { value: 0 }, uAber: { value: 0 }, uPunch: { value: 0 }, uGlitch: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uDir, uShift; uniform float uZoom, uFlash, uAber, uPunch, uGlitch, uTime; varying vec2 vUv;
    float h(float n){ return fract(sin(n * 91.345) * 47453.5453); }
    vec2 mir(vec2 p){ return 1.0 - abs(1.0 - mod(p, 2.0)); }
    vec3 tap(vec2 p){ return texture2D(tDiffuse, mir(p)).rgb; }
    vec3 aber(vec2 p){ vec2 d = (p - 0.5) * uAber; return vec3(tap(p + d).r, tap(p).g, tap(p - d).b); }
    void main(){
      vec2 uv = vUv + uShift;
      if (uGlitch > 0.0) { float row = floor(vUv.y * 38.0); float k = step(1.0 - uGlitch * 0.6, h(row + floor(uTime * 24.0)));
        uv.x += (h(row * 3.1 + floor(uTime * 24.0)) - 0.5) * 0.18 * uGlitch * k; }
      uv = 0.5 + (uv - 0.5) * (1.0 - uPunch * 0.06);
      vec3 c = vec3(0.0); float n = 0.0;
      for (int i = 0; i < 16; i++) { float f = float(i) / 15.0 - 0.5;
        vec2 p = uv + uDir * f + (uv - 0.5) * uZoom * f;
        c += aber(p); n += 1.0; }
      c /= n;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(c, (c - 0.5) * (1.0 + uPunch * 0.8) + 0.5 + uPunch * 0.06, uPunch);
      c = mix(c, vec3(1.0), uFlash);
      gl_FragColor = vec4(c, 1.0); }`,
});
composer.insertPass(fxPass, composer.passes.indexOf(grade));   // after the tone mapping, before the grade and grain

// ---------- timeline ----------
const capEl = document.getElementById('cap');
const fadeEl = document.getElementById('fade');
const hud = document.getElementById('hud');
const built = new Map();
// long videos: keep only a few built shots; free the GPU memory of the others (three.js uploads anything again if it is reused)
const KEEP = 3;
function freeShot(j) { const sh = built.get(j); built.delete(j); if (!sh || !sh.scene) return; const seen = new Set();
  sh.scene.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
    for (const m of [].concat(o.material || [])) { if (seen.has(m)) continue; seen.add(m); for (const k in m) { const v = m[k]; if (v && v.isTexture && !v.isRenderTargetTexture && v.image && !seen.has(v)) { seen.add(v); v.dispose(); } } m.dispose(); }
    if (o.isLight && o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } });
  renderer.renderLists.dispose(); }
function getShot(i) {
  if (!built.has(i)) { const far = [...built.keys()].filter(j => j !== i).sort((x, y) => Math.abs(y - i) - Math.abs(x - i)); while (built.size >= KEEP && far.length) freeShot(far.shift());
    built.set(i, SHOTS[i].build({ makeStage, W, H })); }
  return built.get(i);
}

// speed ramps: ramp: [[at, dur, rate], ...] in the shot's own time; the speed eases 1 -> rate -> 1 across each window
function rampTime(lt, ramps, speed = 1) {
  if (!ramps || !ramps.length) return lt * speed;
  const sp = u => { let s = speed; for (const [at, dur, rate] of ramps) { const k = (u - at) / dur; if (k > 0 && k < 1) { const e = k < 0.22 ? k / 0.22 : k > 0.78 ? (1 - k) / 0.22 : 1; s *= 1 - (1 - rate) * e * e * (3 - 2 * e); } } return s; };
  let T = 0; const st = 1 / 240; for (let u = 0; u < lt; u += st) T += sp(u + st / 2) * Math.min(st, lt - u); return T;
}
// transitions: the entry of the shot that starts at a cut decides it (in: 'whip' | 'whipUp' | 'whipDown' | 'whipRight' | 'zoom' | 'flash' | 'glitch' | 'cut')
const WHIP = { whip: [-1, 0], whipRight: [1, 0], whipUp: [0, 1], whipDown: [0, -1] };
// transition rules (so a video never turns into a string of whips): at least TRANSITION_GAP seconds between transitions,
// at most MAX_WHIPS whips per video; anything over becomes a plain cut unless the SHOTS entry says force: true.
const TRANSITION_GAP = 4.5, MAX_WHIPS = 3;
const EDGE = (() => { const out = []; let last = -1e9, whips = 0;
  SHOTS.forEach((S, i) => {
    let k = i && S.in && S.in !== 'cut' ? S.in : 'cut', why = '';
    if (k !== 'cut' && !S.force) { if (S.start - last < TRANSITION_GAP) { why = 'too soon after the last one'; k = 'cut'; } else if (WHIP[k] && whips >= MAX_WHIPS) { why = 'whip limit reached'; k = 'cut'; } }
    if (k !== 'cut') { last = S.start; if (WHIP[k]) whips++; }
    out.push({ kind: k, asked: S.in || 'cut', why });
  });
  return out; })();
window.EDGE_INFO = EDGE.map((e, i) => ({ shot: i + 1, at: SHOTS[i].start, ...e }));
function edgeFx(t) {
  const fx = { dir: [0, 0], shift: [0, 0], zoom: 0, flash: 0, aber: 0, punch: 0, glitch: 0 };
  for (let i = 1; i < SHOTS.length; i++) {
    const S = SHOTS[i], kind = EDGE[i].kind; if (kind === 'cut') continue;
    const d = (S.inDur ?? (WHIP[kind] ? 0.2 : 0.24)) / 2, c = S.start; if (t < c - d || t > c + d) continue;
    const p = (t - (c - d)) / (2 * d), a = 1 - Math.abs(p * 2 - 1);            // 0 .. 1 at the cut .. 0
    if (WHIP[kind]) { const [x, y] = WHIP[kind], m = p < 0.5 ? p : p - 1;
      fx.dir = [x * a * 0.16, y * a * 0.16 * ASPECT]; fx.shift = [-x * m * 0.35, -y * m * 0.35 * ASPECT]; fx.aber = a * 0.015; }
    if (kind === 'zoom') { fx.zoom = a * 0.35 * (p < 0.5 ? 1 : -1); fx.aber = a * 0.03; fx.flash = a * a * 0.15; }
    if (kind === 'flash') fx.flash = a ** 1.5 * 0.95;
    if (kind === 'glitch') { fx.glitch = a; fx.aber = a * 0.04; }
  }
  return fx;
}
// impacts: impacts: [t, ...] or [[t, strength], ...] in the shot's own (output) time: a punch frame, aberration and a shake
function impactAt(lt, list) {
  let k = 0; for (const it of list || []) { const [at, s] = Array.isArray(it) ? it : [it, 1]; const u = lt - at; if (u >= 0 && u < 0.7) k = Math.max(k, s * Math.exp(-u * 7)); }
  return k;
}

window.DURATION = DURATION;
window.renderAt = (t) => {
  let idx = SHOTS.findIndex(s => t >= s.start && t < s.end);
  if (idx < 0) idx = SHOTS.length - 1;
  const def = SHOTS[idx];
  const shot = getShot(idx);
  if (!shot.film0) startFilm(idx, shot, def);      // before anything is posed for this frame
  const lt = t - def.start;
  const r = shot.update(rampTime(lt, def.ramp, def.speed), t) || {};
  // ambient life (dust, smoke, birds, clocks, background extras): anything a kit put in scene.userData.ticks runs every frame
  for (const f of shot.scene.userData.ticks || []) f(rampTime(lt, def.ramp, def.speed), t);
  const cam = shot.camera;
  // impact: punch frame + shake on top of the shot's camera (restored after the render)
  const imp = impactAt(lt, def.impacts), p0 = cam.position.clone(), q0 = cam.quaternion.clone(), fov0 = cam.fov;
  if (imp > 0.001) { const w = lt * 60; cam.position.x += Math.sin(w * 1.7) * 0.06 * imp * (def.shake ?? 1); cam.position.y += Math.sin(w * 2.3 + 1) * 0.05 * imp * (def.shake ?? 1);
    cam.rotateZ(Math.sin(w * 1.1) * 0.02 * imp); cam.fov = fov0 * (1 - 0.07 * imp); }
  cam.aspect = W / H; cam.updateProjectionMatrix();
  shot.scene.userData.sky.position.copy(cam.position);
  if (shot.filmRig) shot.filmRig.update(cam);
  renderPass.scene = bokeh.scene = gtao.scene = shot.scene;
  renderPass.camera = bokeh.camera = gtao.camera = cam;
  gtao.enabled = (r.ao ?? 1) > 0; gtao.blendIntensity = r.ao ?? 1;
  const g = r.grade || {}; const gu = grade.uniforms;
  gu.uTint.value.set(...(g.tint || [1, 1, 1])); gu.uLift.value.set(...(g.lift || [0, 0, 0])); gu.uSat.value = g.sat ?? 1; gu.uCon.value = g.contrast ?? 1; gu.uVig.value = g.vignette ?? 0.28;
  const dof = r.dof || { focus: 3, aperture: 0, maxblur: 0 };
  bokeh.enabled = dof.aperture > 0;
  bokeh.uniforms.focus.value = dof.focus;
  bokeh.uniforms.aperture.value = dof.aperture;
  bokeh.uniforms.maxblur.value = dof.maxblur ?? 0.012;
  bokeh.uniforms.nearClip.value = cam.near; bokeh.uniforms.farClip.value = cam.far;
  bloom.strength = (r.bloom ?? 0.35) * 0.6;
  renderer.toneMappingExposure = (r.exposure ?? 1.0) * (shot.filmRig ? shot.filmRig.exposure : 1);
  grade.uniforms.uTime.value = t;
  const fx = Object.assign(edgeFx(t), r.fx || {}), fu = fxPass.uniforms; const pk = imp > 0.001 && lt - (def.impacts || []).map(i => Array.isArray(i) ? i[0] : i).filter(a => a <= lt).pop() < 2.5 / 30 ? imp : 0;
  fu.uDir.value.set(...fx.dir); fu.uShift.value.set(...fx.shift); fu.uZoom.value = fx.zoom; fu.uFlash.value = Math.max(fx.flash, pk * 0.35);
  fu.uAber.value = fx.aber + imp * 0.035; fu.uPunch.value = Math.max(fx.punch, pk); fu.uGlitch.value = fx.glitch; fu.uTime.value = t;
  fxPass.enabled = fu.uDir.value.lengthSq() + fu.uShift.value.lengthSq() + Math.abs(fx.zoom) + fu.uFlash.value + fu.uAber.value + fu.uPunch.value + fx.glitch > 1e-5;
  composer.render();
  cam.position.copy(p0); cam.quaternion.copy(q0); cam.fov = fov0;
  // captions + fades
  const c = CAPTIONS.filter(c => t >= c[0]).pop();
  capEl.textContent = CAPTIONS_ON && c && (c[2] == null || t < c[2]) ? c[1] : '';
  let f = 0;
  for (const [a, b, c2, d] of FADES) if (t >= a && t < d) f = Math.max(f, t < b ? (t - a) / (b - a) : t < c2 ? 1 : (d - t) / (d - c2));
  fadeEl.style.opacity = f;
  hud.textContent = `t=${t.toFixed(2)} shot ${idx}`;
  return idx;
};


// ---------- film light: once per shot, two moments are looked at without and with the lights, and their strength is set so the faces sit at the mood's brightness ----------
function startFilm(idx, shot, def) {
  shot.film0 = true; if (def.film === false) return; const film = filmOf(shot.look, def.film), rig = makeFilm(shot.scene, film); if (!rig.faces.length) return;
  shadowSoftness(shot.scene, film); shot.filmRig = rig;
  const each = new Map(), faceLight = t => { window.renderAt(t); lumaNow(); let s = 0, w = 0; const cam = shot.camera; shot.scene.updateMatrixWorld(true); cam.updateMatrixWorld(true);
    for (const f of rig.faces) { if (!shown(f)) continue; const F = sphereRect(f, cam); if (!F || F.inF < 0.6 || F.h < 0.035) continue; const c = f.getWorldPosition(new THREE.Vector3()), face = new THREE.Vector3(0, 0, 1).applyQuaternion(f.getWorldQuaternion(new THREE.Quaternion())).dot(cam.position.clone().sub(c).normalize()); if (face < 0.05) continue;
      let root = f; while (root && root.userData.albedo === undefined) root = root.parent; const tone = 0.6 + 0.4 * Math.min(1, (root ? root.userData.albedo : 0.62) / 0.62), mx = (F.x1 - F.x0) * 0.2, my = (F.y1 - F.y0) * 0.2, k = F.h * F.h * (0.15 + face), q = lightIn(F.x0 + mx, F.y0 + my, F.x1 - mx, F.y1 - my, 2).mean / tone; (each.get(f) || each.set(f, []).get(f)).push(q); s += q * k; w += k; continue; s += lightIn(F.x0 + mx, F.y0 + my, F.x1 - mx, F.y1 - my, 2).mean / tone * k; w += k; }
    return w ? [s / w, w] : null; };
  const end = Math.min(def.end, DURATION), ts = [0.25, 0.7].map(k => def.start + (end - def.start) * k), meas = g => { rig.gain = g; let s = 0, w = 0; for (const t of ts) { const r = faceLight(t); if (r) { s += r[0] * r[1]; w += r[1]; } } return w ? s / w : null; };
  const a = meas(0), b = a === null ? null : meas(1); rig.gain = 0.6;
  if (a !== null) { rig.gain = Math.max(0.12, Math.min(2.4, (film.target - a) / Math.max(0.02, b - a))); let now = a + (b - a) * rig.gain;
    if (rig.gain > 1.2) now = meas(rig.gain) ?? now;                                   // strong light bends away from a straight line: look once more
    if (now > film.target * 1.06) rig.exposure = Math.max(0.6, (film.target / now) ** 1.45); else if (now < film.target * 0.85) rig.exposure = Math.min(1.35, (film.target / now) ** 1.2); }
  each.clear(); meas(rig.gain); for (const [f, L] of each) { const m = L.reduce((x, y) => x + y, 0) / L.length; if (m < film.target * 0.72) rig.own.get(f).k = Math.min(0.9, (film.target * 0.8 - m) * 2.2); }
  shot.update(rampTime(0, def.ramp, def.speed), def.start);
}


// ---------- frame check (text QA): node render.mjs check ----------
// Every object with userData.tag (people, horses, tanks... and anything a shot tags) is measured at time t:
// how much of it is in frame, how tall it is on screen, whether a face (userData.face) sits under a caption,
// and whether something else blocks the camera's view of it. Plus the frame's brightness.
const _bx = new THREE.Box3(), _pv = new THREE.Vector3(), _rc = new THREE.Raycaster();
const BAND = _BAND;
function rectOf(o, cam) {
  _bx.setFromObject(o); if (_bx.isEmpty()) return null;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, behind = 0;
  for (let i = 0; i < 8; i++) {
    _pv.set(i & 1 ? _bx.max.x : _bx.min.x, i & 2 ? _bx.max.y : _bx.min.y, i & 4 ? _bx.max.z : _bx.min.z).applyMatrix4(cam.matrixWorldInverse);
    if (_pv.z > -cam.near) { behind++; continue; }
    _pv.applyMatrix4(cam.projectionMatrix); const x = (_pv.x + 1) / 2, y = (1 - _pv.y) / 2;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (behind === 8) return { inF: 0, h: 0, behind };
  const cw = Math.max(0, Math.min(1, x1) - Math.max(0, x0)), ch = Math.max(0, Math.min(1, y1) - Math.max(0, y0));
  const area = Math.max(1e-6, (x1 - x0) * (y1 - y0));
  return { inF: behind ? Math.min(1, cw * ch / area) * 0.99 : cw * ch / area, h: ch, w: cw, x0, x1, y0, y1, behind, box: _bx.clone() };
}
// a face is round: measure it as a sphere (a box's near corners over-measure it in close-ups)
function sphereRect(o, cam) {
  _bx.setFromObject(o); if (_bx.isEmpty()) return null; const S = _bx.getBoundingSphere(new THREE.Sphere()), z = _bx.getSize(new THREE.Vector3()); S.radius = Math.max(z.x, z.y) / 2;
  const c = S.center.clone().applyMatrix4(cam.matrixWorldInverse); if (c.z > -cam.near) return { inF: 0, h: 0 };
  const P = cam.projectionMatrix.elements, x = P[0] * c.x / -c.z, y = P[5] * c.y / -c.z, rx = P[0] * S.radius / -c.z, ry = P[5] * S.radius / -c.z;
  const x0 = (x - rx + 1) / 2, x1 = (x + rx + 1) / 2, y0 = (1 - y - ry) / 2, y1 = (1 - y + ry) / 2;
  const cw = Math.max(0, Math.min(1, x1) - Math.max(0, x0)), ch = Math.max(0, Math.min(1, y1) - Math.max(0, y0));
  return { inF: cw * ch / Math.max(1e-6, (x1 - x0) * (y1 - y0)), h: ch, x0, x1, y0, y1 };
}
const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };   // visible, and so are its parents
const isPart = (hit, o) => { for (let p = hit; p; p = p.parent) if (p === o) return true; return false; };
function blockedBy(o, R, cam, scene) {
  const c = R.box.getCenter(new THREE.Vector3()), s = R.box.getSize(new THREE.Vector3());
  const pts = [c, ...[[-.3, .2], [.3, .2], [0, .35], [0, -.3]].map(([a, b]) => c.clone().add(new THREE.Vector3(s.x * a, s.y * b, 0)))];
  let blocked = 0, by = null;
  for (const p of pts) {
    const d = p.clone().sub(cam.position), dist = d.length(); _rc.set(cam.position, d.normalize()); _rc.far = dist;
    const hit = _rc.intersectObjects(scene.children, true).find(h => shown(h.object) && !h.object.isPoints && !h.object.isSprite && !h.object.isLine
      && h.object !== scene.userData.sky && !h.object.userData.liquid && !(h.object.material && (h.object.material.transparent || h.object.material.blending === THREE.AdditiveBlending)));
    if (hit && !isPart(hit.object, o) && hit.distance < dist - 0.05) { blocked++; by = by || hit.object; }
  }
  if (!by) return [0, ''];
  _bx.setFromObject(by); const z = _bx.getSize(new THREE.Vector3()), w = _bx.getCenter(new THREE.Vector3());
  const name = by.userData.tag || by.parent?.userData?.tag || by.geometry?.type?.replace('Geometry', '').toLowerCase() || 'mesh';
  return [blocked / pts.length, `${name} ${z.x.toFixed(1)}x${z.y.toFixed(1)}x${z.z.toFixed(1)} at ${w.x.toFixed(1)},${w.y.toFixed(1)},${w.z.toFixed(1)}`];
}
let px = null;   // the last frame read back (bottom row first)
// the light in a part of the frame (0..1, y down): mean brightness, share of blown-out pixels
function lightIn(x0 = 0, y0 = 0, x1 = 1, y1 = 1, step = 4) {
  let s = 0, w = 0, n = 0; for (let y = Math.max(0, y0 * H | 0); y < Math.min(H, y1 * H); y += step) for (let x = Math.max(0, x0 * W | 0); x < Math.min(W, x1 * W); x += step) { const i = ((H - 1 - y) * W + x) * 4, a = px[i], b = px[i + 1], c = px[i + 2]; const l = a * 0.299 + b * 0.587 + c * 0.114; s += l; if (l > 235) w++; n++; }
  return n ? { mean: s / n / 255, blown: w / n } : { mean: 0.5, blown: 0 };
}
// the rectangle the letters really fill on a text canvas (uv, y up), measured once per redraw
function inkRect(tex) {
  if (tex.userData.ink && tex.userData.inkV === tex.version) return tex.userData.ink; const c = tex.image, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
  for (let y = 0; y < c.height; y += 4) for (let x = 0; x < c.width; x += 4) if (d[(y * c.width + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  tex.userData.inkV = tex.version; return (tex.userData.ink = x1 < 0 ? null : [x0 / c.width, 1 - y1 / c.height, x1 / c.width, 1 - y0 / c.height]);
}
// big words and numbers in the scene: canvas text drawn on top (bigText) or anything marked userData.text
function textRects(scene, cam) {
  const out = [], v = new THREE.Vector3(); scene.traverse(o => {
    const m = o.material, canvas = o.isMesh && m && !Array.isArray(m) && m.map && m.map.image && m.map.image.getContext && m.transparent && m.depthTest === false && o.geometry.type === 'PlaneGeometry';
    if ((!canvas && !o.userData.text) || !shown(o)) return;
    if (!canvas) { const R = rectOf(o, cam); if (R && !R.behind && R.h) out.push([R.x0, R.y0, R.x1, R.y1]); return; }
    const k = inkRect(m.map), g = o.geometry.parameters; if (!k || m.opacity < 0.2) return; let r = [1e9, 1e9, -1e9, -1e9];
    for (const [a, b] of [[k[0], k[1]], [k[2], k[1]], [k[0], k[3]], [k[2], k[3]]]) { v.set((a - 0.5) * g.width, (b - 0.5) * g.height, 0).applyMatrix4(o.matrixWorld).applyMatrix4(cam.matrixWorldInverse); if (v.z > -cam.near) return; v.applyMatrix4(cam.projectionMatrix); const x = (v.x + 1) / 2, y = (1 - v.y) / 2; r = [Math.min(r[0], x), Math.min(r[1], y), Math.max(r[2], x), Math.max(r[3], y)]; }
    out.push(r); });
  return out;
}
// is the face covered by something that is not its own person?
function faceHidden(face, person, cam, scene) {
  const c = face.getWorldPosition(new THREE.Vector3()), right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); let n = 0, by = null;
  for (const [a, b] of [[0, 0], [0.04, 0.03], [-0.04, 0.03], [0, -0.07]]) { const d = c.clone().addScaledVector(right, a).addScaledVector(up, b).sub(cam.position), dist = d.length(); _rc.set(cam.position, d.normalize()); _rc.far = dist;
    const hit = _rc.intersectObjects(scene.children, true).find(h => shown(h.object) && !h.object.isPoints && !h.object.isSprite && !h.object.isLine && h.object !== scene.userData.sky && !h.object.userData.liquid && !(h.object.material && (h.object.material.transparent || h.object.material.blending === THREE.AdditiveBlending)) && !isPart(h.object, person) && h.distance < dist - 0.12);
    if (hit) { n++; by = by || hit.object; } }
  if (n < 3) return ''; let q = by; while (q && !q.userData.tag) q = q.parent; if (q) return q.userData.tag; _bx.setFromObject(by); const z = _bx.getSize(new THREE.Vector3()); return `${by.geometry?.type?.replace('Geometry', '').toLowerCase() || 'mesh'} ${z.x.toFixed(1)}x${z.y.toFixed(1)}x${z.z.toFixed(1)}`;
}
function lumaNow() {
  const gl = renderer.getContext(); px = px || new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let s = 0, n = 0; for (let y = 4; y < H; y += 32) for (let x = 4; x < W; x += 32) { const i = (y * W + x) * 4; s += px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114; n++; }
  return s / n / 255;
}
window.SHOT_TIMES = SHOTS.map(s => [s.start, Math.min(s.end, DURATION)]);
// hook test: how many times the picture changes in the first 3 s (cuts and camera re-frames) and how close the first frame is
window.hookReport = () => {
  // a re-frame is a camera jump far bigger than the motion just before it (a fast continuous move is not a cut)
  let prevP = null, prevD = null, prevIdx = -1, changes = 0, vP = 0, vA = 0, prime = false, firstChange = null; const P = new THREE.Vector3(), D = new THREE.Vector3();
  for (let t = 0; t < Math.min(3, DURATION); t += 1 / 30) {
    const idx = Math.max(0, SHOTS.findIndex(s => t >= s.start && t < s.end)), def = SHOTS[idx], shot = getShot(idx);
    shot.update(rampTime(t - def.start, def.ramp, def.speed), t); const c = shot.camera; c.updateMatrixWorld(true);
    c.getWorldPosition(P); c.getWorldDirection(D);
    if (idx !== prevIdx && prevIdx >= 0) { changes++; prime = true; firstChange ??= +t.toFixed(2); }
    else if (prevP) {
      const dP = P.distanceTo(prevP), dA = D.angleTo(prevD);
      if (prime) { vP = dP; vA = dA; prime = false; }            // the first frame after a cut sets the new shot's speed
      else if ((dP > 0.08 && dP > 5 * vP + 0.02) || (dA > 0.15 && dA > 5 * vA + 0.02)) { changes++; prime = true; firstChange ??= +t.toFixed(2); }
      else { vP = dP; vA = dA; }
    }
    prevP = P.clone(); prevD = D.clone(); prevIdx = idx;
  }
  const r = window.checkAt(0.25), big = (r.line.match(/h(\d+)%/g) || []).map(x => +x.slice(1, -1));
  // a person on screen in the first frame (in frame, head showing), and how tall
  // (a big hand in a macro counts too: a hand doing the thing is a person on screen)
  const ppl = r.line.split(' | ').filter(x => (/^person\d+ \d+%/.test(x) && / head (\d+)%/.test(x) && +x.match(/ head (\d+)%/)[1] > 50) || (/^hand\d+ (\d+)%/.test(x) && +x.match(/^hand\d+ (\d+)%/)[1] > 50));
  const personH = ppl.length ? Math.max(...ppl.map(x => +x.match(/ h(\d+)%/)[1])) : 0;
  // action: does any tagged thing in the first shot move by itself (not just the camera) between 0.1 s and 0.9 s?
  const s0 = getShot(0), boxes = t => { s0.update(rampTime(t - SHOTS[0].start, SHOTS[0].ramp, SHOTS[0].speed), t); s0.scene.updateMatrixWorld(true); const B = [];
    s0.scene.traverse(o => { if (o.userData.tag && o.visible) B.push(new THREE.Box3().setFromObject(o)); }); return B; };
  const b0 = boxes(0.1), b1 = boxes(Math.min(0.9, SHOTS[0].end - 0.05)); let action = 0;
  // people: how far a face or a hand travels (a whole-body box hides an arm at work)
  const parts = t => { boxes(t); const B = []; s0.scene.traverse(o => { if (o.userData.face || o.userData.hand) B.push(o.getWorldPosition(new THREE.Vector3())); }); return B; };
  const h0 = parts(0.1); for (const u of [0.35, 0.6, Math.min(0.9, SHOTS[0].end - 0.05)]) parts(u).forEach((p, i) => { if (h0[i]) action = Math.max(action, p.distanceTo(h0[i]) / 1.8); });
  b0.forEach((a, i) => { const b = b1[i]; if (!b || a.isEmpty()) return; const sz = a.getSize(new THREE.Vector3()).length() || 1;
    action = Math.max(action, (a.min.distanceTo(b.min) + a.max.distanceTo(b.max)) / 2 / sz); });
  return { changes, firstChange: firstChange ?? 3, firstShot: +(Math.min(SHOTS[0].end, DURATION) - SHOTS[0].start).toFixed(2), hook: !!SHOTS[0].hook,
    biggest: big.length ? Math.max(...big) : 0, personH, action: +action.toFixed(2), loop: !!SHOTS[SHOTS.length - 1].loop, line: r.line };
};
window.checkAt = (t) => {
  const idx = window.renderAt(t), shot = getShot(idx), cam = shot.camera, scene = shot.scene;
  scene.updateMatrixWorld(true); cam.updateMatrixWorld(true);
  const cap = CAPTIONS.filter(c => t >= c[0]).pop(), capOn = CAPTIONS_ON && cap && (cap[2] == null || t < cap[2]);
  const out = [], flags = []; const count = {}; const L = lumaNow(), faces = { big: 0, seen: 0 };
  scene.traverse(o => {
    if (!o.userData.tag || !o.visible) return;
    const R = rectOf(o, cam); if (!R) return;
    const k = o.userData.tag, n = (count[k] = (count[k] || 0) + 1), id = `${k}${n}`;
    let face = null; o.traverse(f => { if (f.userData.face && !face) face = f; });
    const F = face ? sphereRect(face, cam) : null;
    if (F && F.inF > 0.3 && (R.behind || R.inF < 0.02)) { R.inF = Math.max(R.inF, F.inF * 0.99); R.h = Math.max(R.h, F.h); }   // legs towards the lens spoil the body's box: go by the face
    if (R.inF < 0.02) { out.push(`${id} out`); return; }
    let note = `${id} ${(R.inF * 100).toFixed(0)}% h${(R.h * 100).toFixed(0)}%`;
    if (R.behind) note += ' (camera inside or behind it)';
    const big = R.box && R.box.getSize(new THREE.Vector3()).length() > 6;       // tanks, buildings: framing them partly is normal
    if (face) {                                                                  // people: the head matters, not the legs
      if (F) note += ` head ${(F.inF * 100).toFixed(0)}%`;
      if (F && F.inF > 0.03 && F.inF < 0.7 && F.h > 0.03) flags.push(`${id} head cut by the frame edge (${(F.inF * 100).toFixed(0)}% in)`);
      if (F && F.inF > 0.3 && capOn) { const cy = (F.y0 + F.y1) / 2, q = (F.y1 - F.y0) * 0.25, cx = (F.x0 + F.x1) / 2;
        if (cy + q > BAND[0] && cy - q < BAND[1] && cx > (ASPECT > 1 ? 0.25 : 0.12) && cx < (ASPECT > 1 ? 0.75 : 0.88)) flags.push(`${id} face under the caption "${cap[1]}"`); }
      if (F && F.inF > 0.6 && F.h > 0.05) {
        const toCam = cam.position.clone().sub(face.getWorldPosition(new THREE.Vector3())).normalize(), facing = new THREE.Vector3(0, 0, 1).applyQuaternion(face.getWorldQuaternion(new THREE.Quaternion())).dot(toCam), hid = facing > -0.1 ? faceHidden(face, o, cam, scene) : '';
        faces.big++; if (hid) flags.push(`${id} face hidden behind ${hid}`); else if (facing > 0.05) faces.seen++;
        if (facing > 0.25 && !hid) { const mx = (F.x1 - F.x0) * 0.22, my = (F.y1 - F.y0) * 0.22, l = lightIn(F.x0 + mx, F.y0 + my, F.x1 - mx, F.y1 - my, 2); note += ` light ${l.mean.toFixed(2)}`; if (l.mean < 0.2) flags.push(`${id} face too dark (${l.mean.toFixed(2)}): add a soft PointLight in front`); if (l.blown > 0.12 || l.mean > 0.79) flags.push(`${id} face too bright (${l.mean.toFixed(2)})`); }
      }
      const miss = o.userData.miss; if (miss) o.traverse(h => { const m = h.userData.hand && miss[h.userData.hand]; if (m > 0.09) { const p = h.getWorldPosition(new THREE.Vector3()).project(cam); if (Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95 && p.z < 1) flags.push(`${id} ${h.userData.hand === 'l' ? 'left' : 'right'} hand ${(m * 100).toFixed(0)} cm short of its target`); } });
      if (R.inF < 0.3 && R.h > 0.08 && !(F && F.inF > 0.85)) flags.push(`${id} mostly out of frame`);
    } else if (!big && R.inF < 0.5 && R.h > 0.08 && R.h < 0.6 && R.w < 0.7) flags.push(`${id} only ${(R.inF * 100).toFixed(0)}% in frame`);
    const [bf, by] = R.box && !big ? blockedBy(o, R, cam, scene) : [0, ''];
    if (bf >= 0.6) { note += ` blocked ${(bf * 100).toFixed(0)}%`; if (bf >= 0.8 && R.inF > 0.3) flags.push(`${id} hidden behind ${by}`); }
    out.push(note);
  });
  if (faces.big && !faces.seen) flags.push('faces: nobody in frame shows an uncovered face');
  const W0 = lightIn(0, 0, 1, 1, 6).blown; if (W0 > 0.18) flags.push(`light: ${(W0 * 100).toFixed(0)}% of the frame is blown-out white (less sun or fill, or a darker white)`);
  for (const [x0, y0, x1, y1] of textRects(scene, cam)) { const inn = Math.max(0, Math.min(1, x1) - Math.max(0, x0)) * Math.max(0, Math.min(1, y1) - Math.max(0, y0)) / Math.max(1e-6, (x1 - x0) * (y1 - y0)); if (inn > 0.1 && inn < 0.985) flags.push(`text: cut by the frame edge (${(inn * 100).toFixed(0)}% in)`); else if (inn >= 0.985 && capOn && y0 < BAND[1] && y1 > BAND[0] && y1 - y0 < 0.4) flags.push('text: under the caption'); }
  if (capOn && capEl.textContent) { const r = document.createRange(); r.selectNodeContents(capEl); const q = r.getBoundingClientRect(), z = renderer.domElement.getBoundingClientRect(); if (q.width > z.width * 0.95) flags.push(`text: caption "${cap[1]}" is ${(q.width / z.width * 100).toFixed(0)}% of the frame's width (split it in two)`); }
  if (L < 0.06) flags.push(`frame very dark (${L.toFixed(2)})`); if (L > 0.88) flags.push(`frame washed out (${L.toFixed(2)})`);
  if (!out.some(s => !s.endsWith(' out')) && out.length) flags.push('no tagged subject in view');
  const ign = SHOTS[idx].qaIgnore || [];                                   // per shot: ['person1', ...] for intended framing
  for (let i = flags.length - 1; i >= 0; i--) if (ign.some(g => flags[i].startsWith(g + ' ') || flags[i].startsWith(g + ':'))) flags.splice(i, 1);
  return { idx, t, luma: L, line: out.join(' | ') || '(nothing tagged)', flags };
};


// ---------- motion blur: average n sub-frames across the shutter (0.5 = a film camera's 180 degrees) ----------
// Sub-frames never cross a cut (they stay inside the shot of time t). Used by `render.mjs video` (MB=4 by default; MB=1 turns it off).
let blurCanvas = null, blurCtx = null;
window.renderAtBlur = (t, n = 4, shutter = 0.5, fps = 30) => {
  if (!blurCanvas) {
    blurCanvas = document.createElement('canvas'); blurCanvas.width = W; blurCanvas.height = H;
    Object.assign(blurCanvas.style, { position: 'absolute', left: '0', top: '0', width: W + 'px', height: H + 'px', pointerEvents: 'none' });
    renderer.domElement.after(blurCanvas); blurCtx = blurCanvas.getContext('2d');
  }
  if (n <= 1) { blurCanvas.style.display = 'none'; return window.renderAt(t); }
  blurCanvas.style.display = 'block';
  const idx = Math.max(0, SHOTS.findIndex(s => t >= s.start && t < s.end)), s0 = SHOTS[idx].start, s1 = Math.min(SHOTS[idx].end, DURATION) - 1e-4;
  const span = shutter / fps; let out = idx;
  for (let k = 0; k < n; k++) {
    const tk = Math.min(s1, Math.max(s0, t + (k / (n - 1) - 0.5) * span));
    out = window.renderAt(tk);
    blurCtx.globalAlpha = 1 / (k + 1); blurCtx.drawImage(renderer.domElement, 0, 0);   // a running average
  }
  blurCtx.globalAlpha = 1;
  window.renderAt(t);                       // captions, fades and the hud belong to the frame's own time
  return out;
};

// interactive preview: ?t=12.3 for a still, otherwise realtime playback
const qs = new URLSearchParams(location.search);
window.ready = document.fonts.ready.then(() => true);
if (qs.has('t')) window.ready.then(() => window.renderAt(parseFloat(qs.get('t'))));
else if (!qs.has('render')) {
  const audio = new Audio('./audio.m4a');
  let t0 = null;
  document.body.addEventListener('click', () => { audio.currentTime = 0; audio.play(); t0 = performance.now(); });
  const loop = () => { const t = t0 ? ((performance.now() - t0) / 1000) % DURATION : 0; window.renderAt(t); requestAnimationFrame(loop); };
  window.ready.then(loop);
}
