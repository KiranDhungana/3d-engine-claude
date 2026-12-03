import * as THREE from 'three';
import { V, cam } from './anim.js';
import { stage, lit } from './lib.js';
import { loadPeople, makePerson } from './person.js';
import { actor, ACTS } from './perform.js';
const CAST = await loadPeople('organizer', 'anna', 'ken', 'joe');
export const CAPTIONS = []; export const FADES = [];
const F = { cheer: 'glee', pump: 'shout', jump: 'glee', clap: 'grin', pointUp: 'eureka', nudge: 'glee', laughBend: 'laugh', awe: 'awe', handToHeart: 'awe', handsOnHead: 'disbelief', gasp: 'gasp', startle: 'panic', disbelief: 'disbelief', shield: 'wince', swat: 'effort', stagger: 'panic', cower: 'panic', run: 'panic', runCover: 'dread', wring: 'worried', rubNeck: 'regret', faceRub: 'grief', deflate: 'sad', bow: 'grief', think: 'dreamy', eureka: 'eureka', hipsProud: 'proud', showman: 'glee', beckon: 'mischief', wipeBrow: 'relief', binos: 'neutral', lowerAndShake: 'dread', mic: 'angry', drive: 'tense', honk: 'shout', sitSlump: 'sad', sitHeadInHands: 'grief', explain: 'happy', pointAt: 'disbelief', coverMouth: 'gasp', relaxed: 'smug', work: 'determined', pull: 'effort' };
const N = Object.keys(F); export const GROUPS = [0, 1, 2, 3].map(g => N.slice(g * 12, g * 12 + 12));
const mk = names => ({ makeStage }) => {
  const scene = stage(makeStage, 40), P = names.map((n, i) => { const p = makePerson(CAST[['organizer', 'anna', 'ken', 'joe'][i % 4]]); const x = (i % 3 - 1) * 1.45, y = (3 - Math.floor(i / 3)) * 2.15; p.root.position.set(x, y, 0); p.root.rotation.y = 0.35; scene.add(p.root); return { p, n, A: actor(p, { seed: i }) }; });
  const c = cam(22); c.position.set(0, 4.5, 24); c.lookAt(0, 4.35, 0); scene.traverse(o => { if (o.isMesh && o.geometry.type === 'PlaneGeometry') o.visible = false; });
  return { scene, camera: c, update(t) { P.forEach(({ p, n, A }) => A.play(t, [{ at: 0, do: 'stand', face: 'neutral' }, { at: 0.25, do: n, face: F[n], e: 1, opt: { k: t => 0.5 + 0.5 * Math.sin(t * 5), to: p.root.localToWorld(V(0.3, 1.3, 0.8)), l: p.root.localToWorld(V(0.15, 1.1, 0.42)), r: p.root.localToWorld(V(-0.15, 1.2, 0.42)) } }], { mood: /shield|panic|cower|run/.test(n) ? 'fear' : 'joy' })); return {}; } };
};
export const DURATION = 12;
export const SHOTS = GROUPS.map((g, i) => ({ start: i * 3, end: i * 3 + 3, build: lit(mk(g), 'field') }));
