import React from 'react';
import { clamp, easeOut, easeInOut, kf, rnd, settle, camT, backOut } from './anim';
import { Hero, Pose, basePose, poseAt, faceAt, walkPose, joints, toWorld, LOOKS, LEG_LEN, HEAD, Expr } from './rig';
import { Mug, Cookie, CookieStack, Plate, Paper, PaperStack, AlarmClock, WallCalendar, OpenBook, BookTower, LaptopBack, Phone, PaperBall, PizzaSlice, PizzaBox, Cat } from './props';
import { DuskSky, Haze, Skyline, Foreground } from './kit';
import { Glow } from './light';
import { Tag, Gauge, Dial, FloatLabel, Toast, TitleCard, FocusRings, DizzyStars, Sparkle, HudChip, TapeLines, UI } from './ui';
import { FONT } from './fonts';
import { Study, STUDY, Desk } from './sets/study';
import { Stairwell, Banister, SW } from './sets/stairwell';
import { Classroom, CLS, SchoolDesk } from './sets/classroom';
import { Rooftop } from './sets/rooftop';
import { Kitchen, KitchenIsland, KITCHEN, islandTop } from './sets/kitchen';
import { Schematic, SCH, SchLabel, CountUp, Arrow, PlantIcon } from './sets/schematic';
import { Bedroom, BEDROOM } from './sets/bedroom';
import { stand } from './furnish';
import { PlaceSet, PlaceNear, PL, PLACE_W, NEAR_W, nearTop, toU, Recipe } from './sets/place';
import PLACES from './sets/places.json';
import { SceneSet, SceneNear, SCENE_FEET, SCENE_S, SceneRecipe, SItem } from './sets/scene';
import { ForeLayer } from './sets/fore';
import SCENES from './sets/scenes.json';
import { defineEpisode, Timeline, LookDef, ShotProps } from './episode';
import { useFrame, Frame, PORTRAIT } from './frame';
import { Trans } from './transition';
import { FxSpec, FxView } from './fx';

// The shot ledger: a whole episode as data. Each shot is one JSON entry (set, camera, cast with actions, props, UI);
// scripts/ledger.py resolves every word cue to a frame of the shot's own clock, and LedgerShot draws it. No TSX per
// episode: long videos (minutes, hundreds of shots) are written as one line per shot. See references/ledger.md.

type Pt = { x: number; y: number };
export type Cue = number; // frames on the shot's own clock (ledger.py resolves words to these)
export type CastSpec = {
  who: string; pos?: string | number; act?: string; at?: Cue; until?: Cue; face?: string; faces?: [Cue, string][];
  facing?: 'left' | 'right' | 'front'; to?: string | number; s?: number; look?: number; glint?: number;
  from?: string | number; _fromX?: number; // walk/run: where the walk starts (a pos), for a long walk the camera can track
};
export type PropSpec = { kind: string; pos?: string | number | [number, number]; on?: number; at?: Cue; s?: number; text?: string; n?: number; rot?: number; pop?: boolean };
export type UISpec = { kind: string; at?: Cue; text?: string; pos?: string | [number, number]; [k: string]: unknown };
export type ShotSpec = {
  moveAt?: Cue; // crash: the frame the camera slams in on
  fx?: FxSpec[]; // impact effects (fx.tsx)
  dof?: boolean; // false: keep the background sharp in a medium or close shot
  rim?: string; // 'red': a red rim light, whatever the place (set by a red look)
  set: string; opts?: Record<string, unknown>; cam?: string | { x: number; y: number; z: number }; on?: number; move?: string;
  cast?: CastSpec[]; props?: PropSpec[]; ui?: UISpec[]; dim?: number;
};
export type Caption = [number, number, [string, number][]]; // frame on, frame off, [word as written, frame it is said]
export type Ledger = { shots: Record<string, ShotSpec>; looks?: Record<string, LookSpec>; chapters?: ChapterSpec[]; format?: 'landscape' | 'portrait'; captions?: Caption[]; transitions?: Record<string, Trans> };
export type LookSpec = { preset: string; chip?: string; icon?: 'rewind' | 'pause' | 'copy' | 'paste' | 'dot' | 'skip' };
export type ChapterSpec = { title: string; a: number; b: number; n: number; of: number };

// ---------------------------------------------------------------- sets: background, placement, near layer
const STAGE_FEET = 880;
const ROOF_FEET = 840;
const LANDING = SW.top;
const U0 = (pos: string | number | undefined, i: number, n: number) => {
  if (typeof pos === 'number') return pos;
  const named: Record<string, number> = { 'far-left': 0.12, left: 0.3, 'center-left': 0.4, center: 0.5, 'center-right': 0.6, right: 0.7, 'far-right': 0.88 };
  if (pos && pos in named) return named[pos];
  return n === 1 ? 0.5 : 0.25 + (0.5 * i) / (n - 1);
};
// in portrait the frame is a third as wide: the same positions squeezed toward the middle, so "left" and "right" stay in shot
const U = (pos: string | number | undefined, i: number, n: number, F?: Frame) => (F?.portrait ? 0.5 + (U0(pos, i, n) - 0.5) * 0.42 : U0(pos, i, n));
type Place = { x: number; y: number; scale: number };
type SetDef = {
  Back: React.FC<{ t: number; id: string; o: Record<string, unknown> }>;
  place: (u: number, o: Record<string, unknown>) => Place;
  surface: (u: number, o: Record<string, unknown>, cast?: Place[]) => Pt; // where a prop "on the table" sits
  Near?: React.FC<{ o: Record<string, unknown>; at?: Place; all?: Place[] }>; // at: the first cast member (desks go in front of them)
  wide: { x: number; y: number; z: number };
  bounds?: Bounds; // how far the camera may look: outdoor sets are drawn wider and taller than the frame
};
type Bounds = { x0: number; x1: number; y0: number };
const FULL: Bounds = { x0: 0, x1: 1920, y0: 0 };
const OPEN: Bounds = { x0: -380, x1: 2300, y0: -380 };
const room = (r: typeof KITCHEN, w: number) => (u: number): Place => stand(r, 0.08 + 0.84 * u, w);

/** The plain stage: a dusk-lit studio wall and floor for any topic the rooms don't cover. */
export const Stage: React.FC<{ t: number; id: string; hue?: string; night?: boolean }> = ({ t, id, hue = '#3A2A5A', night = false }) => (
  <g>
    <defs>
      <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={night ? '#0E1230' : '#2A1E44'} />
        <stop offset="0.75" stopColor={night ? '#1C2246' : hue} />
        <stop offset="1" stopColor={night ? '#262A50' : '#6A4A6A'} />
      </linearGradient>
      <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={night ? '#14162E' : '#3A2836'} />
        <stop offset="1" stopColor="#0E0A16" />
      </linearGradient>
    </defs>
    <rect x={-400} y={-400} width={2720} height={1340} fill={`url(#${id}w)`} />
    <rect x={-400} y={STAGE_FEET - 40} width={2720} height={900} fill={`url(#${id}f)`} />
    <rect x={-400} y={STAGE_FEET - 42} width={2720} height={4} fill="#FFD9A8" opacity={0.18} />
    {Array.from({ length: 9 }).map((_, i) => (
      <line key={i} x1={960 + (i - 4) * 140} y1={STAGE_FEET - 40} x2={960 + (i - 4) * 520} y2={1500} stroke="#000" strokeWidth={3} opacity={0.12} />
    ))}
    <Glow x={960} y={STAGE_FEET - 260} r={760} o={night ? 0.25 : 0.42} />
    <ellipse cx={960} cy={STAGE_FEET + 10} rx={620} ry={70} fill="#FFE2B8" opacity={0.08} />
    {Array.from({ length: 26 }).map((_, i) => (
      <circle key={i} cx={(rnd(7, i) * 2200 - 140 + t * (0.2 + rnd(8, i) * 0.4)) % 2100} cy={120 + rnd(9, i) * 640} r={1.5 + rnd(10, i) * 2.5} fill="#FFE7C2" opacity={0.18 + 0.2 * rnd(11, i)} />
    ))}
  </g>
);

