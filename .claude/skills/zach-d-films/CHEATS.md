# Cheat sheet (read this instead of perform.js, person.js, anim.js or an old shots.js)

## A shot with people (copy, then change beats, places, camera)
```js
const CAST = await loadPeople('doc', 'mech');                      // only who you use
const MO = await loadMotions();                                   // mocap clips (import { loadMotions, mocap } from './mocap.js')
const give = (p, seed, o = {}) => { p.A = actor(p, { seed, ...o }); p.root.updateMatrixWorld(true); p.f0 = p.root.worldToLocal(p.face.getWorldPosition(new THREE.Vector3())); p.play = (t, b, o) => p.A.play(t, b, o); p.M = mocap(p, MO); return p; };   // p.M.pose(clip, t) after p.play
const hp = s => { s.root.updateMatrixWorld(true); const f = s.face.getWorldPosition(new THREE.Vector3()); if (s.f0) f.lerp(s.root.localToWorld(s.f0.clone()), 0.5); return f.toArray(); };   // face, following half its movement
function s4({ makeStage }) {
  const scene = stage(makeStage, 6); depthSun(scene, { at: [0, 1.3, 0.3], size: 3.4 });      // + the place
  const H = give(makePerson(CAST.doc), 1), B = give(makePerson(CAST.mech), 9, { mirror: true });   // a different seed each
  H.root.position.set(-0.25, 0, 0.2); H.root.rotation.y = 0.35; scene.add(H.root, B.root); const c = cam(38);
  return { scene, camera: c, update(t, T) {
    H.play(t, [{ at: 0, do: 'explain', face: 'laugh', look: B.face }, { at: 0.5, do: 'startle', face: 'wince', look: 'down', e: 1.4 }], { mood: 'tense', T, words: WORDS });
    H.M.pose(t < 0.5 ? 'Idle_Talking_Loop' : 'Hit_Chest', t < 0.5 ? t : t - 0.5);   // the body from mocap; faces and lips stay from play
    const f = hp(H); move(c, moves.dolly(t, { from: [f[0] + 0.5, f[1], f[2] + 2], to: [f[0] + 0.3, f[1], f[2] + 1.5], look: [f[0], f[1] - 0.15, f[2]], T: 1.6 }));
    return {};
  } };
}
```
Beat: `at do face look e opt hands armL armR snap legs keepSide speak`. Faces mix: `'shout*.5+glee*.6'`. `look`: V, object, fn(t), 'away', 'down'.
Custom action: `do: (u, k) => ({ pel, footL, footR, pelvis, spine, chest, neck, head, lSh, lEl, lWr, rSh..: [x, y, z], armL: { to, pole, palm }, hands })`, or `({ ...ACTS.awe(u, k), head: [...] })`.
Signs: spine/head x+ = forward/down, y+ = turn to their left, arm x- = raise forward, lSh z+ / rSh z- = out, elbow x- = bend. A hand target must be within 0.55 m of its shoulder.
`to`: V (world) | object | `{ obj, off }` | a body name | `{ on: 'belly', off: [x, y, z] }`. Names: mouth chin cheekL cheekR brow templeL templeR crown nape heart belly hipL hipR kneeL kneeR (belly on a bent body: off.y +0.15).

**Talking:** a beat with `speak: true` (and `T, words: WORDS` in play) says the narrator's words: real mouth shapes, shut lips on m b p, a nod and raised brows on stressed syllables. Use it for a hero who talks to the camera (hook question, "the craziest part?", first-person lines), 2 to 4 shots a Short, face at least a quarter of the frame; never on people who only listen.

**Motion capture with props:** just `p.M.pose(clip, t)`, never `{ upper: false }`: the holding or reaching arm keeps its pose by itself, the rest moves.
**Showing a page:** `armR: { tip, palm: [x, 0, z] }` with the palm toward the viewer (root frame); if it still shows edge-on or upside down, turn the page: `D.children.forEach(m => m.rotation.set(0, PI / 2, PI))`. A page never hangs below the hand. Case: `take(H, 'r', 'briefcase')`.
**Holding things (always this way, never place a tool near the fingers by hand):** `import { take, TOOLS } from './grips.js'`; once in the build `const pen = take(H, 'r', 'pen')`; the fingers close on it by themselves. Things: pen scalpel brush spoon syringe scissors knife hammer torch stick phone handset mug cup bottle ball coin paper book briefcase. Your own prop: `obj.userData.grip = { at, axis, r, tip, out }` then `H.grab('r', obj, 'pen' | 'bar' | 'mug' | 'cup' | 'ball' | 'card' | 'tray')`.
In a beat `armR: { tip: V(...) }` puts the WORKING END there (pen on the page, scalpel on the place, mug on `{ on: 'mouth', off: [0, -0.005, 0.012] }`), `dir: [x, y, z]` its direction; `armR: { to }` moves the palm. `H.held.r.on = t > 1` picks it up (free hand before). Two hands on a box: `armL/armR: { to: { obj, off } }`.