// the place generator (sets/place.tsx): opts {kind, seed, night, sign, near, crowd, veil}; unknown kinds use 'generic'
const RECIPES = PLACES as unknown as Record<string, Recipe>;
const recipe = (o: Record<string, unknown>) => RECIPES[String(o.kind ?? 'generic')] ?? RECIPES.generic;
const nearKind = (o: Record<string, unknown>) => (o.near === undefined ? recipe(o).near : String(o.near || 'none'));
// the outdoor generator (sets/scene.tsx): opts {kind, seed, time, night, sign, crowd}; unknown kinds use 'outdoor' with the name on a sign
const SCENE_RC = SCENES as unknown as Record<string, SceneRecipe>;
// opts.add: the thing a line is about, dropped into the scene (a sportscar, a jet ...): same fields as a recipe item
const scene = (o: Record<string, unknown>) => {
  const rc = SCENE_RC[String(o.kind ?? 'outdoor')] ?? SCENE_RC.outdoor;
  return Array.isArray(o.add) && o.add.length ? { ...rc, items: [...rc.items, ...(o.add as SItem[]).map((a) => ({ keep: true, ...a }))] } : rc;
};
const sceneTime = (o: Record<string, unknown>) => (o.night ? 'night' : (o.time as 'day' | 'dusk' | 'night' | undefined));
const SETS: Record<string, SetDef> = {
  scene: {
    Back: ({ t, id, o }) => (
      <SceneSet rc={scene(o)} t={t} id={id} seed={(o.seed as number) ?? 1} time={sceneTime(o)} crowd={(o.crowd as number) ?? 1}
        sign={(o.sign as string) || (SCENE_RC[String(o.kind)] ? undefined : String(o.kind ?? '').toUpperCase() || undefined)}
        view={o._view as { x0: number; y0: number; x1: number; y1: number } | undefined} weather={o.weather as string | undefined} cam={o._cam as { dx: number; dy: number } | undefined} />
    ),
    place: (u) => ({ x: 300 + 1320 * u, y: SCENE_FEET - LEG_LEN * SCENE_S, scale: SCENE_S }),
    surface: (u) => ({ x: 300 + 1320 * u, y: SCENE_FEET }),
    bounds: OPEN,
    Near: ({ o, all }) => <SceneNear rc={scene(o)} t={0} seed={(o.seed as number) ?? 1} time={sceneTime(o)} crowd={(o.crowd as number) ?? 1} xs={(all ?? []).map((p) => p.x)} cam={o._cam as { dx: number; dy: number } | undefined} />,
    wide: { x: 960, y: 560, z: 1.0 },
  },
  place: {
    Back: ({ t, id, o }) => (
      <PlaceSet rc={recipe(o)} t={t} id={id} seed={(o.seed as number) ?? 1} night={!!o.night} sign={(o.sign as string) || (RECIPES[String(o.kind)] ? undefined : String(o.kind ?? '').toUpperCase() || undefined)}
        crowd={(o.crowd as number) ?? 1} veil={o.veil as number | undefined} view={o._view as { x0: number; y0: number; x1: number; y1: number } | undefined} />
    ),
    place: (u) => stand(PL, 0.16 + 0.68 * u, PLACE_W),
    // props on the counter/desk/table beside the first cast member (left of them for pos < 0.5), never in front of a body
    surface: (u, o, cast) => {
      const cu = cast?.length ? toU(cast[0].x, NEAR_W[1]) : 0.5;
      const pu = Math.min(0.94, Math.max(0.06, cu + (u < 0.5 ? -1 : 1) * (0.11 + 0.1 * Math.abs(u - 0.5))));
      return nearKind(o) !== 'none' ? nearTop(pu) : PL.P(pu, 1, 0.55);
    },
    Near: ({ o, all }) => {
      const xs = (all ?? []).map((p) => p.x);
      return <PlaceNear kind={nearKind(o)} x={xs.length ? Math.min(...xs) : 960} x1={xs.length ? Math.max(...xs) : 960} items={(o.items as string[]) ?? recipe(o).nearItems ?? []} />;
    },
    wide: { x: 960, y: 560, z: 1.08 },
  },
  stage: {
    Back: ({ t, id, o }) => <Stage t={t} id={id} night={!!o.night} hue={(o.hue as string) || undefined} />,
    place: (u) => ({ x: 300 + 1320 * u, y: STAGE_FEET - LEG_LEN * 1, scale: 1 }),
    surface: (u) => ({ x: 300 + 1320 * u, y: STAGE_FEET }),
    bounds: OPEN,
    wide: { x: 960, y: 560, z: 1.0 },
  },
  kitchen: {
    Back: ({ t, id, o }) => <Kitchen t={t} id={id} veil={(o.veil as number) ?? 0.4} red={(o.red as number) ?? 0} />,
    place: (u) => stand(KITCHEN, 0.18 + 0.64 * u, 0.4),
    surface: (u) => islandTop(0.3 + 0.4 * u, 0.5),
    Near: () => <KitchenIsland />,
    wide: { x: 960, y: 590, z: 1.12 },
  },
  study: {
    Back: ({ t, id, o }) => <Study t={t} id={id} night={!!o.night} veil={(o.veil as number) ?? 0.4} />,
    place: room(STUDY, 0.55),
    surface: (u) => ({ x: 600 + 720 * u, y: 700 }),
    Near: ({ o, at }) => (o.desk ? <Desk x0={(at?.x ?? 960) - 400} x1={(at?.x ?? 960) + 400} y={700} lamp={!!o.lamp} /> : null),
    wide: { x: 960, y: 560, z: 1.1 },
  },
  classroom: {
    Back: ({ t, id, o }) => <Classroom t={t} id={id} laugh={(o.laugh as number) ?? 0} />,
    place: room(CLS, 0.6),
    surface: (u) => ({ x: 1260, y: 740 }),
    Near: ({ o, at }) => (o.desk ? <SchoolDesk x={(o.deskX as number) ?? at?.x ?? 1260} /> : null),
    wide: { x: 920, y: 520, z: 1.05 },
  },
  bedroom: {
    Back: ({ t, id, o }) => <Bedroom t={t} id={id} veil={(o.veil as number) ?? 0.4} lamp={(o.lamp as number) ?? 1} clock={(o.clock as string) ?? '3:14'} />,
    place: room(BEDROOM, 0.62),
    surface: (u) => BEDROOM.P(0.2 + 0.6 * u, 1, 0.6),
    wide: { x: 950, y: 560, z: 1.1 },
  },
  stairwell: {
    Back: ({ t, id }) => <Stairwell t={t} id={id} />,
    place: (u) => ({ x: 180 + 360 * u, y: LANDING - LEG_LEN * 0.9, scale: 0.9 }),
    surface: (u) => ({ x: 180 + 360 * u, y: LANDING }),
    Near: () => <Banister />,
    wide: { x: 820, y: 520, z: 1.0 },
  },
  rooftop: {
    Back: ({ t, id, o }) => (
      <Rooftop t={t} sunX={(o.sunX as number) ?? 1240} sunY={(o.sunY as number) ?? 600} red={(o.red as number) ?? 0} lightsOut={(o.lightsOut as number) ?? 0} blackout={(o.blackout as number) ?? 0} />
    ),
    place: (u) => ({ x: 360 + 1200 * u, y: ROOF_FEET - LEG_LEN * 0.8, scale: 0.8 }),
    surface: (u) => ({ x: 360 + 1200 * u, y: ROOF_FEET }),
    bounds: OPEN,
    wide: { x: 960, y: 560, z: 1.0 },
  },
  schematic: {
    Back: ({ t, id }) => <Schematic t={t} id={id} />,
    place: (u) => ({ x: 300 + 1320 * u, y: 930 - LEG_LEN * 0.7, scale: 0.7 }),
    surface: (u) => ({ x: 300 + 1320 * u, y: 930 }),
    wide: { x: 960, y: 540, z: 1.0 },
  },
  city: {
    Back: ({ t, id, o }) => (
      <g>
        <DuskSky id={`${id}s`} horizonY={760} red={(o.red as number) ?? 0} />
        <Skyline y={760} seed={3} color="#3A2A55" h={260} />
        <Skyline y={800} seed={7} color="#2A1D40" h={200} />
        <Haze y={720} o={0.3} />
        <rect x={-400} y={830} width={2720} height={600} fill="#1A1424" />
        <rect x={-400} y={828} width={2720} height={4} fill="#FFB46A" opacity={0.25} />
      </g>
    ),
    place: (u) => ({ x: 300 + 1320 * u, y: 860 - LEG_LEN * 0.9, scale: 0.9 }),
    surface: (u) => ({ x: 300 + 1320 * u, y: 860 }),
    bounds: OPEN,
    wide: { x: 960, y: 560, z: 1.0 },
  },
};
export const LEDGER_SETS = Object.keys(SETS);

// ---------------------------------------------------------------- cast: costumes and the action library
const lookOf = (who: string) => (LOOKS as Record<string, (typeof LOOKS)['pip']>)[who === 'pip' ? 'pipHood' : who] ?? LOOKS.pipHood;
type Arm = 'armL' | 'armR';
const ACT_FACE: Record<string, Expr> = {
  point: 'smug', wave: 'happy', cheer: 'happy', shrug: 'oops', think: 'neutral', facepalm: 'tired', shock: 'shock', sad: 'worried',
  talk: 'happy', hold: 'neutral', phone: 'neutral', sleep: 'tired', walk: 'neutral', run: 'worried', jump: 'happy', idle: 'neutral', look: 'neutral', cool: 'cool', dizzy: 'dizzy', float: 'worried',
};
export const LEDGER_ACTS = Object.keys(ACT_FACE);