## Names
- **ACTS** joy: cheer pump jump clap pointUp nudge laughBend · wonder/shock: awe handToHeart handsOnHead gasp startle disbelief · fear: shield swat stagger cower run runCover · worry/sad: wring rubNeck faceRub deflate bow comfort(opt.to) · think/pride: think eureka hipsProud showman beckon · work: work(opt.l, opt.r) wipeBrow pull(opt.k) binos lowerAndShake mic · seated: drive(opt.wheel) honk sitSlump sitHeadInHands · talk: explain pointAt(opt.to) coverMouth relaxed stand
- **Faces** neutral happy grin laugh smirk smug sad shock surprised scared angry annoyed worried confused awe glee gasp dread panic grief effort determined shout wince dreamy eureka disbelief regret tense relief mischief proud sleepy
- **Moods** calm joy tense fear sad tired angry awe · **Hands** relaxed open flat fist point pinch grip peace thumbsUp claw
- **People** organizer anna maya ken joe walt kid guard guard2 doc (open white doctor's coat, blue shirt) docop (surgical gown, same man) parka (orange polar parka, fur collar) meteo (red sweater) mech (green bibs)
- **Looks** (each with its own film light) rooms: warmRoom coldRoom tense nightRoom candle office hospital · outdoors: sunny overcast snowDay storm2 sunset moon · older: field wall store fire gold night studio; studio colours teal orange pink yellow purple mint white

**Light is automatic:** every shot with people gets a soft key, fill and rim that follow the faces and are set to the mood's brightness, plus soft shadows. Don't add PointLights for faces. Per SHOTS entry `film: { target: 0.4, ratio: 0.15, rimK: 1.6, side: -1 }` or `film: false`. In a place: `lampLight(scene, { at, color, power, on: t => flicker })`, `windowLight(scene, { from, to })`, `haze(scene, { color, near, far, dust })` from './light.js'. Aim `depthSun` as before.

## Cameras `move(c, moves.X(t, {...}), { shakeAmp, t, roll })` (fov 34-40; frame width = 0.387 x distance at fov 38)
dolly {from, to, look, lookTo, T} · orbit {target, r, h, a0, a1, T} · crash {from, to, look, at} · dollyZoom {target, d0, d1, width, T} · chase {subject, offset} · crane {target, from, to, T} · drift {pos, look, push} · talk {head: s.face, body: s.root, side, dist} · ots {speaker, listener, side} · topDown {target, h} · descent {target, T, focus} · macro {target, dir, dist} · reframe {target, angles: [{dir, dist, target}], every: 0.9} (hook) · `frameOn([a.root, b.root], {dir, pad})`
Timing: `range(t, a, b)` 0..1, `easeOut`, `easeInOut`, `kf(t, [[0, 1], [1, 2]])`. Two people: x ±0.3, camera 2.4-2.9 m. Three: x 0 and ±0.47, camera 3-3.5 m.

## Props from other reels (copy the file into src/, `grep -n "^export function" file`)
`selfsurgery/station.js` hut, snow outside, blizzard, ski plane, Antarctica map, operating corner, live mirror, x-ray belly, wall clock, calendar, roster, radio, clapper, bunk, bigText, slabText, sweat, stethoscope · `balloons-real/cleveland.js` square, stage, balloons, lake, boats, highway, car, runway, rain, TV · `whale/beach.js` beach, sea, whale, blast, crate · `lupanar/pompeii.js` Roman street, tiny room, volcano, ash

## Sounds (`audio/cues.json` sfx: `[at, name, args, gain, n, every]`)
Recorded: whoosh swish thud noise_hit heartbeat tick pop boing riser scribble cheer sparkle_sfx knock impact page_turn clock_ticking bell camera cash coin click crumple typing laugh gasp glitch magic success fail drumroll applause. Made in code: wind(dur) fire(dur) metal(f, dur) rumble chime waves. Gain 0.15-0.4 for most, 0.6-0.8 for the big hits, at most 2 at once under the voice.

## What `reel.py check` reports (fix in text, before any picture)
head cut, face under caption, hidden, **face hidden behind X**, **faces:** (a whole shot where nobody shows a face), **face too dark / too bright**, **light:** (blown-out frame), **text:** (3D words cut or under the caption, caption too wide), **hand N cm short of its target** (move the target or the person), hook rules.
Intended ones: `qaIgnore: ['person2', 'faces', 'light', 'text']` on the shot. A reclined person is measured by the face. Hide a prop with `visible = false`. Mark words made of meshes with `userData.text = true`.

## Archive shots (long form)
`ARC = await loadArchive([...])`, `archive({makeStage, W, H}, ARC[name], {dur, move, focus, look, print, credit})`; files via `python archive.py search|get|video` (public domain; ask before downloading). API.md "Archive shots".
`diagram({makeStage, W, H}, {title, nodes:[{id,label,sub,img,at,t}], links:[{from,to,t,label,flow,curve}], focus:[[t,id,zoom]]})`: glowing org chart / money trail (API.md "Glowing diagrams").
Landscape people shots: Blender (`blender/shots.py` + `zd.py`, `reel.py blender [--stills]`), `{start, end, blender: 'id', build: blenderSlot}` in shots.js (API.md "Blender shots").
Landscape sound: every shot `sound: 'sea'` (beds: sea harbor stormy_sea ship_creak rain jungle_rain jungle jungle_night river wind_bed crowd_murmur room_tone clock_old campfire city_day ...); docsound.py adds paper/pen/clicks/booms/whooshes; hand cues: thunder cough door_creak footsteps church_bell typewriter shutter cinematic_hit swell.
Landscape flow: `reel.py plan` (plan.md draft) -> fill archive/diagram shots, one-line Blender shots `shot(id, a, b, set='study'|'hall', who=, pose='seated'|'standing', cam='face'|'table'|'over'|'wide', sound=, papers=[(file, w, dx, dy, rz)])` -> `reel.py sheet` (one picture) -> `reel.py blender` -> `reel.py sound` -> `reel.py render`.