/** The pose an action asks for at shot time t (the body's target, before overlap). */
const rawCastPose = (c: CastSpec, base: Place, t: number, others: Place[]): Pose => {
  const dir = c.facing === 'left' ? -1 : c.facing === 'right' ? 1 : c.facing === 'front' ? 0 : others.length ? Math.sign(others.reduce((a, o) => a + o.x, 0) / others.length - base.x) || 1 : 0;
  const s = base.scale * (c.s ?? 1);
  const p0: Pose = { ...basePose, x: base.x, y: base.y + LEG_LEN * (base.scale - s), scale: s, yaw: dir * 0.45, look: c.look ?? dir * 0.6, facing: dir < 0 ? -1 : 1 };
  const a = c.at ?? 0;
  const arm: Arm = dir < 0 ? 'armL' : 'armR';
  const other: Arm = arm === 'armL' ? 'armR' : 'armL';
  const breathe = Math.sin((t + base.x) / 14) * 1.2;
  const act = c.act ?? 'idle';
  let pose: Pose;
  const K = (keys: { f: number; p: Partial<Pose>; ease?: (x: number) => number }[]) => poseAt(t, [{ f: 0, p: { ...p0, headTilt: breathe } }, { f: a, p: {} }, ...keys.map((k) => ({ ...k, f: a + k.f }))]);
  switch (act) {
    case 'point':
      pose = K([{ f: 4, p: { [arm]: { a: 92, b: -6 } }, ease: easeOut }, { f: 7, p: { [arm]: { a: 84, b: 0 } } }]);
      pose = { ...pose, [arm === 'armR' ? 'handR' : 'handL']: t >= a + 2 ? 'point' : 'open' };
      break;
    case 'wave':
      pose = K([{ f: 5, p: { [arm]: { a: 150, b: 20 } }, ease: easeOut }]);
      if (t > a + 5) pose = { ...pose, [arm]: { a: 150 + Math.sin((t - a) / 3) * 14, b: 20 } };
      break;
    case 'cheer':
      pose = K([{ f: 3, p: { squash: 0.06 } }, { f: 8, p: { armL: { a: 150, b: 10 }, armR: { a: 150, b: 10 }, squash: -0.05 }, ease: easeOut }, { f: 12, p: { armL: { a: 142, b: 16 }, armR: { a: 142, b: 16 }, squash: 0 } }]);
      break;
    case 'shrug':
      pose = K([{ f: 5, p: { armL: { a: 38, b: 105 }, armR: { a: 38, b: 105 }, headTilt: 9, look: 0 }, ease: easeOut }, { f: 9, p: { armL: { a: 34, b: 98 }, armR: { a: 34, b: 98 } } }]);
      break;
    case 'think':
      pose = K([{ f: 6, p: { [arm]: { a: 28, b: 148 }, headTilt: -7, look: dir * 0.2 }, ease: easeOut }]);
      break;
    case 'facepalm':
      pose = K([{ f: 5, p: { [arm]: { a: 18, b: 162 }, headTilt: 14 }, ease: easeOut }, { f: 8, p: { headTilt: 12 } }]);
      break;
    case 'shock':
      pose = K([{ f: 2, p: { squash: 0.07 } }, { f: 5, p: { armL: { a: 62, b: 30 }, armR: { a: 62, b: 30 }, squash: -0.07, headTilt: -4 }, ease: easeOut }, { f: 9, p: { squash: 0, armL: { a: 56, b: 26 }, armR: { a: 56, b: 26 } } }]);
      break;
    case 'sad':
      pose = K([{ f: 10, p: { headTilt: 14 * (dir || 1), tilt: 6 * (dir || 1), armL: { a: 6, b: 0 }, armR: { a: 6, b: 0 }, look: dir * 0.2 } }]);
      break;
    case 'talk': {
      pose = K([]);
      if (t >= a) {
        const g = Math.floor((t - a) / 9) % 3;
        const w = Math.sin((t - a) / 4.5);
        pose = { ...pose, [arm]: { a: g === 1 ? 60 + 8 * w : 34 + 6 * w, b: g === 1 ? 50 : 80 }, [other]: { a: g === 2 ? 52 + 6 * w : 14, b: g === 2 ? 60 : -8 } };
      }
      break;
    }
    case 'hold':
      pose = K([{ f: 5, p: { [arm]: { a: 58, b: -42 } }, ease: easeOut }]);
      break;
    case 'phone':
      pose = K([{ f: 5, p: { [arm]: { a: 22, b: 152 }, headTilt: 6 * (dir || 1) }, ease: easeOut }]);
      break;
    case 'sleep':
      pose = K([{ f: 8, p: { headTilt: 18, blink: 1, armL: { a: 6, b: 0 }, armR: { a: 6, b: 0 } } }]);
      break;
    case 'jump':
      pose = K([{ f: 3, p: { squash: 0.1 } }, { f: 6, p: { squash: -0.08, y: p0.y - 70 * s, armL: { a: 140, b: 10 }, armR: { a: 140, b: 10 } }, ease: easeOut }, { f: 11, p: { y: p0.y, squash: 0.06 } }, { f: 14, p: { squash: 0, armL: { a: 20, b: 6 }, armR: { a: 20, b: 6 } } }]);
      break;
    case 'cool':
      pose = K([{ f: 5, p: { [arm]: { a: 18, b: -8 }, headTilt: -5, glasses: 1 }, ease: easeOut }]);
      break;
    case 'dizzy':
      pose = K([{ f: 4, p: { headTilt: 10 * Math.sin(t / 5), tilt: 4 * Math.sin(t / 6) } }]);
      break;
    case 'float': // adrift (in space, under water): lifted off the ground, a slow turn and bob, arms out
      pose = K([{ f: 8, p: { y: p0.y - 90 * s + 18 * Math.sin(t / 18), spin: 9 * Math.sin(t / 40), headTilt: 6 * Math.sin(t / 27), armL: { a: 100, b: 30 }, armR: { a: 100, b: 30 } }, ease: easeOut }]);
      break;
    case 'walk':
    case 'run': {
      const fast = act === 'run' ? 1.7 : 1;
      const to = typeof c.to === 'number' ? c.to : base.x;
      const from = c._fromX ?? base.x - (dir || 1) * 360 * base.scale;
      const wd = c._fromX !== undefined ? Math.sign(to - from) || 1 : dir; // a walk from "from" faces where it goes
      const len = Math.max(1, (c.until ?? a + 40) - a);
      const p = clamp((t - a) / len);
      const x = from + (to - from) * p;
      const walking = p > 0 && p < 1;
      // walkPose wants the ground (the feet), not the hips
      pose = walking
        ? walkPose(x, (t - a) * 0.6 * fast, p0.y + LEG_LEN * s, s, { yaw: (wd || 1) * 0.8, tilt: act === 'run' ? (wd || 1) * 10 : 0 }, wd < 0 ? -1 : 1)
        : { ...p0, x, headTilt: breathe };
      break;
    }
    default:
      pose = K([]);
  }
  const faces: [number, Expr][] = c.faces ? (c.faces.map(([f, e]) => [f, e as Expr]) as [number, Expr][]) : [[0, (c.face as Expr) || (act === 'idle' ? 'neutral' : 'neutral')], [a + 3, (c.face as Expr) || ACT_FACE[act] || 'neutral']];
  const fx = faceAt(t, faces);
  const out: Pose = { ...pose, ...fx };
  if (act === 'sleep' && t >= a + 6) out.blink = 1;
  if (c.glint) out.glint = c.glint;
  return out;
};

/**
 * Overlap and follow-through. The body (position, lean, squash, upper arms) hits its keys on time; the head, the
 * forearms and the eyes are springs that chase their targets, so they trail the body by a few frames, overshoot a
 * little and settle. Pure function of t: the spring is integrated over the last SPRING_N frames every frame.
 */
const SPRING_N = 14;
const springs = (target: (tt: number) => Pose, t: number) => {
  const keys = ['headTilt', 'look', 'bL', 'bR', 'aL', 'aR'] as const;
  const K: Record<string, [number, number]> = { headTilt: [0.32, 0.42], look: [0.4, 0.5], bL: [0.3, 0.4], bR: [0.3, 0.4], aL: [0.55, 0.55], aR: [0.55, 0.55] };
  const get = (p: Pose): Record<string, number> => ({ headTilt: p.headTilt, look: p.look, bL: p.armL.b, bR: p.armR.b, aL: p.armL.a, aR: p.armR.a });
  const start = get(target(t - SPRING_N));
  const x: Record<string, number> = { ...start };
  const v: Record<string, number> = Object.fromEntries(keys.map((k) => [k, 0]));
  for (let i = t - SPRING_N + 1; i <= t; i++) {
    const g = get(target(i));
    for (const k of keys) {
      const [stiff, damp] = K[k];
      v[k] += stiff * (g[k] - x[k]) - damp * v[k];
      x[k] += v[k];
    }
  }
  return x;
};

/** A pose for one cast member at shot time t: the action's pose, with overlap and follow-through on top. */
export const castPose = (c: CastSpec, base: Place, t: number, others: Place[]): Pose => {
  const target = (tt: number) => rawCastPose(c, base, tt, others);
  const pose = target(t);
  if (c.act === 'walk' || c.act === 'run') return pose; // the walk cycle has its own swing
  const x = springs(target, t);
  // the head also drags against the body's lean: when the body tips one way, the head lags back a little
  const lean = pose.tilt - target(t - 3).tilt;
  return {
    ...pose,
    headTilt: x.headTilt - 0.5 * lean,
    look: Math.max(-1, Math.min(1, x.look)),
    armL: { a: x.aL, b: x.bL },
    armR: { a: x.aR, b: x.bR },
  };
};

// ---------------------------------------------------------------- props (the kit's, plus a few general ones)
const Coin: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx={4} cy={6} rx={34} ry={34} fill="#000" opacity={0.25} />
    <circle r={34} fill="#E8B442" stroke="#9A6A1E" strokeWidth={4} />
    <circle r={24} fill="none" stroke="#C99030" strokeWidth={4} />
    <text y={12} textAnchor="middle" fontFamily={FONT.title} fontWeight={800} fontSize={34} fill="#9A6A1E">$</text>
    <path d="M -22 -18 A 28 28 0 0 1 4 -30" stroke="#FFF1B8" strokeWidth={5} fill="none" strokeLinecap="round" opacity={0.8} />
  </g>
);
const Cash: React.FC<{ x: number; y: number; s: number; n: number }> = ({ x, y, s, n }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx={0} cy={4} rx={96} ry={14} fill="#000" opacity={0.3} />
    {Array.from({ length: n }).map((_, i) => (
      <g key={i} transform={`translate(${(i % 2) * 6 - 3} ${-i * 9})`}>
        <rect x={-86} y={-14} width={172} height={14} rx={3} fill={i === n - 1 ? '#7FB07A' : '#5E8E5A'} stroke="#2E4A2C" strokeWidth={2} />
        <rect x={-14} y={-14} width={28} height={14} fill="#D9C8A0" opacity={0.85} />
      </g>
    ))}
  </g>
);
const Crate: React.FC<{ x: number; y: number; s: number; text?: string }> = ({ x, y, s, text }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx={0} cy={4} rx={110} ry={16} fill="#000" opacity={0.3} />
    <path d="M -96 0 L 96 0 L 96 -150 L -96 -150 Z" fill="#B98A5A" stroke="#6A4A2A" strokeWidth={4} />
    <path d="M 96 -150 L 120 -170 L 120 -20 L 96 0 Z" fill="#8A6440" stroke="#6A4A2A" strokeWidth={4} />
    <path d="M -96 -150 L -72 -170 L 120 -170 L 96 -150 Z" fill="#D2A878" stroke="#6A4A2A" strokeWidth={4} />
    <rect x={-96} y={-90} width={192} height={18} fill="#C9A06A" opacity={0.7} />
    {text ? <text y={-50} textAnchor="middle" fontFamily={FONT.hand} fontWeight={700} fontSize={36} fill="#3A2614">{text}</text> : null}
  </g>
);
const Sign: React.FC<{ x: number; y: number; s: number; text: string }> = ({ x, y, s, text }) => {
  const w = Math.max(220, text.length * 30 + 60);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-8} y={-160} width={16} height={160} fill="#6A4A2A" />
      <rect x={-w / 2} y={-300} width={w} height={150} rx={10} fill="#F2E6CC" stroke="#6A4A2A" strokeWidth={6} />
      <text y={-205} textAnchor="middle" fontFamily={FONT.hand} fontWeight={700} fontSize={56} fill="#2A2030">{text}</text>
    </g>
  );
};
const Bulb: React.FC<{ x: number; y: number; s: number; t: number }> = ({ x, y, s, t }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <Glow x={0} y={-60} r={160} o={0.5 + 0.1 * Math.sin(t / 3)} />
    <path d="M 0 -130 C 50 -130 70 -90 60 -60 C 52 -36 30 -26 28 -6 L -28 -6 C -30 -26 -52 -36 -60 -60 C -70 -90 -50 -130 0 -130 Z" fill="#FFE27A" stroke="#C9962E" strokeWidth={5} />
    <rect x={-28} y={-6} width={56} height={30} rx={6} fill="#A0A4B0" stroke="#5A5E6A" strokeWidth={4} />
    <path d="M -14 -40 L -6 -70 L 0 -50 L 6 -70 L 14 -40" stroke="#C9962E" strokeWidth={4} fill="none" />
  </g>
);
const Heart: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M 0 -20 C -20 -60 -80 -50 -70 -5 C -62 30 -20 50 0 72 C 20 50 62 30 70 -5 C 80 -50 20 -60 0 -20 Z" fill="#E4505A" stroke="#8A2030" strokeWidth={5} />
    <path d="M -44 -30 C -54 -20 -54 -6 -48 4" stroke="#FFB0B4" strokeWidth={7} fill="none" strokeLinecap="round" />
  </g>
);
const Trophy: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx={0} cy={4} rx={70} ry={12} fill="#000" opacity={0.3} />
    <rect x={-56} y={-26} width={112} height={26} rx={4} fill="#5A3A22" />
    <rect x={-12} y={-70} width={24} height={46} fill="#D9A43A" />
    <path d="M -60 -190 L 60 -190 C 60 -110 30 -78 0 -74 C -30 -78 -60 -110 -60 -190 Z" fill="#E8B442" stroke="#9A6A1E" strokeWidth={5} />
    <path d="M -60 -170 C -100 -170 -96 -116 -50 -112 M 60 -170 C 100 -170 96 -116 50 -112" stroke="#E8B442" strokeWidth={10} fill="none" />
  </g>
);
const Mark: React.FC<{ x: number; y: number; s: number; text: string; color: string }> = ({ x, y, s, text, color }) => (
  <text x={x} y={y} textAnchor="middle" fontFamily={FONT.title} fontWeight={800} fontSize={160 * s} fill={color} stroke="#1A1424" strokeWidth={6 * s} paintOrder="stroke">{text}</text>
);
export const LEDGER_PROPS = ['mug', 'cookie', 'cookies', 'plate', 'paper', 'papers', 'clock', 'calendar', 'book', 'books', 'laptop', 'phone', 'paperball', 'pizza', 'pizzabox', 'cat', 'coin', 'cash', 'box', 'sign', 'bulb', 'heart', 'trophy', 'question', 'exclaim'];

const PropView: React.FC<{ p: PropSpec; at: Pt; t: number; f: number }> = ({ p, at, t, f }) => {
  const s = p.s ?? 1;
  const { x, y } = at;
  switch (p.kind) {
    case 'mug': return <Mug x={x} y={y} rot={p.rot ?? 0} f={f} />;
    case 'cookie': return <Cookie x={x} y={y} s={s} rot={p.rot ?? 0} />;
    case 'cookies': return <CookieStack x={x} y={y} n={p.n ?? 5} s={s} />;
    case 'plate': return <Plate x={x} y={y} s={s} />;
    case 'paper': return <Paper x={x} y={y} w={110 * s} rot={p.rot ?? -6} done={!!p.text} grade={p.text ?? ''} />; // a sheet in a hand or on a desk
    case 'papers': return <PaperStack x={x} y={y} n={p.n ?? 6} w={220 * s} />;
    case 'clock': return <AlarmClock x={x} y={y} s={s} text={p.text ?? '7:00'} />;
    case 'calendar': return <WallCalendar x={x} y={y} w={300 * s} crossed={p.n ?? 0} />;
    case 'book': return <OpenBook x={x} y={y} w={200 * s} rot={p.rot ?? 0} turn={clamp(t / 30)} />;
    case 'books': return <BookTower x={x} y={y} n={p.n ?? 5} s={s} />;
    case 'laptop': return <LaptopBack x={x} y={y} w={180 * s} />;
    case 'phone': return <Phone x={x} y={y} w={120 * s} rot={p.rot ?? 0} on={p.text ? 1 : 0} caller={p.text ?? 'MUM'} buzz={p.text ? 1 : 0} f={f} />;
    case 'paperball': return <PaperBall x={x} y={y} r={30 * s} rot={(p.rot ?? 0) + t * 10} />;
    case 'pizza': return <g transform={`translate(${x} ${y}) scale(1 0.5)`}><PizzaSlice x={-50 * s} y={0} len={110 * s} rot={p.rot ?? -8} /></g>;
    case 'pizzabox': return <PizzaBox x={x} y={y} w={200 * s} lid={false} />;
    case 'cat': return <Cat x={x} y={y} mood={(p.text as 'sleep' | 'alert' | 'peek') ?? 'alert'} f={f} />;
    case 'coin': return <Coin x={x} y={y} s={s} />;
    case 'cash': return <Cash x={x} y={y} s={s} n={p.n ?? 6} />;
    case 'box': return <Crate x={x} y={y} s={s} text={p.text} />;
    case 'sign': return <Sign x={x} y={y} s={s} text={p.text ?? '?'} />;
    case 'bulb': return <Bulb x={x} y={y} s={s} t={t} />;
    case 'heart': return <Heart x={x} y={y} s={s} />;
    case 'trophy': return <Trophy x={x} y={y} s={s} />;
    case 'question': return <Mark x={x} y={y} s={s} text="?" color="#FFD36A" />;
    case 'exclaim': return <Mark x={x} y={y} s={s} text="!" color="#FF6A5A" />;
    default: return null;
  }
};
/** Props that pop in at their cue grow from nothing with an overshoot. */
const PopIn: React.FC<{ t: number; at: Pt; children: React.ReactNode }> = ({ t, at, children }) => {
  if (t < 0) return null;
  const k = backOut(clamp(t / 7));
  return <g transform={`translate(${at.x} ${at.y}) scale(${k}) translate(${-at.x} ${-at.y})`}>{children}</g>;
};

// ---------------------------------------------------------------- UI blocks (screen space, over the shot)
const screenPos = (pos: UISpec['pos'], fallback: [number, number], portrait = false): [number, number] => {
  if (Array.isArray(pos)) return pos as [number, number];
  const named: Record<string, [number, number]> = portrait
    ? { top: [540, 360], bottom: [540, 1500], left: [300, 560], right: [780, 560], center: [540, 960], 'top-left': [290, 330], 'top-right': [790, 330] } // clear of a phone's top bar and bottom captions
    : { top: [960, 215], bottom: [960, 930], left: [420, 300], right: [1500, 300], center: [960, 540], 'top-left': [380, 170], 'top-right': [1540, 170] };
  return (pos && named[pos as string]) || fallback;
};
const Label: React.FC<{ x: number; y: number; t: number; text: string; size?: number; font?: string; color?: string }> = ({ x, y, t, text, size = 72, font = 'title', color = '#F6EFE3' }) => {
  if (t < 0) return null;
  const k = backOut(clamp(t / 6));
  const w = text.length * size * 0.58 + size * 0.9;
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <rect x={-w / 2} y={-size * 0.95} width={w} height={size * 1.35} rx={size * 0.3} fill="#140F20" opacity={0.72} />
      <text y={0} textAnchor="middle" fontFamily={font === 'hand' ? FONT.hand : font === 'mono' ? FONT.ui : FONT.title} fontWeight={800} fontSize={size} fill={color}>{text}</text>
    </g>
  );
};
/** A bar chart that grows in: items [label, value], the highest bar reaching h. */
export const Bars: React.FC<{ x: number; y: number; t: number; items: [string, number][]; w?: number; h?: number; unit?: string; hi?: number }> = ({ x, y, t, items, w = 900, h = 420, unit = '', hi }) => {
  const max = Math.max(...items.map((i) => i[1]), 1e-9);
  const bw = w / items.length;
  return (
    <g transform={`translate(${x - w / 2} ${y})`}>
      <line x1={-20} y1={0} x2={w + 20} y2={0} stroke={SCH.line} strokeWidth={5} opacity={0.8} />
      {items.map(([label, v], i) => {
        const p = easeOut(clamp((t - i * 4) / 14));
        const bh = (v / max) * h * p;
        const live = hi === undefined ? i === items.length - 1 : i === hi;
        return (
          <g key={i}>
            <rect x={i * bw + bw * 0.18} y={-bh} width={bw * 0.64} height={bh} rx={8} fill={live ? SCH.live : '#7E8DA6'} opacity={0.95} />
            <text x={i * bw + bw / 2} y={52} textAnchor="middle" fontFamily={FONT.ui} fontSize={34} fill={SCH.line}>{label}</text>
            {p > 0.6 ? <text x={i * bw + bw / 2} y={-bh - 20} textAnchor="middle" fontFamily={FONT.ui} fontSize={38} fill={live ? SCH.glow : SCH.line}>{`${v.toLocaleString('en-US')}${unit}`}</text> : null}
          </g>
        );
      })}
    </g>
  );
};
const Versus: React.FC<{ t: number; a: [string, string]; b: [string, string] }> = ({ t, a, b }) => (
  <g>
    <Label x={560} y={480} t={t} text={a[0]} size={110} />
    <SchLabel x={560} y={600} t={t - 4} text={a[1]} size={40} color={SCH.dim} />
    <SchLabel x={960} y={500} t={t - 8} text="VS" size={90} color={SCH.live} />
    <Label x={1360} y={480} t={t - 12} text={b[0]} size={110} color={SCH.glow} />
    <SchLabel x={1360} y={600} t={t - 16} text={b[1]} size={40} color={SCH.dim} />
  </g>
);
const List: React.FC<{ x: number; y: number; t: number; items: string[]; gap?: number }> = ({ x, y, t, items, gap = 18 }) => (
  <g>
    {items.map((it, i) => {
      const tt = t - i * gap;
      if (tt < 0) return null;
      const k = easeOut(clamp(tt / 8));
      return (
        <g key={i} transform={`translate(${x + (1 - k) * -60} ${y + i * 96})`} opacity={k}>
          <circle cx={0} cy={-18} r={16} fill={SCH.live} />
          <text x={40} y={0} fontFamily={FONT.title} fontWeight={700} fontSize={56} fill="#F6EFE3">{it}</text>
        </g>
      );
    })}
  </g>
);

// charts and diagrams are laid out for the wide frame: in portrait the middle of that layout is shown, centred, a little smaller
const WIDE_UI = ['bars', 'versus', 'list', 'arrow', 'icon', 'text', 'count'];
const UIView: React.FC<{ u: UISpec; t: number; f: number; heads: Pt[]; headR?: number[] }> = (p) => {
  const F = useFrame();
  if (F.portrait && WIDE_UI.includes(p.u.kind)) {
    return <g transform={`translate(${PORTRAIT.w / 2} ${PORTRAIT.h / 2}) scale(0.9) translate(-960 -540)`}><UIViewIn {...p} portrait={false} /></g>;
  }
  return <UIViewIn {...p} portrait={F.portrait} />;
};
const UIViewIn: React.FC<{ u: UISpec; t: number; f: number; heads: Pt[]; headR?: number[]; portrait: boolean }> = ({ u, t, f, heads, headR = [], portrait }) => {
  const tt = t - (u.at ?? 0);
  const head = heads[(u.on as number) ?? 0] ?? { x: 960, y: 400 };
  const hr = headR[(u.on as number) ?? 0] ?? 60; // the head's radius on screen: floats sit beside it at any shot size
  const [x, y] = screenPos(u.pos, portrait ? [540, 330] : [960, 170], portrait);
  const str = (k: string, d = '') => (u[k] as string) ?? d;
  const num = (k: string, d = 0) => (u[k] as number) ?? d;
  switch (u.kind) {
    case 'label': return <Label x={x} y={y} t={tt} text={u.text ?? ''} size={num('size', 72)} font={str('font', 'title')} color={str('color', '#F6EFE3')} />;
    case 'title': return <TitleCard t={tt} lines={[str('line1', ''), str('line2', u.text ?? '')]} accent={str('accent') || undefined} accentT={num('accentT', 30)} y={num('y', portrait ? 330 : 175)} size={num('size', portrait ? 84 : 96)} x={portrait ? 540 : 960} />;
    case 'tag': return tt >= 0 ? <Tag x={x} y={y} t={tt} text={u.text ?? ''} mark={(u.mark as 'x' | 'check') || undefined} /> : null;
    case 'gauge': return tt >= 0 ? <Gauge x={x - 210} y={y} p={num('p', 0.5) * easeOut(clamp(tt / 20))} label={u.text ?? ''} /> : null;
    case 'dial': return tt >= 0 ? <Dial x={x} y={y} p={num('p', 0.5) * easeOut(clamp(tt / 20))} readout={u.text ?? ''} /> : null;
    case 'count': return <CountUp x={x} y={y} t={tt} to={num('to', 100)} dur={num('dur', 30)} size={num('size', 110)} suffix={str('suffix')} />;
    case 'float': return tt >= 0 ? <FloatLabel x={head.x + Math.max(90, hr * 1.15 + 30)} y={head.y - Math.max(60, hr * 0.85)} t={tt} text={u.text ?? '+1'} /> : null;
    case 'toast': return tt >= 0 ? <Toast x={x} y={y} t={tt} text={u.text ?? ''} /> : null;
    case 'chip': return tt >= 0 ? <HudChip f={f} label={u.text ?? ''} icon={(u.icon as 'dot') ?? 'dot'} /> : null;
    case 'bars': return <Bars x={x} y={num('y', 760)} t={tt} items={(u.items as [string, number][]) ?? []} unit={str('unit')} hi={u.hi as number | undefined} />;
    case 'versus': return <Versus t={tt} a={(u.a as [string, string]) ?? ['', '']} b={(u.b as [string, string]) ?? ['', '']} />;
    case 'list': return <List x={num('x', 520)} y={num('y', 330)} t={tt} items={(u.items as string[]) ?? []} />;
    case 'icon': return <PlantIcon x={x} y={y} kind={(u.icon as 'tower') ?? 'factory'} on={clamp(tt / 6)} t={t} s={num('s', 1)} />;
    case 'arrow': { const p = (u.from as [number, number]) ?? [700, 540]; const q = (u.to as [number, number]) ?? [1200, 540]; return <Arrow x0={p[0]} y0={p[1]} x1={q[0]} y1={q[1]} t={tt} />; }
    case 'text': return <SchLabel x={x} y={y} t={tt} text={u.text ?? ''} size={num('size', 48)} color={str('color', SCH.line)} />;
    case 'rings': return tt >= 0 ? <FocusRings x={head.x} y={head.y} t={tt} /> : null;
    case 'stars': return tt >= 0 ? <DizzyStars x={head.x} y={head.y - 90} t={tt} /> : null;
    case 'sparkle': return <Sparkle x={head.x + 110} y={head.y - 80} t={tt} s={1.5} />;
    default: return null;
  }
};

// ---------------------------------------------------------------- the shot
const CAM_Z: Record<string, number> = { wide: 1, medium: 1.75, close: 3.3, xclose: 5.2 };
// screen pixels per world unit for a camera zoom z. Portrait shows a third of the width, so a close-up there would be
// all face: its zooms are eased (medium about 1.5x the wide, close about 2.5x) instead of the landscape 1.75x and 3.3x
const zoomOf = (z: number, F: Frame) => (F.portrait ? F.k * Math.pow(z, 0.75) : z);
const clampCam = (cx: number, cy: number, z: number, F: Frame, B: Bounds = FULL) => {
  const hw = F.w / 2 / zoomOf(z, F);
  const hh = F.h / 2 / zoomOf(z, F);
  const lim = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)));
  return { x: lim(cx, B.x0 + hw, B.x1 - hw), y: lim(cy, B.y0 + hh, 1080 - hh) };
};
// the light on the cast, from where the shot is: [rim filter name, how the cast is toned, the pool of light at their feet]
const lightOf = (spec: ShotSpec, o: Record<string, unknown>): { rim: string; tone?: string; pool?: 'warm' | 'cool' } => {
  if (spec.rim === 'red') return { rim: 'rimRed', pool: 'warm' };
  const open = OUTDOOR.includes(spec.set);
  let tm = o.night ? 'night' : (o.time as string) ?? (spec.set === 'scene' ? scene(o).time : undefined) ?? 'dusk';
  if (spec.set === 'scene' && scene(o).sky) tm = scene(o).sky === 'space' ? 'night' : 'teal';
  if (!open) return tm === 'night' ? { rim: 'rimSoft', tone: 'brightness(0.92)', pool: 'warm' } : { rim: 'rimSoft', pool: 'warm' };
  if (tm === 'day') return { rim: 'rimDay' };
  if (tm === 'night') return { rim: 'rimBlue', tone: 'brightness(0.82) saturate(0.85)', pool: 'cool' };
  if (tm === 'teal') return { rim: 'rimTeal', tone: 'brightness(0.92)', pool: 'cool' };
  return { rim: 'rimR', pool: 'warm' };
};
const MOVING = ['track', 'pan-l', 'pan-r', 'whip', 'zoom-out', 'tilt-down', 'tilt-up'];
const OUTDOOR = ['scene', 'city', 'rooftop', 'stage'];

export const LedgerShot: React.FC<ShotProps & { spec: ShotSpec; id: string }> = ({ t, len, f, spec, id }) => {
  const F = useFrame();
  const S = SETS[spec.set] ?? SETS.stage;
  const o = spec.opts ?? {};
  const cast = spec.cast ?? [];
  const places = cast.map((c, i) => S.place(U(c.pos, i, cast.length, F), o));
  // a walk "from" a place is resolved on the unsqueezed set, so in portrait it can start outside the frame and be tracked
  const castR = cast.map((c, i) => (c.from !== undefined ? { ...c, _fromX: S.place(U(c.from, i, cast.length), o).x } : c));
  const others = (i: number) => places.filter((_, j) => j !== i);
  const poses = castR.map((c, i) => castPose(c, places[i], t, others(i)));
  const heads = poses.map((p) => toWorld(p, { x: HEAD.x, y: HEAD.y }));

  // camera: a preset framed on the cast (or the "on" member), or explicit {x, y, z}; plus a gentle move
  let cam = { ...S.wide };
  if (spec.cam && typeof spec.cam === 'object') cam = { ...spec.cam };
  else if (spec.cam && spec.cam !== 'wide' && poses.length) {
    const z = CAM_Z[spec.cam] ?? 1.75;
    const focus = spec.on !== undefined ? [spec.on] : poses.map((_, i) => i);
    const fx = focus.reduce((a, i) => a + poses[i].x, 0) / focus.length;
    const fy = spec.cam === 'medium'
      ? focus.reduce((a, i) => a + poses[i].y - 125 * poses[i].scale, 0) / focus.length // headroom for the chapter header
      : focus.reduce((a, i) => a + heads[i].y + 18 * poses[i].scale, 0) / focus.length;
    cam = { x: fx, y: fy, z };
  } else if (spec.cam && spec.cam !== 'wide' && CAM_Z[spec.cam]) cam = { ...cam, z: CAM_Z[spec.cam] };
  // the move over the shot's clock: gentle (push, pull, pan) or big (zoom-in/out, tilt, track, crash, whip); camAt is a
  // pure function of the clock, so the view, the parallax and a backwards segment all agree
  const move = spec.move ?? 'push';
  const P = F.portrait;
  const B = S.bounds ?? FULL;
  const onI = Math.min(spec.on ?? 0, Math.max(0, cast.length - 1));
  const moveAt = spec.moveAt ?? Math.round(len * 0.45);
  const headAt = (i: number, tt: number) => { const q = castPose(castR[i], places[i], tt, others(i)); return toWorld(q, { x: HEAD.x, y: HEAD.y }); };
  const camAt = (tt: number, drift = true) => {
    const pp = clamp(tt / Math.max(1, len));
    const e = easeInOut(pp);
    let x = cam.x;
    let y = cam.y;
    let zm = 1;
    let blur = 0;
    switch (move) {
      case 'push': zm = 1 + (P ? 0.12 : 0.045) * e; break;
      case 'pull': zm = P ? 1.12 - 0.12 * e : 1.05 - 0.05 * e; break;
      case 'pan-l': case 'pan-r': x += ((move === 'pan-l' ? -1 : 1) * (P ? 2 * (e - 0.5) * 170 : 50 * e)) / cam.z; break;
      case 'zoom-in': zm = 1 + 0.55 * e; break;
      case 'zoom-out': zm = 1.6 - 0.6 * easeOut(pp); break;
      case 'tilt-down': y -= ((1 - easeInOut(clamp(pp / 0.6))) * 560) / cam.z; break;
      case 'tilt-up': y -= (easeInOut(clamp((pp - 0.25) / 0.75)) * 480) / cam.z; break;
      case 'track':
        if (castR[onI]) x = [-6, -3, 0].reduce((a, d) => a + castPose(castR[onI], places[onI], Math.max(0, tt + d), others(onI)).x, 0) / 3; // follows, a little behind
        zm = 1 + 0.05 * e;
        break;
      case 'crash': {
        const k = tt < moveAt ? 0 : backOut(clamp((tt - moveAt) / 6));
        if (castR[onI]) {
          const h = headAt(onI, Math.max(tt, moveAt));
          x = x + (h.x - x) * clamp(k);
          y = y + (h.y + (F.h * 0.08) / zoomOf(cam.z * 1.7, F) - y) * clamp(k);
        }
        zm = 1 + 0.03 * e + 0.7 * k;
        if (tt >= moveAt && tt < moveAt + 8) { x += (Math.sin(tt * 2.9) * 8 * (1 - (tt - moveAt) / 8)) / cam.z; y += (Math.cos(tt * 3.7) * 6 * (1 - (tt - moveAt) / 8)) / cam.z; }
        break;
      }
      case 'whip': {
        const k = 1 - easeOut(clamp(tt / 8));
        x += (k * 900) / cam.z;
        blur = k * 40;
        zm = 1 + 0.05 * e;
        break;
      }
    }
    if (drift && move !== 'still') { x += (Math.sin(tt / 23) * 4) / cam.z; y += (Math.cos(tt / 31) * 3) / cam.z; } // a breathing, handheld camera
    const zz = Math.max(1, cam.z * zm);
    return { ...clampCam(x, y, zz, F, B), z: zz, blur };
  };
  const cNow = camAt(t);
  const c = { x: cNow.x, y: cNow.y };
  const z = cNow.z;
  const c0 = camAt(0, false);
  const camMove = { dx: c.x - c0.x, dy: c.y - c0.y }; // how far the camera has travelled in this shot: parallax

  const propAt = (pr: PropSpec, i: number): Pt => {
    if (Array.isArray(pr.pos)) return { x: pr.pos[0], y: pr.pos[1] };
    if (pr.pos === 'above') {
      const h = heads[pr.on ?? 0] ?? { x: 960, y: 400 };
      const k = poses[pr.on ?? 0]?.scale ?? 1;
      const up = { x: h.x, y: h.y - (HEAD.r + 40) * k };
      // in a tight shot "above the head" can be out of frame or under the chapter header: put it beside the head instead
      const roomTop = view.y0 + (110 * (view.y1 - view.y0)) / 1080 + 95 * k * (pr.s ?? 1);
      return up.y >= roomTop ? up : { x: h.x + (h.x + (HEAD.r + 80) * k < view.x1 - 40 * k ? 1 : -1) * (HEAD.r + 80) * k, y: Math.max(h.y - HEAD.r * 0.4 * k, roomTop) };
    }
    if (pr.pos === 'hand' || pr.on !== undefined) {
      const k = pr.on ?? 0;
      const pose = poses[k];
      if (pose) {
        const j = joints(pose);
        const side = pose.facing < 0 ? j.armL : j.armR;
        return toWorld(pose, side.end);
      }
    }
    return S.surface(U(pr.pos as string | number | undefined, i, (spec.props ?? []).length, F), o, places);
  };
  const props = spec.props ?? [];
  const nearProps = props.filter((pr) => pr.pos !== 'hand' && pr.on === undefined && pr.pos !== 'above');
  const heldProps = props.filter((pr) => !nearProps.includes(pr));
  const drawProp = (pr: PropSpec, i: number) => {
    const at = propAt(pr, i);
    const tt = t - (pr.at ?? 0);
    // a prop above a head or in a hand is drawn at the character's size
    const attached = pr.pos === 'hand' || pr.pos === 'above' || pr.on !== undefined;
    const sized = attached ? { ...pr, s: (pr.s ?? (pr.pos === 'above' ? 0.7 : 0.5)) * (poses[pr.on ?? 0]?.scale ?? 1) } : pr;
    const view = <PropView key={i} p={sized} at={at} t={t} f={f} />;
    return pr.at !== undefined || pr.pop ? <PopIn key={i} t={tt} at={at}>{view}</PopIn> : view;
  };
  const zs = zoomOf(z, F);
  const toScreen = (q: Pt): Pt => ({ x: (q.x - c.x) * zs + F.w / 2, y: (q.y - c.y) * zs + F.h / 2 });
  // (two shots share a frame during a transition: keep both sets of faces)
  if (FACES.f !== f) FACES.boxes = [];
  FACES.f = f;
  FACES.boxes.push(...heads.map((h, i) => ({ ...toScreen(h), r: HEAD.r * poses[i].scale * zs * 1.35 })));
  // the part of the set this shot always shows (both ends of its move), so a set can keep its signs whole in frame
  const viewAt = (tt: number) => {
    const cc = camAt(tt, false);
    const hw = F.w / 2 / zoomOf(cc.z, F);
    const hh = F.h / 2 / zoomOf(cc.z, F);
    return { x0: cc.x - hw, y0: cc.y - hh, x1: cc.x + hw, y1: cc.y + hh };
  };
  const vs = (move === 'crash' ? [0, Math.max(0, moveAt - 1), moveAt + 8, len] : move === 'whip' ? [8, len / 2, len] : [0, len / 2, len]).map((tt) => viewAt(tt));
  const view = { x0: Math.max(...vs.map((v) => v.x0)), y0: Math.max(...vs.map((v) => v.y0)), x1: Math.min(...vs.map((v) => v.x1)), y1: Math.min(...vs.map((v) => v.y1)) };
  const fore = o.fore === false ? false : o.fore === true || (MOVING.includes(move) && spec.cam !== 'close' && spec.cam !== 'xclose');
  const light = lightOf(spec, o);
  const open = OUTDOOR.includes(spec.set);
  const rim = open || light.rim === 'rimRed' ? light.rim : `${light.rim}L`; // rooms are lit from the left, outdoors from the right
  // depth of field: the tighter the shot the softer the set behind the cast (as if on a real lens)
  const dofPx = spec.dof === false || spec.set === 'schematic' ? 0 : clamp((z - 1.25) / 2.05) * 14 * (F.portrait ? 1 : 0.7);
  const hwNow = F.w / 2 / zs + 60;
  const hhNow = F.h / 2 / zs + 60;
  // a crash zoom brings its own burst of lines and a ring
  const fxAll: FxSpec[] = [...(spec.fx ?? []), ...(move === 'crash' && spec.fx?.[0]?.kind !== 'none' ? [{ kind: 'speedlines', at: moveAt, on: onI }, { kind: 'shock', at: moveAt, on: onI }] : [])];

  return (
    <g>
      {cNow.blur > 0.5 ? (
        <defs>
          <filter id={`wb${id}`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation={`${cNow.blur} 0`} /></filter>
        </defs>
      ) : null}
      <g transform={`translate(${F.w / 2} ${F.h / 2}) scale(${zs}) translate(${-c.x} ${-c.y})`} filter={cNow.blur > 0.5 ? `url(#wb${id})` : undefined} data-blur={cNow.blur > 4 ? 1 : undefined}>
        {dofPx > 0.4 ? (
          <defs>
            <filter id={`dof${id}`} filterUnits="userSpaceOnUse" x={c.x - hwNow} y={c.y - hhNow} width={hwNow * 2} height={hhNow * 2} colorInterpolationFilters="sRGB">
              <feGaussianBlur stdDeviation={dofPx / zs} />
            </filter>
          </defs>
        ) : null}
        <g data-wi="set" filter={dofPx > 0.4 ? `url(#dof${id})` : undefined}>
          <S.Back t={t + 37 * id.length} id={`l${id}`} o={{ ...o, _view: view, _cam: camMove }} />
        </g>
        {light.pool ? poses.map((q, i) => cast[i].act === 'float' ? null : ((): React.ReactNode => {
          const fy = q.y + LEG_LEN * q.scale;
          return <g key={`pool${i}`} transform={`translate(${q.x} ${fy}) scale(1 0.2) translate(${-q.x} ${-fy})`}><Glow x={q.x} y={fy} r={260 * q.scale} kind={light.pool} o={0.32} /></g>;
        })()) : null}
        <g style={{ filter: light.tone }}>
          {cast.map((cs, i) => (
            <Hero key={i} look={lookOf(cs.who)} pose={poses[i]} rimId={rim} shadow={spec.set === 'stairwell' || cs.act === 'float' ? 0 : 0.6} />
          ))}
        </g>
        {S.Near ? <S.Near o={{ ...o, _cam: camMove }} at={places[0]} all={places} /> : null}
        {nearProps.map((pr, i) => drawProp(pr, props.indexOf(pr)))}
        {heldProps.map((pr) => drawProp(pr, props.indexOf(pr)))}
        {fore ? <ForeLayer view={vs[0]} outdoor={OUTDOOR.includes(spec.set)} dx={camMove.dx} dy={camMove.dy} seed={id.length + id.charCodeAt(id.length - 1)} /> : null}
      </g>
      {spec.dim ? <rect x={0} y={0} width={F.w} height={F.h} fill="#05030A" opacity={spec.dim} /> : null}
      {fxAll.map((e, i) => <FxView key={i} fx={e} t={t} heads={heads.map(toScreen)} />)}
      {(spec.ui ?? []).map((u, i) => <UIView key={i} u={u} t={t} f={f} heads={heads.map(toScreen)} headR={poses.map((q) => HEAD.r * q.scale * zs)} />)}
    </g>
  );
};

/** A chapter card: the number and the title, big, over the stage. */
export const ChapterCard: React.FC<ShotProps & { n: number; of: number; title: string }> = ({ t, n, of, title }) => {
  const F = useFrame();
  const k = backOut(clamp(t / 5));
  const cx = F.w / 2;
  const size = Math.min(124, (F.w - 80) / Math.max(1, title.length * 0.62)); // a long title shrinks to fit the width
  return (
    <g>
      <g transform={`translate(${F.w / 2} ${F.h / 2}) scale(${F.k}) translate(-960 -540)`}><Stage t={t} id="chap" /></g>
      <rect x={0} y={0} width={F.w} height={F.h} fill="#0A0714" opacity={0.35} />
      <g transform={`translate(0 ${F.h / 2 - 540})`}>
      <g transform={`translate(${cx} 430) scale(${k})`}>
        <text textAnchor="middle" fontFamily={FONT.ui} fontSize={48} fill={UI.live} letterSpacing={10}>{`CHAPTER ${n} / ${of}`}</text>
      </g>
      <g transform={`translate(${cx} 580) scale(${backOut(clamp((t - 1) / 6))})`}>
        <text textAnchor="middle" fontFamily={FONT.title} fontWeight={800} fontSize={size} fill="#F6EFE3" stroke="#140F20" strokeWidth={10} paintOrder="stroke">{title.toUpperCase()}</text>
      </g>
      <rect x={cx - 300 * easeOut(clamp((t - 5) / 8))} y={630} width={600 * easeOut(clamp((t - 5) / 8))} height={8} rx={4} fill="#E4505A" />
      </g>
    </g>
  );
};

/** The chapter header and badge, over every shot of a chapter (not over its card). */
export const ChapterHeader: React.FC<{ f: number; ch: ChapterSpec }> = ({ f, ch }) => {
  const F = useFrame();
  const k = easeOut(clamp((f - ch.a - 12) / 10));
  if (k <= 0) return null;
  const w = ch.title.length * 27 + 60;
  const top = F.portrait ? 190 : 70; // in portrait, below a phone's status bar and the app's top buttons
  return (
    <g opacity={k}>
      <g transform={`translate(${F.portrait ? (F.w - 120) / 2 : 960} ${top - 30 * (1 - k)})`}>
        <rect x={-w / 2} y={-44} width={w} height={64} rx={14} fill="#140F20" opacity={0.65} />
        <text y={2} textAnchor="middle" fontFamily={FONT.title} fontWeight={800} fontSize={44} fill="#F6EFE3">{ch.title.toUpperCase()}</text>
        <rect x={-w / 2 + 30} y={14} width={w - 60} height={5} rx={2} fill="#E4505A" />
      </g>
      <g transform={`translate(${F.w - 140} ${top + 4})`}>
        <circle r={40} fill="#140F20" opacity={0.7} stroke={UI.live} strokeWidth={4} />
        <text y={12} textAnchor="middle" fontFamily={FONT.ui} fontSize={32} fill="#F6EFE3">{`${ch.n}/${ch.of}`}</text>
      </g>
    </g>
  );
};

/**
 * Captions: the words as they are said, 1-3 at a time, in big outlined capitals (the Shorts look). The word being said
 * is yellow; each caption pops in. They sit at two thirds of the height, below faces and above a phone's bottom bar.
 */
// the faces on screen in the frame being drawn (LedgerShot writes it; the captions, drawn after it, read it)
const FACES: { f: number; boxes: { x: number; y: number; r: number }[] } = { f: -1, boxes: [] };
export const Captions: React.FC<{ f: number; caps: Caption[] }> = ({ f, caps }) => {
  const F = useFrame();
  const cap = caps.find((c) => f >= c[0] && f < c[1]);
  if (!cap) return null;
  const text = cap[2].map(([w]) => w.toUpperCase());
  const len = text.join(' ').length;
  const size = Math.min(F.portrait ? 96 : 76, ((F.w - (F.portrait ? 140 : 400)) / Math.max(1, len)) * 1.7);
  const k = backOut(clamp((f - cap[0]) / 5));
  const now = cap[2].reduce((a, [, at], i) => (f >= at ? i : a), 0);
  // the first place down the frame where the caption covers no face (two thirds down, lower, or high up)
  const half = (len * size * 0.62) / 2;
  const faces = FACES.f === f ? FACES.boxes : [];
  const clear = (cy: number) => !faces.some((b) => Math.abs(b.x - F.w / 2) < half + b.r && cy + size * 0.35 > b.y - b.r && cy - size * 0.95 < b.y + b.r);
  const ys = F.portrait ? [0.7, 0.8, 0.86, 0.24, 0.62] : [0.86, 0.93, 0.18];
  const y = (ys.find((q) => clear(q * F.h)) ?? ys[0]) * F.h;
  return (
    <g transform={`translate(${F.w / 2} ${y}) scale(${0.7 + 0.3 * k})`} opacity={clamp(k * 2)} data-wi="caption">
      <text textAnchor="middle" fontFamily={FONT.title} fontWeight={800} fontSize={size} stroke="#0E0A16" strokeWidth={size * 0.16} strokeLinejoin="round" paintOrder="stroke" fill="#FFFFFF">
        {text.map((w, i) => (
          <tspan key={i} fill={i === now ? '#FFD84A' : '#FFFFFF'}>{(i ? ' ' : '') + w}</tspan>
        ))}
      </text>
    </g>
  );
};

// ---------------------------------------------------------------- reusable power looks
const LOOK_PRESETS: Record<string, (s: LookSpec) => LookDef> = {
  freeze: (s) => ({ grade: (lv) => `saturate(${1 - 0.7 * lv}) hue-rotate(${12 * lv}deg) brightness(${1 - 0.06 * lv})`, Overlay: ({ f }) => (s.chip ? <HudChip f={f} label={s.chip} icon={s.icon ?? 'pause'} /> : null) }),
  tape: (s) => ({ grade: (lv) => `saturate(${1 - 0.45 * lv}) contrast(${1 + 0.1 * lv}) hue-rotate(${-14 * lv}deg)`, jitter: 5, Overlay: ({ f }) => (<g><TapeLines f={f} />{s.chip ? <HudChip f={f} label={s.chip} icon={s.icon ?? 'rewind'} /> : null}</g>) }),
  cool: (s) => ({ grade: (lv) => `saturate(${1 - 0.15 * lv}) hue-rotate(${-10 * lv}deg) brightness(${1 + 0.05 * lv})`, Overlay: ({ f }) => (s.chip ? <HudChip f={f} label={s.chip} icon={s.icon ?? 'dot'} /> : null) }),
  warm: (s) => ({ grade: (lv) => `sepia(${0.35 * lv}) saturate(${1 + 0.2 * lv})`, Overlay: ({ f }) => (s.chip ? <HudChip f={f} label={s.chip} icon={s.icon ?? 'dot'} /> : null) }),
  red: (s) => ({ grade: (lv) => `sepia(${0.4 * lv}) hue-rotate(${-30 * lv}deg) saturate(${1 + 0.8 * lv})`, Overlay: ({ f }) => (s.chip ? <HudChip f={f} label={s.chip} icon={s.icon ?? 'dot'} /> : null) }),
  glitch: (s) => ({ grade: (lv) => `hue-rotate(${(lv * 40) | 0}deg) contrast(${1 + 0.2 * lv})`, jitter: 9, Overlay: ({ f }) => (s.chip ? <HudChip f={f} label={s.chip} icon={s.icon ?? 'dot'} /> : null) }),
};

/** An episode made only from data: timeline.json (plan.py) and ledger.json (ledger.py). */
export const defineLedgerEpisode = (id: string, timeline: Timeline, ledger: Ledger) => {
  const shots: Record<string, React.FC<ShotProps>> = {};
  for (const [sid, spec] of Object.entries(ledger.shots)) {
    if (spec.set === 'chapter') {
      const n = (spec.opts?.n as number) ?? 1;
      const ch = (ledger.chapters ?? [])[n - 1];
      shots[sid] = (p) => <ChapterCard {...p} n={n} of={ch?.of ?? (ledger.chapters ?? []).length} title={ch?.title ?? (spec.opts?.title as string) ?? ''} />;
    } else shots[sid] = (p) => <LedgerShot {...p} spec={spec} id={sid} />;
  }
  const looks: Record<string, LookDef> = {};
  for (const [name, ls] of Object.entries(ledger.looks ?? {})) looks[name] = (LOOK_PRESETS[ls.preset] ?? LOOK_PRESETS.cool)(ls);
  const chapters = ledger.chapters ?? [];
  const caps = ledger.captions ?? [];
  const cardShots = new Set(Object.entries(ledger.shots).filter(([, s]) => s.set === 'chapter').map(([k]) => k));
  return defineEpisode(id, { timeline, shots, looks, format: ledger.format, transitions: ledger.transitions, overlay: chapters.length || caps.length ? ({ f }) => {
    const ch = chapters.find((c) => f >= c.a && f < c.b);
    const seg = timeline.segments.find((s) => f >= s.a && f < s.b);
    return (
      <g>
        {ch && seg && !cardShots.has(seg.shot) ? <ChapterHeader f={f} ch={ch} /> : null}
        {caps.length ? <Captions f={f} caps={caps} /> : null}
      </g>
    );
  } : undefined });
};
