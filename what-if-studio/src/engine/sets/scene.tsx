import React from 'react';
import { rnd, lerp } from '../anim';
import { Sun, Moon, Stars, Skyline } from '../kit';
import { Glow } from '../light';
import { FONT } from '../fonts';
import { Extra, extraLook, fitSign } from './place';

// The outdoor generator: the open-air twin of place.tsx. One ground plane for every scene (horizon at SH, the cast's
// feet at SCENE_FEET), so cameras, cast placement and props work the same everywhere; the recipe (scenes.json) says
// what is on the horizon (layers), what the ground is made of (bands), and what stands on it (items, at u across the
// frame and d in depth: 0 the horizon, 1 the bottom of the frame, the cast stands at d 0.55). The seed mirrors the
// layout, picks colours and drops or swaps optional items, so the same park looks different from one video to the
// next. Time of day: day, dusk (the house look) or night. Ledger set "scene", opts {kind, seed, time, night, sign, crowd}.

export const SH = 640; // the horizon
export const SCENE_FEET = 880; // where the cast stands
export const SCENE_S = 0.9; // the cast's scale there
const yAt = (d: number) => SH + d * (1080 - SH);
const kAt = (y: number) => (SCENE_S * (y - SH)) / (SCENE_FEET - SH); // true perspective: size grows with distance below the horizon
const xAt = (u: number) => lerp(-320, 2240, u);
const CAST_D = (SCENE_FEET - SH) / (1080 - SH);
const toVP = (gx: number, y: number) => 960 + ((gx - 960) * (y - SH)) / (1080 - SH); // a ground line through gx at the frame bottom, toward the vanishing point

export type SItem = { k: string; p?: number; alt?: SItem[]; [key: string]: any };
export type SLayer = { k: string; c?: string; h?: number; seed?: number; [key: string]: any };
export type SBand = { k: string; d0?: number; d1?: number; c?: string; [key: string]: any };
export type SceneRecipe = {
  name: string;
  words: string[]; // the words in a script that mean this place (draft.py reads them from scenes.json)
  time?: 'day' | 'dusk' | 'night';
  sky?: 'underwater' | 'space' | 'alien'; // under the sea (light shafts, bubbles); outer space (stars, nebula, a planet); an alien sky (two moons)
  planet?: 'earth' | 'ringed' | 'red' | 'none'; // the big planet in a space sky ('none': empty space)
  weather?: 'snow' | 'rain' | 'ash' | 'bubbles' | 'fireflies';
  amb: string; // ambience clip
  clouds?: number;
  layers: SLayer[]; // far to near, standing on the horizon
  ground: SBand[]; // back to front
  items: SItem[];
};
type Time = 'day' | 'dusk' | 'night' | 'under' | 'space' | 'alien';
type View = { x0: number; y0: number; x1: number; y1: number };
type Ctx = { t: number; seed: number; time: Time; lights: [number, number, number][]; view?: View; sign?: string };

const SKY: Record<Time, { top: string; mid: string; hor: string; veil: string; vo: number }> = {
  day: { top: '#4E7EBC', mid: '#93BEDF', hor: '#F2DCBC', veil: '#2A3A6A', vo: 0.06 },
  dusk: { top: '#25184A', mid: '#7A3E70', hor: '#F2985A', veil: '#2A1440', vo: 0.26 },
  night: { top: '#060A1C', mid: '#111A3E', hor: '#33305E', veil: '#05081C', vo: 0.55 },
  under: { top: '#082C4A', mid: '#12587A', hor: '#3A9AA0', veil: '#0A3050', vo: 0.3 },
  space: { top: '#02030C', mid: '#080C22', hor: '#1A1E40', veil: '#04061A', vo: 0.4 },
  alien: { top: '#1A0E3A', mid: '#5A2A7A', hor: '#3AC0A0', veil: '#2A1050', vo: 0.3 },
};
const SKY_TIME: Record<string, Time> = { underwater: 'under', space: 'space', alien: 'alien' };
const sceneTime = (rc: SceneRecipe, time?: string): Time => (rc.sky ? SKY_TIME[rc.sky] : ((time as Time) ?? rc.time ?? 'dusk'));
const CARS = ['#D9534F', '#4A7AA0', '#E9C46A', '#E6E0D4', '#4A9A7A', '#5A5A6A', '#F28C6A'];

/** Mix two #RRGGBB colours (a = 0 gives c1). */
const mix = (c1: string, c2: string, a: number) => {
  const p = (c: string, i: number) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(p(c1, i) + (p(c2, i) - p(c1, i)) * a).toString(16).padStart(2, '0')).join('');
};
const pick = (v: unknown, seed: number, i: number) => (Array.isArray(v) ? v[Math.floor(rnd(seed + 13, i) * v.length)] : v);

/** The recipe's items for this seed: optional ones kept by chance, alternatives picked, mirrored on odd seeds. */
export const expandScene = (rc: SceneRecipe, seed: number, crowd = 1): SItem[] => {
  const out: SItem[] = [];
  rc.items.forEach((it0, i) => {
    const { alt, ...base } = it0;
    let it: SItem = alt ? { ...base, ...alt[Math.floor(rnd(seed + 3, i) * alt.length)] } : it0;
    const p = (it0.p ?? it.p ?? 1) * (it.k === 'extra' ? crowd : 1);
    if (rnd(seed + 1, i) >= p) return;
    const flip = seed % 2 === 1 && !it.keep; // keep: a thing the shot placed on purpose (opts.add) stays where it was put
    const j = it.keep ? 0 : (rnd(seed + 5, i) - 0.5) * 0.04;
    const mu = (u: number) => (flip ? 1 - u : u) + j;
    it = { ...it, i, u: Array.isArray(it.u) ? [mu(it.u[1]), mu(it.u[0])] : mu(it.u ?? 0.5), dir: (it.dir ?? 1) * (flip ? -1 : 1) };
    out.push(it);
  });
  return out.sort((a, b) => (a.d ?? 0.3) - (b.d ?? 0.3));
};

// ---------------------------------------------------------------- the sky
/** The big planet in a space sky: Earth (blue with land and a thin atmosphere), a ringed giant, or a red planet. */
const Planet: React.FC<{ kind: string; x: number; y: number; r: number; id: string }> = ({ kind, x, y, r, id }) => {
  const body = kind === 'earth' ? '#3A7AC8' : kind === 'red' ? '#C8603A' : '#D8A86A';
  return (
    <g>
      <defs>
        <clipPath id={`${id}pc`}><circle cx={x} cy={y} r={r} /></clipPath>
      </defs>
      <circle cx={x} cy={y} r={r * 1.12} fill={kind === 'earth' ? '#8AC8FF' : body} opacity={0.18} />
      {kind === 'ringed' ? <ellipse cx={x} cy={y} rx={r * 1.9} ry={r * 0.42} fill="none" stroke="#E8D0A0" strokeWidth={r * 0.14} opacity={0.7} transform={`rotate(-16 ${x} ${y})`} /> : null}
      <circle cx={x} cy={y} r={r} fill={body} />
      <g clipPath={`url(#${id}pc)`}>
        {kind === 'earth'
          ? [[-0.3, -0.2, 0.42, 0.3], [0.35, 0.25, 0.3, 0.22], [-0.1, 0.5, 0.25, 0.14]].map(([dx, dy, rx, ry], i) => <ellipse key={i} cx={x + dx * r} cy={y + dy * r} rx={rx * r} ry={ry * r} fill="#4A9A5A" />)
          : [-0.5, -0.2, 0.15, 0.45].map((dy, i) => <rect key={i} x={x - r} y={y + dy * r} width={r * 2} height={r * 0.12} fill="#000" opacity={0.1} />)}
        {kind === 'earth' ? [-0.55, 0.05].map((dy, i) => <ellipse key={`c${i}`} cx={x + 0.1 * r} cy={y + dy * r} rx={r * 0.7} ry={r * 0.06} fill="#FFFFFF" opacity={0.6} />) : null}
        <circle cx={x + r * 0.45} cy={y + r * 0.2} r={r * 1.05} fill="#000" opacity={0.35} />
      </g>
      {kind === 'ringed' ? <path d={`M ${x - r * 1.82} ${y + r * 0.52} A ${r * 1.9} ${r * 0.42} -16 0 0 ${x + r * 1.82} ${y - r * 0.52}`} fill="none" stroke="#E8D0A0" strokeWidth={r * 0.14} opacity={0.7} /> : null}
    </g>
  );
};

const Sky: React.FC<{ id: string; time: Time; t: number; seed: number; clouds: number; planet?: string; full?: boolean }> = ({ id, time, t, seed, clouds, planet, full }) => {
  const S = SKY[time];
  return (
    <g>
      <defs>
        <linearGradient id={`${id}sk`} x1="0" y1={-400} x2="0" y2={SH + 40} gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={S.top} />
          <stop offset="62%" stopColor={S.mid} />
          <stop offset="100%" stopColor={S.hor} />
        </linearGradient>
      </defs>
      <rect x={-400} y={-400} width={2720} height={full ? 1900 : SH + 440} fill={`url(#${id}sk)`} />
      {time === 'under'
        ? Array.from({ length: 7 }).map((_, i) => {
            const sx = -200 + i * 380 + Math.sin(t / 40 + i) * 60;
            return <path key={`sh${i}`} d={`M ${sx} -400 L ${sx + 120} -400 L ${sx + 420} ${SH + 200} L ${sx + 160} ${SH + 200} Z`} fill="#BFF0FF" opacity={0.06 + 0.04 * Math.sin(t / 25 + i * 2)} />;
          })
        : null}
      {time === 'space' ? (
        <g>
          <defs>
            <radialGradient id={`${id}neb`}><stop offset="0" stopColor="#8A4AC8" stopOpacity={0.45} /><stop offset="1" stopColor="#8A4AC8" stopOpacity={0} /></radialGradient>
            <radialGradient id={`${id}neb2`}><stop offset="0" stopColor="#3AA0C8" stopOpacity={0.35} /><stop offset="1" stopColor="#3AA0C8" stopOpacity={0} /></radialGradient>
          </defs>
          <ellipse cx={seed % 2 ? 1300 : 600} cy={260} rx={760} ry={260} fill={`url(#${id}neb)`} transform={`rotate(-18 960 260)`} />
          <ellipse cx={seed % 2 ? 500 : 1400} cy={380} rx={520} ry={200} fill={`url(#${id}neb2)`} />
          <Stars seed={seed + 40} x0={-400} y0={-400} w={2720} h={full ? 1900 : SH + 400} t={t} n={full ? 420 : 240} o={0.95} />
          {planet === 'none' ? null : <Planet kind={planet ?? 'earth'} x={seed % 2 ? 800 : 1120} y={240} r={130} id={id} />}
        </g>
      ) : null}
      {time === 'alien' ? (
        <g>
          <Stars seed={seed + 40} x0={-400} y0={-400} w={2720} h={SH} t={t} n={70} o={0.7} />
          <circle cx={seed % 2 ? 1500 : 420} cy={200} r={150} fill="#F2B86A" opacity={0.9} />
          <circle cx={seed % 2 ? 1560 : 360} cy={170} r={150} fill="#5A2A7A" opacity={0.35} />
          <circle cx={seed % 2 ? 1180 : 760} cy={130} r={46} fill="#BFF0E0" opacity={0.9} />
          <Glow x={seed % 2 ? 1500 : 420} y={200} r={420} o={0.35} />
        </g>
      ) : null}
      {time === 'night' ? <Stars seed={seed + 40} x0={-400} y0={-300} w={2720} h={SH + 100} t={t} n={90} /> : null}
      {time === 'night' ? <Moon x={seed % 2 ? 520 : 1400} y={210} r={56} /> : null}
      {time === 'day' ? <Sun x={seed % 2 ? 420 : 1500} y={170} r={64} t={t} rays={false} /> : null}
      {time === 'dusk' ? <Sun x={seed % 2 ? 640 : 1280} y={SH - 50} r={140} t={t} /> : null}
      {Array.from({ length: time === 'under' || time === 'space' ? 0 : time === 'night' ? Math.min(2, clouds) : clouds }).map((_, i) => {
        const cx = ((rnd(seed + 21, i) * 2600 + t * (0.15 + 0.1 * rnd(seed + 22, i))) % 2900) - 500;
        const cy = 90 + rnd(seed + 23, i) * (SH - 330);
        const w = 160 + rnd(seed + 24, i) * 200;
        const body = time === 'day' ? '#FFFFFF' : time === 'dusk' ? '#6A3E6E' : time === 'alien' ? '#4A2A6A' : '#1E2448';
        const lit = time === 'day' ? '#DCE8F4' : time === 'dusk' ? '#F29A6A' : time === 'alien' ? '#3AC0A0' : '#2E3460';
        return (
          <g key={i} opacity={time === 'day' ? 0.85 : 0.7}>
            <ellipse cx={cx} cy={cy} rx={w} ry={w * 0.16} fill={body} />
            <ellipse cx={cx - w * 0.3} cy={cy - w * 0.12} rx={w * 0.4} ry={w * 0.2} fill={body} />
            <ellipse cx={cx + w * 0.2} cy={cy - w * 0.16} rx={w * 0.34} ry={w * 0.22} fill={body} />
            <ellipse cx={cx + 10} cy={cy + w * 0.08} rx={w * 0.9} ry={w * 0.07} fill={lit} opacity={0.6} />
          </g>
        );
      })}
      {time === 'day' || time === 'dusk'
        ? [0, 1, 2].map((i) => {
            const bx = ((300 + t * (1.1 + i * 0.2) + i * 520 + seed * 90) % 2500) - 300;
            const by = 180 + i * 40 + Math.sin(t / 18 + i) * 10;
            const fl = Math.sin(t / 2.6 + i * 1.3) * 7;
            return <path key={`b${i}`} d={`M ${bx - 12} ${by + fl * 0.4} Q ${bx - 6} ${by - 6 + fl} ${bx} ${by} Q ${bx + 6} ${by - 6 + fl} ${bx + 12} ${by + fl * 0.4}`} stroke={time === 'day' ? '#3A3A4A' : '#2A1A30'} strokeWidth={3.5} fill="none" strokeLinecap="round" opacity={0.8} />;
          })
        : null}
    </g>
  );
};

// ---------------------------------------------------------------- the horizon layers
const Layer: React.FC<{ L: SLayer; i: number; n: number; time: Time; t: number; seed: number }> = ({ L, i, n, time, t, seed }) => {
  const S = SKY[time];
  const fog = 0.55 - (0.4 * i) / Math.max(1, n - 1);
  const base = L.c ?? '#4A5A4A';
  const c = mix(mix(base, S.veil, S.vo * 1.4), S.hor, time === 'night' ? fog * 0.5 : fog);
  const h = L.h ?? 120;
  const sd = (L.seed ?? 3) + seed * 7;
  const y = SH + (L.y ?? 0);
  if (L.k === 'hills') {
    let d = `M -420 ${y + 10}`;
    for (let x = -420; x <= 2340; x += 60) d += ` L ${x} ${y - h * (0.45 + 0.35 * Math.sin(x / 380 + sd) + 0.2 * Math.sin(x / 150 + sd * 2))}`;
    return <path d={`${d} L 2340 ${y + 10} Z`} fill={c} />;
  }
  if (L.k === 'mountains') {
    const pts: string[] = [`-420,${y + 10}`];
    for (let x = -420, j = 0; x <= 2400; j++) {
      const w = 260 + rnd(sd, j) * 260;
      pts.push(`${x + w / 2},${y - h * (0.55 + rnd(sd + 1, j) * 0.45)}`, `${x + w},${y - h * 0.15 * rnd(sd + 2, j)}`);
      x += w;
    }
    const snow = L.snow ? pts.slice(1).filter((_, k) => k % 2 === 0).map((p, k) => {
      const [px, py] = p.split(',').map(Number);
      return <path key={k} d={`M ${px - 50} ${py + 46} L ${px} ${py} L ${px + 50} ${py + 46} L ${px + 22} ${py + 34} L ${px} ${py + 50} L ${px - 22} ${py + 34} Z`} fill={mix('#F4F4FA', S.hor, fog)} />;
    }) : null;
    return <g><polygon points={`${pts.join(' ')} 2400,${y + 10}`} fill={c} />{snow}</g>;
  }
  if (L.k === 'treeline') {
    const out: React.ReactNode[] = [<rect key="r" x={-420} y={y - h * 0.4} width={2760} height={h * 0.4 + 10} fill={c} />];
    for (let x = -420, j = 0; x < 2360; j++) {
      const r = h * (0.25 + rnd(sd, j) * 0.25);
      out.push(L.pine
        ? <path key={j} d={`M ${x - r * 0.8} ${y - h * 0.3} L ${x} ${y - h * 0.3 - r * 3} L ${x + r * 0.8} ${y - h * 0.3} Z`} fill={c} />
        : <circle key={j} cx={x} cy={y - h * 0.4} r={r} fill={c} />);
      x += r * (L.pine ? 1.2 : 1.3);
    }
    return <g>{out}</g>;
  }
  if (L.k === 'dunes') {
    let d = `M -420 ${y + 10}`;
    let crest = '';
    for (let x = -420; x <= 2340; x += 40) {
      const yy = y - h * (0.5 + 0.4 * Math.sin(x / 520 + sd) + 0.1 * Math.sin(x / 210 + sd * 3));
      d += ` L ${x} ${yy}`;
      crest += `${crest ? ' L' : 'M'} ${x} ${yy}`;
    }
    return <g><path d={`${d} L 2340 ${y + 10} Z`} fill={c} /><path d={crest} stroke={mix(c, '#FFFFFF', 0.25)} strokeWidth={4} fill="none" opacity={0.6} /></g>;
  }
  if (L.k === 'volcano') {
    const vx = 960 + (L.x ?? (seed % 2 ? -260 : 260));
    const top = y - h;
    const glow = time === 'day' ? 0.5 : 1;
    return (
      <g>
        {Array.from({ length: 7 }).map((_, j) => {
          const q = ((t / 120 + j / 7) % 1);
          return <circle key={`sm${j}`} cx={vx + Math.sin(j * 2.1 + t / 60) * 40 + q * 160} cy={top - 30 - q * 420} r={50 + q * 130} fill={time === 'day' ? '#8A8490' : '#3A3040'} opacity={0.55 * (1 - q)} />;
        })}
        <path d={`M ${vx - h * 2.2} ${y + 10} Q ${vx - h * 0.9} ${y - h * 0.4} ${vx - 90} ${top} L ${vx + 90} ${top} Q ${vx + h * 0.9} ${y - h * 0.4} ${vx + h * 2.2} ${y + 10} Z`} fill={c} />
        <ellipse cx={vx} cy={top + 4} rx={92} ry={16} fill="#FF7A2A" opacity={glow} />
        {[-1, 0.4, 1].map((s, j) => (
          <path key={`lv${j}`} d={`M ${vx + s * 50} ${top + 8} Q ${vx + s * 120} ${top + h * 0.4} ${vx + s * 200 + j * 30} ${top + h * 0.8}`} stroke="#FF6A2A" strokeWidth={10 - j * 2} fill="none" opacity={0.8 * glow} strokeLinecap="round" />
        ))}
        <Glow x={vx} y={top} r={320} kind="red" o={0.6 * glow} />
      </g>
    );
  }
  if (L.k === 'skyline') return <g opacity={1}><Skyline y={y} seed={sd % 50} color={c} h={h} /></g>;
  if (L.k === 'roofs') {
    const out: React.ReactNode[] = [];
    for (let x = -420, j = 0; x < 2360; j++) {
      const w = 120 + rnd(sd, j) * 110;
      const hh = h * (0.6 + rnd(sd + 1, j) * 0.4);
      out.push(<path key={j} d={`M ${x} ${y + 4} L ${x} ${y - hh} L ${x + w / 2} ${y - hh - w * 0.35} L ${x + w} ${y - hh} L ${x + w} ${y + 4} Z`} fill={j % 2 ? c : mix(c, '#000000', 0.12)} />);
      if (time !== 'day' && rnd(sd + 2, j) > 0.4) out.push(<rect key={`w${j}`} x={x + w * 0.4} y={y - hh * 0.6} width={w * 0.2} height={hh * 0.25} fill="#FFC27A" opacity={0.8} />);
      x += w + 6;
    }
    return <g>{out}</g>;
  }
  return null;
};

// ---------------------------------------------------------------- the ground
const Ground: React.FC<{ bands: SBand[]; time: Time; seed: number; t: number; uid: string }> = ({ bands, time, seed, t, uid }) => {
  const S = SKY[time];
  const out: React.ReactNode[] = [];
  bands.forEach((b, bi) => {
    const y0 = yAt(b.d0 ?? 0);
    const last = (b.d1 ?? 1) >= 1;
    const y1 = last ? 1500 : yAt(b.d1 ?? 1);
    const c = mix(b.c ?? '#3E5A3A', S.veil, S.vo);
    const far = mix(c, S.hor, time === 'night' ? 0.15 : 0.3);
    const id = `${uid}g${bi}${seed}${b.k}`;
    out.push(
      <g key={`b${bi}`}>
        <defs>
          <linearGradient id={id} x1="0" y1={SH} x2="0" y2={1080} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={far} />
            <stop offset="0.5" stopColor={c} />
            <stop offset="1" stopColor={mix(c, '#000000', 0.25)} />
          </linearGradient>
        </defs>
        <rect x={-420} y={y0} width={2760} height={y1 - y0} fill={`url(#${id})`} />
      </g>,
    );
    const yy = (q: number) => y0 + q * (Math.min(y1, 1300) - y0);
    const dark = mix(c, '#000000', 0.22);
    const light = mix(c, '#FFFFFF', 0.12);
    if (b.k === 'snow')
      for (let j = 0; j < 110; j++) {
        const y = yy(Math.pow(rnd(seed + 35 + bi, j), 0.7));
        const tw = 0.4 + 0.6 * Math.max(0, Math.sin(t / 7 + j * 1.7));
        out.push(<circle key={`sn${bi}-${j}`} cx={-380 + rnd(seed + 36 + bi, j) * 2680} cy={y} r={1 + 2.5 * Math.max(0.15, kAt(y))} fill={j % 3 ? '#FFFFFF' : '#BFD8FF'} opacity={0.5 * tw} />);
      }
    if (b.k === 'moon')
      for (let j = 0; j < 22; j++) {
        const y = yy(Math.pow(rnd(seed + 39 + bi, j), 0.8));
        const x = -380 + rnd(seed + 40 + bi, j) * 2680;
        const r = (40 + rnd(seed + 41 + bi, j) * 120) * Math.max(0.15, kAt(y));
        out.push(
          <g key={`mc${bi}-${j}`}>
            <ellipse cx={x} cy={y} rx={r} ry={r * 0.28} fill={dark} />
            <ellipse cx={x + r * 0.08} cy={y + r * 0.04} rx={r * 0.86} ry={r * 0.2} fill={mix(c, '#000000', 0.12)} />
            <path d={`M ${x - r} ${y} A ${r} ${r * 0.28} 0 0 0 ${x + r} ${y}`} stroke={light} strokeWidth={Math.max(1.5, r * 0.06)} fill="none" />
          </g>,
        );
      }
    if (b.k === 'rock') {
      for (let j = 0; j < 26; j++) {
        const y = yy(Math.pow(rnd(seed + 37 + bi, j), 0.8));
        const x = -380 + rnd(seed + 38 + bi, j) * 2680;
        const k = Math.max(0.2, kAt(y));
        out.push(<path key={`cr${bi}-${j}`} d={`M ${x} ${y} l ${30 * k} ${4 * k} l ${20 * k} ${-6 * k} l ${40 * k} ${5 * k}`} stroke={dark} strokeWidth={3 * k + 1} fill="none" opacity={0.7} />);
        out.push(<ellipse key={`pb${bi}-${j}`} cx={x + 70 * k} cy={y + 12 * k} rx={14 * k} ry={6 * k} fill={light} opacity={0.6} />);
      }
    }
    if (b.k === 'grass' || b.k === 'dirt' || b.k === 'sand') {
      const n = b.k === 'sand' ? 160 : 120;
      for (let j = 0; j < n; j++) {
        const q = Math.pow(rnd(seed + 31 + bi, j), 0.7);
        const y = yy(q);
        const x = -380 + rnd(seed + 32 + bi, j) * 2680;
        const k = Math.max(0.15, kAt(y));
        if (b.k === 'grass') out.push(<path key={`t${bi}-${j}`} d={`M ${x - 8 * k} ${y} L ${x - 3 * k} ${y - 16 * k} L ${x} ${y} L ${x + 4 * k} ${y - 20 * k} L ${x + 8 * k} ${y} Z`} fill={rnd(seed + 33, j) > 0.5 ? dark : light} />);
        else out.push(<ellipse key={`t${bi}-${j}`} cx={x} cy={y} rx={(b.k === 'sand' ? 2.5 : 5) * k + 1} ry={(b.k === 'sand' ? 1.2 : 2.5) * k + 0.6} fill={rnd(seed + 33, j) > 0.5 ? dark : light} opacity={0.8} />);
      }
      if (b.k === 'grass' && b.stripes) for (let j = -8; j <= 8; j += 2) out.push(<path key={`s${bi}${j}`} d={`M ${toVP(960 + j * 260, y0)} ${y0} L ${toVP(960 + (j + 1) * 260, y0)} ${y0} L ${960 + (j + 1) * 260 * 1.6} ${1500} L ${960 + j * 260 * 1.6} ${1500} Z`} fill={light} opacity={0.25} />);
    }
    if (b.k === 'road' || b.k === 'lot') {
      const mid = (y0 + y1) / 2;
      out.push(<rect key={`e${bi}`} x={-420} y={y0} width={2760} height={3} fill={mix(c, '#FFFFFF', 0.3)} opacity={0.5} />);
      if (b.k === 'road') for (let x = -420 - ((t * 0) % 1); x < 2340; x += 180) out.push(<rect key={`d${bi}${x}`} x={x} y={mid - 3} width={90} height={6} fill="#E9D27A" opacity={0.8} />);
      if (b.k === 'lot')
        (b.rows ?? [0.28]).forEach((r: number) => {
          const ya = yAt(r);
          const yb = yAt(r + 0.08);
          out.push(<rect key={`pr${bi}${r}`} x={-420} y={yb} width={2760} height={Math.max(2, kAt(yb) * 6)} fill="#E6E0D4" opacity={0.5} />);
          for (let j = -12; j <= 12; j++) out.push(<path key={`p${bi}${r}${j}`} d={`M ${toVP(960 + j * 300, ya)} ${ya} L ${toVP(960 + j * 300, yb)} ${yb}`} stroke="#E6E0D4" strokeWidth={Math.max(2, kAt(yb) * 6)} opacity={0.5} />);
        });
      if (b.cross) {
        const cx = xAt(b.cross);
        for (let j = 0; j < 7; j++) out.push(<path key={`z${bi}${j}`} d={`M ${cx - 160 + j * 50} ${y0 + 4} L ${cx - 150 + j * 50 + 22} ${y0 + 4} L ${cx - 200 + j * 70 + 34} ${y1 - 4} L ${cx - 200 + j * 70} ${y1 - 4} Z`} fill="#E6E0D4" opacity={0.7} />);
      }
    }
    if (b.k === 'pave') {
      out.push(<rect key={`c${bi}`} x={-420} y={y0} width={2760} height={10} fill={mix(c, '#FFFFFF', 0.25)} />);
      for (let q = 0.12; q < 1; q += 0.16) out.push(<rect key={`h${bi}${q}`} x={-420} y={yy(q)} width={2760} height={2} fill={dark} opacity={0.6} />);
      for (let j = -14; j <= 14; j++) out.push(<path key={`v${bi}${j}`} d={`M ${toVP(960 + j * 220, y0)} ${y0 + 10} L ${toVP(960 + j * 220, Math.min(y1, 1300))} ${Math.min(y1, 1300)}`} stroke={dark} strokeWidth={2} opacity={0.5} />);
    }
    if (b.k === 'field') for (let j = -24; j <= 24; j++) out.push(<path key={`f${bi}${j}`} d={`M ${toVP(960 + j * 120, y0)} ${y0} L ${toVP(960 + j * 120, Math.min(y1, 1400))} ${Math.min(y1, 1400)}`} stroke={j % 2 ? dark : light} strokeWidth={Math.max(2, 10 * kAt(Math.min(y1, 1080)))} opacity={0.7} />);
    if (b.k === 'water') {
      for (let j = 0; j < 40; j++) {
        const q = rnd(seed + 41, j);
        const y = yy(q);
        const x = ((rnd(seed + 42, j) * 2700 + t * 0.6 * (j % 2 ? 1 : -1)) % 2760) - 420;
        out.push(<rect key={`w${bi}${j}`} x={x} y={y} width={30 + 80 * q} height={2 + 3 * q} rx={2} fill="#FFFFFF" opacity={0.18 + 0.2 * Math.sin(t / 9 + j)} />);
      }
      if (last === false) {
        let d = `M -420 ${y1}`;
        for (let x = -420; x <= 2340; x += 40) d += ` L ${x} ${y1 - 8 - 6 * Math.sin(x / 70 + t / 8)}`;
        out.push(<path key={`foam${bi}`} d={`${d} L 2340 ${y1 + 6} L -420 ${y1 + 6} Z`} fill="#F4F0E6" opacity={0.75} />);
      }
    }
  });
  return <g>{out}</g>;
};

// ---------------------------------------------------------------- the things that stand on the ground
// the shadow under each kind of thing (half its width; 0 = none: flat or on water)
const SHADOW: Record<string, number> = { truck: 600, tree: 180, pine: 180, sportscar: 500, jet: 1050, helicopter: 300, yacht: 0, mansion: 1250, hangar: 950, pool: 0, fountain: 340, controltower: 200 };
const WOOD = '#7A5A40';
const IRON = '#2A2430';
const Piece: React.FC<{ it: SItem; c: Ctx }> = ({ it, c }) => {
  const { t, seed, time } = c;
  const lit = time !== 'day';
  const col = (v: unknown, dflt: string) => String(pick(v, seed, it.i) ?? dflt);
  const tint = (v: string) => mix(v, SKY[time].veil, SKY[time].vo * 0.6);
  const d = it.d ?? 0.3;
  const gy = yAt(d);
  const k = kAt(gy) * (it.s ?? 1); // s: a bigger thing than its kind (a school, a mall)
  const u0 = Array.isArray(it.u) ? it.u[0] : it.u;
  const drive = it.v ? ((t * it.v * (it.dir ?? 1)) % 2900 + 2900) % 2900 : 0;
  const x = it.v ? ((xAt(u0) + drive + 420) % 2900) - 420 : xAt(u0);
  const sway = Math.sin(t / 30 + it.i) * 1.4;
  const g = (node: React.ReactNode, xx = x, dir = 1) => (
    <g transform={`translate(${xx} ${gy}) scale(${k * dir} ${k})`}>
      {SHADOW[it.k] !== 0 ? <ellipse cx={0} cy={0} rx={SHADOW[it.k] ?? 120} ry={20 + (SHADOW[it.k] ?? 120) * 0.03} fill="#000" opacity={0.18} /> : null}
      {node}
    </g>
  );
  switch (it.k) {
    case 'tree': {
      const cc = tint(col(it.c, '#4E7350'));
      return g(
        <g>
          <path d="M -26 0 L -18 -420 L 18 -420 L 26 0 Z" fill={tint('#4A3428')} />
          <g transform={`rotate(${sway} 0 -380)`}>
            {[[-150, -560, 190], [140, -580, 200], [0, -760, 230], [-60, -480, 170], [90, -470, 160]].map(([cx, cy, r], j) => <circle key={j} cx={cx} cy={cy} r={r} fill={cc} />)}
            <circle cx={120} cy={-560} r={180} fill="#000" opacity={0.14} />
            <circle cx={-90} cy={-740} r={110} fill="#FFFFFF" opacity={0.1} />
            {it.blossom ? [0, 1, 2, 3, 4, 5, 6, 7].map((j) => <circle key={`f${j}`} cx={-200 + rnd(seed + 7, j) * 400} cy={-860 + rnd(seed + 8, j) * 420} r={14} fill={it.blossom} />) : null}
          </g>
        </g>,
      );
    }
    case 'pine': {
      const cc = tint(col(it.c, '#2E5A44'));
      return g(
        <g>
          <rect x={-18} y={-160} width={36} height={160} fill={tint('#4A3428')} />
          <g transform={`rotate(${sway * 0.6} 0 -160)`}>
            {[0, 1, 2].map((j) => <path key={j} d={`M ${-200 + j * 40} ${-130 - j * 230} L 0 ${-480 - j * 230} L ${200 - j * 40} ${-130 - j * 230} Z`} fill={cc} />)}
            {it.snow ? [0, 1, 2].map((j) => <path key={`s${j}`} d={`M ${-96 + j * 12} ${-310 - j * 230} L 0 ${-480 - j * 230} L ${96 - j * 12} ${-310 - j * 230} Q ${50} ${-330 - j * 230} 20 ${-300 - j * 230} Q -20 ${-340 - j * 230} ${-96 + j * 12} ${-310 - j * 230} Z`} fill="#F2F6FF" />) : null}
            <path d="M 0 -940 L 120 -590 L 0 -620 Z" fill="#000" opacity={0.15} />
          </g>
        </g>,
      );
    }
    case 'bush': {
      const cc = tint(col(it.c, '#456A44'));
      return g(<g>{[[-90, -70, 90], [70, -80, 100], [0, -130, 110]].map(([cx, cy, r], j) => <circle key={j} cx={cx} cy={cy} r={r} fill={cc} />)}<circle cx={60} cy={-70} r={70} fill="#000" opacity={0.12} />{it.flowers ? [0, 1, 2, 3, 4].map((j) => <circle key={`f${j}`} cx={-120 + j * 60} cy={-120 + (j % 2) * 50} r={12} fill={it.flowers} />) : null}</g>);
    }
    case 'flowers':
      return g(<g>{Array.from({ length: 14 }).map((_, j) => <g key={j}><path d={`M ${-200 + j * 30} 0 L ${-200 + j * 30} ${-40 - (j % 3) * 14}`} stroke={tint('#3E6A3A')} strokeWidth={6} /><circle cx={-200 + j * 30} cy={-44 - (j % 3) * 14} r={13} fill={col(it.c ?? ['#F2C94C', '#E26A6A', '#F2F0E6', '#B07AD0'][j % 4], '#F2C94C')} /></g>)}</g>);
    case 'rock':
      return g(<g><path d="M -150 0 Q -160 -90 -60 -130 Q 40 -160 120 -90 Q 170 -40 150 0 Z" fill={tint(col(it.c, '#6A6470'))} /><path d="M 30 -140 Q 130 -100 150 0 L 60 0 Z" fill="#000" opacity={0.15} /></g>);
    case 'log':
      return g(<g><rect x={-220} y={-80} width={440} height={80} rx={40} fill={tint('#6A4A34')} /><ellipse cx={220} cy={-40} rx={30} ry={40} fill={tint('#B08A60')} /></g>);
    case 'bench':
      return g(
        <g>
          <path d="M -200 0 L -190 -90 M 200 0 L 190 -90 M -180 -90 L -170 -170 M 180 -90 L 170 -170" stroke={IRON} strokeWidth={12} />
          <rect x={-220} y={-100} width={440} height={22} rx={6} fill={tint(WOOD)} />
          <rect x={-210} y={-170} width={420} height={20} rx={6} fill={tint(WOOD)} />
          <rect x={-210} y={-140} width={420} height={20} rx={6} fill={tint(mix(WOOD, '#000000', 0.15))} />
        </g>,
        x,
        it.dir,
      );
    case 'lamp': {
      const h = 760;
      if (lit) c.lights.push([x + 70 * k * (it.dir ?? 1), gy - (h - 30) * k, 260 * k]);
      return g(
        <g>
          <rect x={-10} y={-h} width={20} height={h} fill={IRON} />
          <path d={`M 0 ${-h} Q 40 ${-h - 40} 80 ${-h + 10}`} stroke={IRON} strokeWidth={12} fill="none" />
          <path d={`M 50 ${-h + 6} L 110 ${-h + 6} L 96 ${-h + 36} L 64 ${-h + 36} Z`} fill={lit ? '#FFE2B0' : '#B8B4A8'} />
          <rect x={-22} y={-30} width={44} height={30} fill={IRON} />
        </g>,
        x,
        it.dir,
      );
    }
    case 'car': {
      const cc = tint(col(it.c ?? CARS, '#D9534F'));
      const spin = it.v ? t * it.v * 1.2 : 0;
      const fly = !!it.fly;
      const hy = fly ? -(it.h ?? 420) + Math.sin(t / 15 + it.i) * 14 : 0;
      if (lit) c.lights.push([x + 290 * k * (it.dir ?? 1), gy + (hy - 90) * k, 140 * k]);
      if (fly) c.lights.push([x, gy + (hy - 20) * k, 180 * k]);
      return g(
        <g transform={`translate(0 ${hy})`}>
          {fly ? [-190, 190].map((wx) => <ellipse key={`th${wx}`} cx={wx} cy={-40} rx={80} ry={22 + 4 * Math.sin(t / 2 + wx)} fill="#8AE0FF" opacity={0.85} />) : null}
          <path d="M -320 -60 L -320 -130 Q -310 -160 -260 -165 L -170 -170 L -110 -250 Q -90 -270 -50 -270 L 120 -270 Q 160 -270 180 -245 L 240 -170 L 290 -160 Q 330 -150 330 -110 L 330 -60 Z" fill={cc} />
          <path d="M -150 -170 L -100 -240 L -20 -240 L -20 -170 Z M 0 -170 L 0 -240 L 120 -240 Q 140 -240 155 -225 L 200 -170 Z" fill={lit ? '#2E3448' : '#9CC0D8'} />
          <rect x={-320} y={-120} width={650} height={14} fill="#000" opacity={0.15} />
          <rect x={300} y={-140} width={30} height={20} rx={4} fill={lit ? '#FFF2C8' : '#F4E8C0'} />
          {fly ? null : [-190, 190].map((wx) => <g key={wx} transform={`translate(${wx} -55) rotate(${spin})`}><circle r={58} fill="#1E1A22" /><circle r={26} fill="#8A8A94" /><rect x={-4} y={-26} width={8} height={52} fill="#5A5A64" /></g>)}
        </g>,
        x,
        it.dir,
      );
    }
    case 'truck': {
      const cc = tint(col(it.c, '#C9443E'));
      const box = tint(col(it.box, '#E6E0D4'));
      const spin = it.v ? t * it.v * 1.2 : 0;
      if (lit) c.lights.push([x + 520 * k * (it.dir ?? 1), gy - 130 * k, 220 * k]);
      return g(
        <g>
          <rect x={-560} y={-520} width={760} height={440} rx={10} fill={box} />
          <rect x={-560} y={-520} width={760} height={30} fill="#000" opacity={0.08} />
          <path d="M 220 -80 L 220 -400 L 420 -400 L 520 -250 L 540 -80 Z" fill={cc} />
          <path d="M 250 -380 L 400 -380 L 480 -260 L 250 -260 Z" fill={lit ? '#2E3448' : '#9CC0D8'} />
          <rect x={520} y={-200} width={30} height={40} rx={6} fill={lit ? '#FFF2C8' : '#F4E8C0'} />
          <rect x={-560} y={-100} width={1100} height={24} fill="#2A2430" />
          {[-420, -250, 400].map((wx) => <g key={wx} transform={`translate(${wx} -60) rotate(${spin})`}><circle r={64} fill="#1E1A22" /><circle r={28} fill="#8A8A94" /><rect x={-4} y={-28} width={8} height={56} fill="#5A5A64" /></g>)}
        </g>,
        x,
        it.dir,
      );
    }
    case 'house':
    case 'shop': {
      const w = it.k === 'shop' ? 900 : 760;
      const h = it.k === 'shop' ? 640 : 520;
      const cc = tint(col(it.c, it.k === 'shop' ? '#8A6A5A' : '#B07A5A'));
      const roof = tint(col(it.roof, '#5A3A3A'));
      const win = lit ? '#FFC27A' : '#9CC0D8';
      if (lit) c.lights.push([x, gy - h * 0.4 * k, 300 * k]);
      const text = it.text === '' ? c.sign ?? '' : it.text;
      const sw = Math.max(260, String(text ?? '').length * 46);
      const signBox = { x0: x - (sw / 2) * k, y0: gy - (h + 150) * k, x1: x + (sw / 2) * k, y1: gy - (h - 20) * k };
      const showSign = it.k === 'shop' && text && !fitSign(c.view, signBox)[1];
      return g(
        <g>
          <rect x={-w / 2} y={-h} width={w} height={h} fill={cc} />
          {it.k === 'house' ? <path d={`M ${-w / 2 - 50} ${-h} L 0 ${-h - 300} L ${w / 2 + 50} ${-h} Z`} fill={roof} /> : <rect x={-w / 2 - 20} y={-h - 30} width={w + 40} height={40} fill={roof} />}
          <rect x={w / 2 - 120} y={-h} width={120} height={h} fill="#000" opacity={0.12} />
          {it.k === 'house' ? (
            <g>
              <rect x={-60} y={-230} width={120} height={230} fill={tint('#5A3A2E')} />
              {[-250, 250].map((wx) => <g key={wx}><rect x={wx - 80} y={-400} width={160} height={150} fill={win} /><path d={`M ${wx} -400 L ${wx} -250 M ${wx - 80} -325 L ${wx + 80} -325`} stroke={cc} strokeWidth={10} /></g>)}
            </g>
          ) : (
            <g>
              <rect x={-w / 2 + 60} y={-380} width={w - 300} height={300} fill={win} opacity={0.9} />
              <rect x={w / 2 - 200} y={-340} width={120} height={340} fill={tint('#3A2A2E')} />
              {Array.from({ length: 8 }).map((_, j) => <path key={j} d={`M ${-w / 2 + j * (w / 8)} -470 L ${-w / 2 + (j + 1) * (w / 8)} -470 L ${-w / 2 + (j + 1) * (w / 8) + 10} -400 L ${-w / 2 + j * (w / 8) + 10} -400 Z`} fill={j % 2 ? '#F2F0E6' : tint(col(it.awning, '#C9543E'))} />)}
              {showSign ? (
                <g>
                  <rect x={-sw / 2} y={-h - 150} width={sw} height={110} rx={10} fill="#1E2428" />
                  <text x={0} y={-h - 70} textAnchor="middle" fontFamily={FONT.title} fontWeight={800} fontSize={64} fill={lit ? '#FFD9A0' : '#F2F0E6'}>{text}</text>
                </g>
              ) : null}
            </g>
          )}
        </g>,
      );
    }
    case 'fence': {
      const [ua, ub] = Array.isArray(it.u) ? it.u : [it.u - 0.2, it.u + 0.2];
      const xa = xAt(Math.min(ua, ub));
      const xb = xAt(Math.max(ua, ub));
      const cc = tint(col(it.c, '#C8B89A'));
      const step = 110 * k;
      const posts: React.ReactNode[] = [];
      for (let px = xa; px <= xb; px += step) posts.push(<rect key={px} x={px - 7 * k} y={gy - 150 * k} width={14 * k} height={150 * k} fill={cc} />);
      return (
        <g>
          <rect x={xa} y={gy - 120 * k} width={xb - xa} height={12 * k} fill={cc} />
          <rect x={xa} y={gy - 60 * k} width={xb - xa} height={12 * k} fill={cc} />
          {posts}
        </g>
      );
    }
    case 'swing':
      return g(
        <g>
          <path d="M -300 0 L -250 -420 L -200 0 M 300 0 L 250 -420 L 200 0 M -250 -420 L 250 -420" stroke={tint('#C9543E')} strokeWidth={18} fill="none" strokeLinejoin="round" />
          {[-110, 110].map((sx, j) => {
            const a = Math.sin(t / 14 + j * 2) * (j ? 12 : 4);
            return <g key={sx} transform={`rotate(${a} ${sx} -420)`}><path d={`M ${sx - 40} -420 L ${sx - 40} -120 M ${sx + 40} -420 L ${sx + 40} -120`} stroke={IRON} strokeWidth={4} /><rect x={sx - 52} y={-124} width={104} height={16} rx={4} fill={tint('#E9C46A')} /></g>;
          })}
        </g>,
      );
    case 'slide':
      return g(
        <g>
          <path d="M -260 0 L -260 -380 M -180 0 L -180 -380" stroke={tint('#4A7AA0')} strokeWidth={14} />
          {[0, 1, 2, 3, 4].map((j) => <rect key={j} x={-260} y={-60 - j * 70} width={80} height={8} fill={tint('#4A7AA0')} />)}
          <rect x={-280} y={-400} width={140} height={24} fill={tint('#E9C46A')} />
          <path d="M -150 -390 Q 60 -360 140 -60 Q 160 0 260 -10 L 260 -40 Q 180 -40 170 -80 Q 90 -380 -150 -420 Z" fill={tint('#D9534F')} />
        </g>,
        x,
        it.dir,
      );
    case 'hoop':
      return g(
        <g>
          <rect x={-12} y={-700} width={24} height={700} fill={IRON} />
          <rect x={-110} y={-820} width={220} height={150} fill="#F2F0E6" stroke={IRON} strokeWidth={6} />
          <rect x={-40} y={-760} width={80} height={60} fill="none" stroke="#D9534F" strokeWidth={6} />
          <ellipse cx={0} cy={-690} rx={60} ry={14} fill="none" stroke="#E2703A" strokeWidth={8} />
          <path d="M -55 -688 L -35 -620 M 0 -676 L 0 -616 M 55 -688 L 35 -620 M -35 -620 L 35 -620" stroke="#F2F0E6" strokeWidth={3} />
        </g>,
      );
    case 'goal':
      return g(
        <g>
          <path d="M -380 0 L -380 -300 L 380 -300 L 380 0" stroke="#F2F0E6" strokeWidth={14} fill="none" />
          {Array.from({ length: 13 }).map((_, j) => <path key={j} d={`M ${-380 + j * 63} -300 L ${-340 + j * 57} -40`} stroke="#F2F0E6" strokeWidth={2} opacity={0.5} />)}
          {Array.from({ length: 5 }).map((_, j) => <path key={`h${j}`} d={`M -380 ${-300 + j * 60} L 380 ${-300 + j * 60}`} stroke="#F2F0E6" strokeWidth={2} opacity={0.4} />)}
        </g>,
      );
    case 'parasol': {
      const cc = col(it.c ?? ['#D9534F', '#4A7AA0', '#E9C46A', '#4A9A7A'], '#D9534F');
      return g(
        <g>
          <path d="M 0 0 L -30 -420" stroke="#E6E0D4" strokeWidth={10} />
          <g transform="rotate(-6 -30 -420)">
            <path d="M -300 -380 Q -30 -560 240 -380 Z" fill={tint(cc)} />
            {[-1, 1].map((s) => <path key={s} d={`M ${-30 + s * 90} -380 Q -30 -560 ${-30 + s * 30} -380 Z`} fill="#F2F0E6" />)}
          </g>
        </g>,
      );
    }
    case 'towel': {
      const cc = col(it.c ?? ['#E26A6A', '#4A7AA0', '#E9C46A'], '#E26A6A');
      return g(<g><path d="M -200 -6 L 160 -6 L 220 -40 L -140 -40 Z" fill={tint(cc)} />{[0, 1, 2].map((j) => <path key={j} d={`M ${-140 + j * 110} -6 L ${-100 + j * 110} -6 L ${-60 + j * 110 + 20} -40 L ${-100 + j * 110 + 20} -40 Z`} fill="#F2F0E6" opacity={0.8} />)}</g>);
    }
    case 'sandcastle':
      return g(<g fill={tint('#D8B878')}><rect x={-120} y={-110} width={240} height={110} /><rect x={-60} y={-200} width={120} height={90} />{[-120, -60, 0, 60].map((cx) => <rect key={cx} x={cx} y={-130} width={30} height={22} />)}<path d="M 0 -200 L 0 -260 L 40 -245 L 0 -232" stroke={IRON} strokeWidth={4} fill="#D9534F" /></g>);
    case 'ball':
      return g(<g><circle cx={0} cy={-50} r={50} fill={tint(col(it.c, '#F2F0E6'))} /><path d="M -50 -50 Q 0 -20 50 -50 M 0 -100 Q -24 -50 0 0" stroke="#D9534F" strokeWidth={6} fill="none" /></g>);
    case 'lifeguard':
      return g(<g><path d="M -120 0 L -80 -360 M 120 0 L 80 -360 M -110 -120 L 110 -120" stroke={tint('#F2F0E6')} strokeWidth={14} /><rect x={-120} y={-460} width={240} height={110} fill={tint('#D9534F')} /><path d="M -150 -460 L 0 -560 L 150 -460 Z" fill={tint('#F2F0E6')} /></g>);
    case 'boat':
      return g(<g><path d="M -260 -60 L 260 -60 L 200 0 L -200 0 Z" fill={tint(col(it.c, '#F2F0E6'))} /><path d="M 0 -60 L 0 -420" stroke={IRON} strokeWidth={8} /><path d="M 10 -410 L 200 -90 L 10 -90 Z" fill={tint('#F2F0E6')} /></g>, x + Math.sin(t / 40) * 30);
    case 'barn':
      return g(
        <g>
          <path d="M -380 0 L -380 -420 L -260 -580 L 260 -580 L 380 -420 L 380 0 Z" fill={tint(col(it.c, '#A8402E'))} />
          <path d="M -400 -410 L -270 -600 L 270 -600 L 400 -410" stroke={tint('#F2F0E6')} strokeWidth={22} fill="none" />
          <rect x={-130} y={-300} width={260} height={300} fill={tint('#7A2A20')} stroke={tint('#F2F0E6')} strokeWidth={14} />
          <path d="M -130 -300 L 130 0 M 130 -300 L -130 0" stroke={tint('#F2F0E6')} strokeWidth={14} />
          <rect x={-60} y={-500} width={120} height={90} fill={lit ? '#FFC27A' : tint('#3A1A16')} stroke={tint('#F2F0E6')} strokeWidth={10} />
        </g>,
      );
    case 'silo':
      return g(<g><rect x={-110} y={-800} width={220} height={800} fill={tint('#B8B4AC')} /><path d="M -110 -800 Q 0 -920 110 -800 Z" fill={tint('#8A8A94')} />{[1, 2, 3, 4, 5].map((j) => <rect key={j} x={-110} y={-800 + j * 140} width={220} height={6} fill="#000" opacity={0.15} />)}<rect x={40} y={-800} width={70} height={800} fill="#000" opacity={0.12} /></g>);
    case 'hay':
      return g(<g><ellipse cx={0} cy={-110} rx={150} ry={110} fill={tint('#D8B060')} /><ellipse cx={-90} cy={-110} rx={60} ry={100} fill={tint('#C09A48')} /><path d="M -90 -150 Q -60 -110 -90 -70 Q -120 -110 -90 -150" stroke={tint('#A07E38')} strokeWidth={6} fill="none" /></g>);
    case 'tractor':
      return g(
        <g>
          <rect x={-200} y={-260} width={300} height={140} rx={10} fill={tint(col(it.c, '#4A9A4A'))} />
          <path d="M -10 -260 L -10 -420 L 140 -420 L 140 -200" stroke={IRON} strokeWidth={14} fill="none" />
          <rect x={-200} y={-420} width={10} height={40} fill="none" />
          <rect x={60} y={-330} width={120} height={150} fill={tint(col(it.c, '#4A9A4A'))} />
          <circle cx={130} cy={-120} r={120} fill="#1E1A22" /><circle cx={130} cy={-120} r={50} fill={tint('#E9C46A')} />
          <circle cx={-160} cy={-70} r={70} fill="#1E1A22" /><circle cx={-160} cy={-70} r={30} fill={tint('#E9C46A')} />
          <rect x={-180} y={-330} width={20} height={70} fill={IRON} />
        </g>,
        x,
        it.dir,
      );
    case 'cone':
      return g(<g><path d="M -30 -10 L -8 -110 L 8 -110 L 30 -10 Z" fill="#F07A2A" /><rect x={-22} y={-70} width={44} height={14} fill="#F2F0E6" /><rect x={-44} y={-12} width={88} height={12} fill="#F07A2A" /></g>);
    case 'hydrant':
      return g(<g fill={tint('#C9443E')}><rect x={-30} y={-120} width={60} height={120} rx={8} /><path d="M -36 -120 Q 0 -170 36 -120 Z" /><rect x={-56} y={-90} width={112} height={26} rx={8} /></g>);
    case 'bin':
      return g(<g><path d="M -50 0 L -60 -150 L 60 -150 L 50 0 Z" fill={tint(col(it.c, '#3E5A4A'))} /><rect x={-66} y={-166} width={132} height={20} rx={6} fill={tint('#2E4438')} /></g>);
    case 'mailbox':
      return g(<g><rect x={-10} y={-140} width={20} height={140} fill={IRON} /><path d="M -60 -140 L -60 -210 Q 0 -260 60 -210 L 60 -140 Z" fill={tint(col(it.c, '#3E5A8A'))} /></g>);
    case 'trafficlight': {
      const ph = Math.floor((t + it.i * 60) / 150) % 3;
      const cols = ['#E2443E', '#E9C46A', '#4AC07A'];
      if (lit) c.lights.push([x, gy - (780 - 2 * 60 - ph * 0) * k, 90 * k]);
      return g(<g><rect x={-12} y={-620} width={24} height={620} fill={IRON} /><rect x={-50} y={-840} width={100} height={240} rx={14} fill={IRON} />{[0, 1, 2].map((j) => <circle key={j} cx={0} cy={-800 + j * 76} r={28} fill={ph === j ? cols[j] : '#3A3440'} />)}</g>);
    }
    case 'busstop':
      return g(
        <g>
          <path d="M -260 0 L -260 -460 M 260 0 L 260 -460" stroke={IRON} strokeWidth={14} />
          <rect x={-290} y={-490} width={580} height={40} fill={tint('#3E5A8A')} />
          <rect x={-250} y={-440} width={500} height={330} fill="#9CC0D8" opacity={0.3} />
          <rect x={-200} y={-120} width={400} height={20} fill={tint(WOOD)} />
          <rect x={320} y={-700} width={12} height={700} fill={IRON} />
          <circle cx={326} cy={-700} r={60} fill={tint('#3E5A8A')} />
          <text x={326} y={-684} textAnchor="middle" fontFamily={FONT.title} fontWeight={800} fontSize={46} fill="#F2F0E6">BUS</text>
        </g>,
      );
    case 'sign': {
      const text = it.text === '' || it.text === undefined ? c.sign ?? '' : it.text;
      if (!text) return null;
      const sw = Math.max(240, String(text).length * 40);
      const hide = fitSign(c.view, { x0: x - (sw / 2) * k, y0: gy - 420 * k, x1: x + (sw / 2) * k, y1: gy - 290 * k })[1];
      if (hide) return null;
      return g(
        <g>
          <path d={`M ${-sw / 2 + 40} 0 L ${-sw / 2 + 40} -300 M ${sw / 2 - 40} 0 L ${sw / 2 - 40} -300`} stroke={tint(WOOD)} strokeWidth={18} />
          <rect x={-sw / 2} y={-420} width={sw} height={130} rx={12} fill={tint(col(it.c, '#2E5A44'))} stroke={tint('#F2F0E6')} strokeWidth={6} />
          <text x={0} y={-332} textAnchor="middle" fontFamily={FONT.title} fontWeight={800} fontSize={58} fill="#F2F0E6">{text}</text>
        </g>,
      );
    }
    case 'tent':
      return g(<g><path d="M -300 0 L 0 -360 L 300 0 Z" fill={tint(col(it.c, '#E2703A'))} /><path d="M 0 -360 L 300 0 L 120 0 Z" fill="#000" opacity={0.18} /><path d="M -60 0 L 0 -200 L 60 0 Z" fill={tint('#3A2420')} /></g>, x, it.dir);
    case 'campfire': {
      c.lights.push([x, gy - 80 * k, 520 * k]);
      const fl = 1 + 0.12 * Math.sin(t / 2.3) + 0.08 * Math.sin(t / 1.3);
      return g(
        <g>
          <path d="M -120 -10 L 120 -50 M -120 -50 L 120 -10" stroke={tint('#5A3A28')} strokeWidth={30} strokeLinecap="round" />
          <g transform={`scale(1 ${fl})`}>
            <path d="M -70 -30 Q -80 -140 0 -230 Q 20 -150 60 -170 Q 90 -100 70 -30 Z" fill="#F07A2A" />
            <path d="M -35 -30 Q -40 -110 10 -160 Q 20 -100 40 -110 Q 50 -60 35 -30 Z" fill="#FFD96A" />
          </g>
        </g>,
      );
    }
    case 'cactus': {
      const cc = tint(col(it.c, '#4A8A5A'));
      const arm = (s: number, h: number) => <path d={`M ${s * 40} ${-h} L ${s * 110} ${-h} Q ${s * 140} ${-h} ${s * 140} ${-h - 30} L ${s * 140} ${-h - 150}`} stroke={cc} strokeWidth={56} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
      return g(
        <g>
          {arm(-1, 220)}
          {arm(1, 300)}
          <rect x={-45} y={-520} width={90} height={520} rx={45} fill={cc} />
          {[-20, 0, 20].map((lx) => <path key={lx} d={`M ${lx} -500 L ${lx} -10`} stroke="#000" strokeWidth={4} opacity={0.12} />)}
          <rect x={10} y={-520} width={35} height={520} rx={17} fill="#000" opacity={0.12} />
        </g>,
      );
    }
    case 'palm': {
      const cc = tint(col(it.c, '#3E8A4A'));
      const lean = (it.lean ?? 1) * 90;
      const tx = lean;
      const ty = -640;
      return g(
        <g>
          <path d={`M -30 0 Q ${lean * 0.2} -320 ${tx - 18} ${ty} L ${tx + 18} ${ty} Q ${lean * 0.2 + 40} -320 30 0 Z`} fill={tint('#8A6A48')} />
          {[0.2, 0.4, 0.6, 0.8].map((q) => <path key={q} d={`M ${-28 + lean * q * 0.6} ${-640 * q} l 50 6`} stroke={tint('#6A4E34')} strokeWidth={6} />)}
          <g transform={`rotate(${sway} ${tx} ${ty})`}>
            {[-160, -110, -60, -10, 40, 200, 160].map((a, j) => (
              <path key={j} d={`M ${tx} ${ty} q ${Math.cos((a * Math.PI) / 180) * 160} ${Math.sin((a * Math.PI) / 180) * 160 - 70} ${Math.cos((a * Math.PI) / 180) * 300} ${Math.sin((a * Math.PI) / 180) * 300 + 40} q ${-Math.cos((a * Math.PI) / 180) * 120} -30 ${-Math.cos((a * Math.PI) / 180) * 300} ${-Math.sin((a * Math.PI) / 180) * 300 - 40} Z`} fill={j % 2 ? cc : mix(cc, '#000000', 0.15)} />
            ))}
            <circle cx={tx - 14} cy={ty + 20} r={20} fill={tint('#6A4A30')} /><circle cx={tx + 16} cy={ty + 24} r={20} fill={tint('#5A3E28')} />
          </g>
        </g>,
        x,
        it.dir,
      );
    }
    case 'tumbleweed': {
      const roll = it.v ? t * it.v * 3 : 0;
      return g(
        <g transform={`translate(0 ${-90 - Math.abs(Math.sin(t / 8)) * 30}) rotate(${roll})`}>
          {Array.from({ length: 9 }).map((_, j) => <ellipse key={j} cx={0} cy={0} rx={90} ry={40 + j * 5} transform={`rotate(${j * 40})`} fill="none" stroke={tint('#A08458')} strokeWidth={6} />)}
        </g>,
      );
    }
    case 'snowman':
      return g(
        <g>
          <circle cx={0} cy={-110} r={110} fill="#F2F6FF" />
          <circle cx={0} cy={-280} r={80} fill="#F2F6FF" />
          <circle cx={0} cy={-410} r={60} fill="#F2F6FF" />
          <circle cx={30} cy={-110} r={100} fill="#9AB0D8" opacity={0.25} />
          <path d="M -70 -290 L -190 -360 M 70 -290 L 190 -350" stroke={tint('#5A3E28')} strokeWidth={10} strokeLinecap="round" />
          <path d="M 0 -405 L 60 -398 L 0 -390 Z" fill="#F07A2A" />
          <circle cx={-20} cy={-428} r={7} fill="#1D2033" /><circle cx={20} cy={-428} r={7} fill="#1D2033" />
          {[-300, -260, -220].map((by) => <circle key={by} cx={0} cy={by} r={8} fill="#1D2033" />)}
          <rect x={-55} y={-480} width={110} height={14} fill="#1D2033" /><rect x={-38} y={-560} width={76} height={84} fill="#1D2033" />
          <path d="M -60 -350 Q 0 -330 60 -350 L 60 -335 Q 0 -315 -60 -335 Z" fill={tint(col(it.c, '#C9443E'))} />
        </g>,
      );
    case 'cabin': {
      if (time !== 'day') c.lights.push([x, gy - 220 * k, 280 * k]);
      return g(
        <g>
          <rect x={-340} y={-420} width={680} height={420} fill={tint('#7A5038')} />
          {Array.from({ length: 9 }).map((_, j) => <rect key={j} x={-340} y={-420 + j * 47} width={680} height={6} fill="#000" opacity={0.18} />)}
          <path d="M -400 -400 L 0 -680 L 400 -400 Z" fill={tint('#5A3A2E')} />
          {it.snow ? <path d="M -410 -398 L 0 -690 L 410 -398 L 380 -380 Q 200 -440 0 -620 Q -200 -440 -380 -380 Z" fill="#F2F6FF" /> : null}
          <rect x={160} y={-660} width={70} height={160} fill={tint('#6A5A5A')} />
          {Array.from({ length: 4 }).map((_, j) => {
            const q = (t / 90 + j / 4) % 1;
            return <circle key={`s${j}`} cx={195 + q * 80} cy={-680 - q * 260} r={20 + q * 50} fill="#C8C8D8" opacity={0.4 * (1 - q)} />;
          })}
          <rect x={-60} y={-230} width={120} height={230} fill={tint('#4A3024')} />
          {[-220, 220].map((wx) => <rect key={wx} x={wx - 70} y={-320} width={140} height={110} fill={time === 'day' ? '#9CC0D8' : '#FFC27A'} stroke={tint('#4A3024')} strokeWidth={10} />)}
        </g>,
      );
    }
    case 'sled':
      return g(<g><rect x={-150} y={-70} width={300} height={24} rx={6} fill={tint(col(it.c, '#C9443E'))} /><path d="M -150 -20 L 150 -20 Q 200 -20 200 -60" stroke={IRON} strokeWidth={8} fill="none" /><path d="M -110 -46 L -110 -20 M 110 -46 L 110 -20" stroke={IRON} strokeWidth={8} /></g>, x, it.dir);
    case 'flag': {
      const wv = Math.sin(t / 6) * 14;
      return g(<g><rect x={-6} y={-460} width={12} height={460} fill={IRON} /><path d={`M 6 -460 Q 90 ${-480 + wv} 180 -450 L 180 -350 Q 90 ${-380 + wv} 6 -360 Z`} fill={col(it.c, '#D9534F')} /></g>);
    }
    case 'fern': {
      const cc = tint(col(it.c, '#3E7A44'));
      return g(
        <g transform={`rotate(${sway * 1.5} 0 0)`}>
          {[-70, -40, -12, 15, 45, 72].map((a, j) => (
            <path key={j} d={`M 0 0 Q ${Math.sin((a * Math.PI) / 180) * 160} ${-Math.cos((a * Math.PI) / 180) * 160 - 60} ${Math.sin((a * Math.PI) / 180) * 340} ${-Math.cos((a * Math.PI) / 180) * 340} Q ${Math.sin((a * Math.PI) / 180) * 140 + 30} ${-Math.cos((a * Math.PI) / 180) * 140} 0 0 Z`} fill={j % 2 ? cc : mix(cc, '#000000', 0.18)} />
          ))}
        </g>,
      );
    }
    case 'vines': {
      // hanging from above the frame: u across, `h` how far down (screen px)
      const cc = tint(col(it.c, '#2E6A3A'));
      const len = it.h ?? 320;
      return (
        <g>
          {[0, 1, 2].map((j) => {
            const vx = x + (j - 1) * 70;
            const sw = Math.sin(t / 26 + j + it.i) * 12;
            const l = len * (0.7 + 0.3 * rnd(seed + 50, j + it.i));
            return (
              <g key={j}>
                <path d={`M ${vx} -420 Q ${vx + sw} ${(l - 420) / 2} ${vx + sw * 1.5} ${l}`} stroke={cc} strokeWidth={10} fill="none" />
                {Array.from({ length: 9 }).map((_, n) => {
                  const ly = -380 + ((l + 380) * (n + 1)) / 10;
                  return <ellipse key={n} cx={vx + sw * (n / 8) + (n % 2 ? 18 : -18)} cy={ly} rx={28} ry={13} fill={cc} transform={`rotate(${n % 2 ? 30 : -30} ${vx + sw * (n / 8)} ${ly})`} />;
                })}
              </g>
            );
          })}
        </g>
      );
    }
    case 'coral': {
      const cc = col(it.c ?? ['#F07A8A', '#F2A65A', '#B07AD0', '#E9C46A'], '#F07A8A');
      const br = (a: number, l: number, j: number): React.ReactNode => (
        <g key={j} transform={`rotate(${a})`}>
          <path d={`M 0 0 L 0 ${-l}`} stroke={cc} strokeWidth={30} strokeLinecap="round" />
          {l > 110 ? [br(-30, l * 0.6, j * 3 + 1), br(28, l * 0.55, j * 3 + 2)].map((n, q) => <g key={q} transform={`translate(0 ${-l})`}>{n}</g>) : null}
        </g>
      );
      return g(<g>{br(-12, 220, 1)}{br(20, 180, 2)}</g>);
    }
    case 'seaweed': {
      const cc = tint(col(it.c, '#3E9A6A'));
      return g(
        <g>
          {[-50, 0, 50].map((sx, j) => {
            const w = (n: number) => Math.sin(t / 14 + j + n) * 30;
            return <path key={j} d={`M ${sx} 0 Q ${sx + w(0)} -120 ${sx + w(1) * 0.5} -240 Q ${sx + w(2)} -360 ${sx + w(3)} ${-420 - j * 40}`} stroke={cc} strokeWidth={22} fill="none" strokeLinecap="round" />;
          })}
        </g>,
      );
    }
    case 'fish': {
      const v = (it.v ?? 1.5) * (it.dir ?? 1);
      const fx = ((((xAt(u0) + t * v * 2 + 420) % 2900) + 2900) % 2900) - 420;
      const fy = gy - (it.h ?? 300) * k + Math.sin(t / 12 + it.i) * 12 * k;
      const cc = col(it.c ?? ['#F2A65A', '#E9C46A', '#5AB0D8', '#F07A8A'], '#F2A65A');
      const n = it.n ?? 1;
      return (
        <g>
          {Array.from({ length: n }).map((_, j) => (
            <g key={j} transform={`translate(${fx + j * 70 * k * (v < 0 ? 1 : -1)} ${fy + (j % 2) * 40 * k}) scale(${(v < 0 ? -1 : 1) * k} ${k})`}>
              <path d={`M 60 0 Q 0 -50 -60 0 Q 0 50 60 0 Z`} fill={cc} />
              <path d={`M -55 0 L -100 ${-34 + Math.sin(t / 3 + j) * 8} L -100 ${34 + Math.sin(t / 3 + j) * 8} Z`} fill={cc} />
              <circle cx={30} cy={-8} r={7} fill="#1D2033" />
              <path d="M 0 -30 Q 6 0 0 30" stroke="#000" strokeWidth={4} opacity={0.15} fill="none" />
            </g>
          ))}
        </g>
      );
    }
    case 'shell':
      return g(<g><path d="M -60 0 Q -70 -90 0 -100 Q 70 -90 60 0 Z" fill={tint(col(it.c, '#F2C8B0'))} />{[-40, -20, 0, 20, 40].map((sx) => <path key={sx} d={`M 0 -4 L ${sx} -90`} stroke="#B08070" strokeWidth={4} />)}</g>);
    case 'chest': {
      c.lights.push([x, gy - 120 * k, 220 * k]);
      return g(<g><rect x={-130} y={-140} width={260} height={140} fill={tint('#7A4A2E')} /><path d="M -130 -140 Q 0 -230 130 -140 Z" fill={tint('#8A5A38')} /><rect x={-130} y={-150} width={260} height={18} fill="#C9A04A" /><rect x={-16} y={-160} width={32} height={50} fill="#C9A04A" />{[-80, 0, 80].map((cx) => <circle key={cx} cx={cx} cy={-150} r={14} fill="#FFD96A" />)}</g>);
    }
    case 'rocket': {
      const cc = col(it.c, '#E6E0D4');
      const fl = 1 + 0.15 * Math.sin(t / 1.7);
      return g(
        <g>
          {it.fire ? <g transform={`scale(1 ${fl})`}><path d="M -70 -60 Q 0 260 70 -60 Z" fill="#F07A2A" /><path d="M -36 -60 Q 0 140 36 -60 Z" fill="#FFE27A" /></g> : null}
          <path d="M -90 -60 L -190 40 L -190 -160 L -90 -300 Z M 90 -60 L 190 40 L 190 -160 L 90 -300 Z" fill={tint(col(it.fin, '#C9443E'))} />
          <path d="M -90 -60 L -90 -660 Q 0 -900 90 -660 L 90 -60 Z" fill={tint(cc)} />
          <path d="M -70 -720 Q 0 -900 70 -720 Z" fill={tint(col(it.fin, '#C9443E'))} />
          <circle cx={0} cy={-520} r={48} fill={lit ? '#9FD8FF' : '#6AA8D8'} stroke={tint('#8A8A94')} strokeWidth={12} />
          <rect x={40} y={-660} width={50} height={600} fill="#000" opacity={0.12} />
          <rect x={-110} y={-80} width={220} height={30} fill={tint('#5A5A64')} />
        </g>,
      );
    }
    case 'ufo': {
      const hy = -(it.h ?? 500) + Math.sin(t / 14 + it.i) * 20;
      c.lights.push([x, gy + hy * k, 300 * k]);
      return g(
        <g transform={`translate(${Math.sin(t / 30) * 40} ${hy})`}>
          {it.beam ? <path d={`M -90 20 L 90 20 L 240 ${-hy} L -240 ${-hy} Z`} fill="#BFFFE0" opacity={0.18 + 0.06 * Math.sin(t / 5)} /> : null}
          <ellipse cx={0} cy={-40} rx={110} ry={90} fill="#9FE8FF" opacity={0.8} />
          <ellipse cx={0} cy={0} rx={300} ry={70} fill={tint(col(it.c, '#8A90A0'))} />
          <ellipse cx={0} cy={-14} rx={300} ry={44} fill="#FFFFFF" opacity={0.15} />
          {[-210, -105, 0, 105, 210].map((lx, j) => <circle key={lx} cx={lx} cy={20} r={16} fill={Math.floor(t / 6 + j) % 3 === 0 ? '#FFE27A' : '#8AF0C8'} />)}
        </g>,
      );
    }
    case 'rover':
      return g(
        <g>
          {[-160, 0, 160].map((wx) => <g key={wx}><path d={`M ${wx} -60 L ${wx * 0.6} -150`} stroke={IRON} strokeWidth={10} /><circle cx={wx} cy={-50} r={50} fill="#2A2630" /><circle cx={wx} cy={-50} r={18} fill="#8A8A94" /></g>)}
          <rect x={-200} y={-230} width={400} height={90} rx={10} fill={tint(col(it.c, '#E6E0D4'))} />
          <rect x={-240} y={-250} width={480} height={22} fill={tint('#3A4A8A')} />
          <path d="M 120 -250 L 120 -400" stroke={IRON} strokeWidth={10} />
          <rect x={80} y={-440} width={90} height={50} rx={8} fill={tint('#E6E0D4')} /><circle cx={150} cy={-415} r={12} fill="#1D2033" />
        </g>,
        x,
        it.dir,
      );
    case 'crystal': {
      const cc = col(it.c ?? ['#8AE0FF', '#C88AFF', '#8AFFC8', '#FF8AC8'], '#8AE0FF');
      c.lights.push([x, gy - 120 * k, 260 * k]);
      return g(
        <g>
          {[[-60, 200, -14], [10, 300, 4], [70, 170, 20], [-110, 120, -30], [120, 110, 34]].map(([cx, h, a], j) => (
            <g key={j} transform={`rotate(${a} ${cx} 0)`}><path d={`M ${cx - 30} 0 L ${cx - 30} ${-h * 0.8} L ${cx} ${-h} L ${cx + 30} ${-h * 0.8} L ${cx + 30} 0 Z`} fill={cc} opacity={0.85} /><path d={`M ${cx} 0 L ${cx} ${-h} L ${cx + 30} ${-h * 0.8} L ${cx + 30} 0 Z`} fill="#FFFFFF" opacity={0.25} /></g>
          ))}
        </g>,
      );
    }
    case 'mushroom': {
      const cc = col(it.c ?? ['#FF6A8A', '#8AE0FF', '#C88AFF'], '#FF6A8A');
      if (it.glow !== false) c.lights.push([x, gy - 240 * k, 300 * k]);
      return g(
        <g>
          <path d="M -36 0 Q -50 -140 -26 -230 L 26 -230 Q 50 -140 36 0 Z" fill={tint('#E6DCC8')} />
          <path d="M -170 -220 Q -150 -380 0 -390 Q 150 -380 170 -220 Q 0 -250 -170 -220 Z" fill={cc} />
          {[[-80, -300, 22], [40, -330, 16], [100, -270, 18], [-20, -260, 12]].map(([cx, cy, r], j) => <circle key={j} cx={cx} cy={cy} r={r} fill="#FFFFFF" opacity={0.8} />)}
        </g>,
      );
    }
    case 'castle': {
      const st = tint(col(it.c, '#8A8494'));
      const roof = tint(col(it.roof, '#3E4A8A'));
      const win = lit ? '#FFC27A' : '#2A2430';
      if (lit) c.lights.push([x, gy - 300 * k, 500 * k]);
      const tower = (tx: number, w: number, h: number) => (
        <g>
          <rect x={tx - w / 2} y={-h} width={w} height={h} fill={st} />
          <rect x={tx + w / 2 - w * 0.3} y={-h} width={w * 0.3} height={h} fill="#000" opacity={0.12} />
          <path d={`M ${tx - w / 2 - 30} ${-h} L ${tx} ${-h - w * 1.3} L ${tx + w / 2 + 30} ${-h} Z`} fill={roof} />
          <path d={`M ${tx} ${-h - w * 1.3} L ${tx} ${-h - w * 1.3 - 120}`} stroke={IRON} strokeWidth={6} />
          <path d={`M ${tx} ${-h - w * 1.3 - 120} Q ${tx + 50} ${-h - w * 1.3 - 130 + Math.sin(t / 6 + tx) * 10} ${tx + 100} ${-h - w * 1.3 - 110} L ${tx} ${-h - w * 1.3 - 70} Z`} fill={col(it.banner, '#D9534F')} />
          {[0.35, 0.6].map((q) => <rect key={q} x={tx - 18} y={-h * (1 - q) - h * 0.15} width={36} height={60} rx={18} fill={win} />)}
        </g>
      );
      return g(
        <g>
          <rect x={-560} y={-520} width={1120} height={520} fill={st} />
          {Array.from({ length: 14 }).map((_, j) => <rect key={j} x={-560 + j * 80} y={-560} width={44} height={44} fill={st} />)}
          {Array.from({ length: 6 }).map((_, j) => <rect key={`b${j}`} x={-560} y={-460 + j * 76} width={1120} height={4} fill="#000" opacity={0.1} />)}
          <rect x={-260} y={-860} width={520} height={340} fill={st} />
          {Array.from({ length: 7 }).map((_, j) => <rect key={`k${j}`} x={-260 + j * 80} y={-900} width={44} height={44} fill={st} />)}
          {[-140, 0, 140].map((wx) => <rect key={wx} x={wx - 22} y={-780} width={44} height={80} rx={22} fill={win} />)}
          {tower(-600, 220, 820)}
          {tower(600, 220, 820)}
          <path d="M -150 0 L -150 -260 Q 0 -400 150 -260 L 150 0 Z" fill={tint('#2A2026')} />
          {Array.from({ length: 6 }).map((_, j) => <path key={`g${j}`} d={`M ${-125 + j * 50} -300 L ${-125 + j * 50} 0`} stroke={IRON} strokeWidth={8} opacity={0.8} />)}
        </g>,
      );
    }
    case 'dragon': {
      const v = (it.v ?? 1.6) * (it.dir ?? 1);
      const dx = ((((xAt(u0) + t * v * 2 + 420) % 2900) + 2900) % 2900) - 420;
      const dy = gy - (it.h ?? 900) * k + Math.sin(t / 16) * 30 * k;
      const flap = Math.sin(t / 4) * 34;
      const cc = col(it.c, '#4A9A5A');
      return (
        <g transform={`translate(${dx} ${dy}) scale(${(v < 0 ? -1 : 1) * k} ${k})`}>
          <path d={`M -40 -20 L -120 ${-200 - flap * 3} L 60 -40 Z`} fill={mix(cc, '#000000', 0.25)} />
          <path d="M -260 10 Q -380 -30 -440 40 Q -360 0 -260 40 Z" fill={cc} />
          <ellipse cx={-60} cy={10} rx={220} ry={60} fill={cc} />
          <path d="M 120 -10 Q 200 -80 260 -70 L 290 -40 Q 220 -30 160 30 Z" fill={cc} />
          <path d="M 250 -90 L 320 -60 L 250 -40 Z" fill={cc} />
          <circle cx={270} cy={-72} r={8} fill="#FFE27A" />
          <path d={`M -20 -20 L 40 ${-260 - flap * 4} L 160 -30 Z`} fill={mix(cc, '#FFFFFF', 0.1)} />
          {it.fire ? <path d="M 315 -60 Q 420 -80 520 -40 Q 420 -30 315 -50 Z" fill="#F07A2A" opacity={0.6 + 0.4 * Math.sin(t / 2)} /> : null}
        </g>
      );
    }
    case 'dino': {
      const v = (it.v ?? 0.4) * (it.dir ?? 1);
      const dx = it.v === 0 ? x : ((((xAt(u0) + t * v * 2 + 420) % 2900) + 2900) % 2900) - 420;
      const cc = tint(col(it.c, '#6A8A5A'));
      const step = Math.sin(t / 8);
      const leg = (lx: number, ph: number) => <rect x={lx - 30} y={-220} width={60} height={220} rx={24} fill={mix(cc, '#000000', ph ? 0.15 : 0)} transform={`rotate(${step * 10 * (ph ? 1 : -1)} ${lx} -220)`} />;
      return g(
        <g>
          {leg(-130, 1)}
          {leg(150, 0)}
          <path d="M -200 -250 Q -500 -230 -640 -120 Q -470 -190 -200 -180 Z" fill={cc} />
          <ellipse cx={0} cy={-260} rx={260} ry={130} fill={cc} />
          <path d={`M 180 -310 Q 300 -500 330 ${-760 + step * 6} L 400 ${-750 + step * 6} Q 360 -480 230 -210 Z`} fill={cc} />
          <ellipse cx={380} cy={-770 + step * 6} rx={70} ry={40} fill={cc} />
          <circle cx={400} cy={-780 + step * 6} r={8} fill="#1D2033" />
          {leg(-80, 0)}
          {leg(200, 1)}
          {[-120, -40, 40, 120].map((sx) => <circle key={sx} cx={sx} cy={-300} r={16} fill={mix(cc, '#FFFFFF', 0.15)} />)}
        </g>,
        dx,
        v < 0 ? -1 : 1,
      );
    }
    case 'cave':
      return g(
        <g>
          <path d="M -560 0 Q -540 -420 -200 -560 Q 100 -640 380 -480 Q 600 -320 560 0 Z" fill={tint(col(it.c, '#6A6070'))} />
          <path d="M -220 0 Q -230 -300 0 -340 Q 220 -300 220 0 Z" fill="#120E16" />
          <path d="M 200 -520 Q 480 -380 560 0 L 420 0 Q 420 -300 200 -520 Z" fill="#000" opacity={0.15} />
        </g>,
      );
    case 'torch': {
      c.lights.push([x, gy - 330 * k, 300 * k]);
      const fl = 1 + 0.15 * Math.sin(t / 2.1) + 0.08 * Math.sin(t / 1.1);
      return g(<g><rect x={-10} y={-300} width={20} height={300} fill={tint(WOOD)} /><rect x={-22} y={-320} width={44} height={30} fill={IRON} /><g transform={`translate(0 -320) scale(1 ${fl})`}><path d="M -26 0 Q -30 -60 0 -110 Q 30 -60 26 0 Z" fill="#F07A2A" /><path d="M -12 0 Q -14 -40 0 -66 Q 14 -40 12 0 Z" fill="#FFE27A" /></g></g>);
    }
    // ---------------------------------------------------------------- hero objects: the thing a line is about, big
    case 'sportscar': {
      // a low wedge supercar (any brand: the script's word goes in the captions, not on the car)
      const cc = tint(col(it.c, '#F2B92E'));
      const dk = mix(cc, '#000000', 0.3);
      const spin = it.v ? t * it.v * 1.2 : 0;
      if (lit) c.lights.push([x + 470 * k * (it.dir ?? 1), gy - 110 * k, 180 * k]);
      return g(
        <g>
          <path d="M -480 -70 L -490 -150 L -400 -175 L -170 -200 L -60 -285 Q 40 -300 140 -280 L 300 -205 L 470 -165 L 500 -120 L 490 -70 Z" fill={cc} />
          <path d="M -150 -205 L -55 -275 Q 40 -290 130 -272 L 250 -210 Z" fill={lit ? '#202838' : '#2A3448'} />
          <path d="M -40 -270 Q 50 -282 120 -266 L 200 -222 L 30 -222 Z" fill="#9CC0D8" opacity={0.35} />
          <path d="M -470 -150 L 480 -130" stroke="#FFFFFF" strokeWidth={6} opacity={0.35} />
          <path d="M -160 -150 L -60 -150 L -100 -110 L -170 -110 Z" fill={dk} />
          <path d="M 380 -170 L 470 -150 L 465 -138 L 375 -150 Z" fill={lit ? '#FFF2C8' : '#F4E8C0'} />
          <rect x={-490} y={-150} width={30} height={20} fill="#E2443E" />
          <rect x={-480} y={-90} width={970} height={22} fill="#141018" opacity={0.6} />
          {[-300, 300].map((wx) => (
            <g key={wx}>
              <path d={`M ${wx - 115} -70 A 115 115 0 0 1 ${wx + 115} -70 Z`} fill={dk} />
              <g transform={`translate(${wx} -62) rotate(${spin})`}>
                <circle r={88} fill="#141018" />
                <circle r={56} fill="#8A8A94" />
                {[0, 72, 144, 216, 288].map((a) => <rect key={a} x={-6} y={-54} width={12} height={54} fill="#5A5A64" transform={`rotate(${a})`} />)}
                <circle r={14} fill="#2A2430" />
              </g>
            </g>
          ))}
        </g>,
        x,
        it.dir,
      );
    }
    case 'jet': {
      // a private jet on its wheels, door open with the steps down (fly: true lifts it off, no steps)
      const cc = tint(col(it.c, '#F2F0EA'));
      const stripe = tint(col(it.stripe, '#2E4A7A'));
      const fly = !!it.fly;
      const lift = fly ? -(it.h ?? 500) + Math.sin(t / 20) * 10 : 0;
      return g(
        <g transform={`translate(${fly ? ((t * 6) % 3000) - 1500 : 0} ${lift})`}>
          {!fly ? <path d="M -700 0 L -690 -150 M 520 0 L 510 -150" stroke={IRON} strokeWidth={14} /> : null}
          {!fly ? [-700, 520].map((wx) => <circle key={wx} cx={wx} cy={-30} r={30} fill="#141018" />) : null}
          <path d="M -1050 -330 L -1180 -620 L -1080 -620 L -860 -360 Z" fill={stripe} />
          <path d="M -1220 -630 L -980 -630 L -1000 -600 L -1210 -600 Z" fill={stripe} />
          <path d="M -1100 -330 Q -1120 -390 -1000 -400 L 650 -400 Q 900 -390 1000 -300 Q 900 -170 650 -160 L -900 -170 Q -1080 -200 -1100 -330 Z" fill={cc} />
          <path d="M -1000 -255 L 950 -265" stroke={stripe} strokeWidth={26} />
          <path d="M 760 -360 Q 860 -350 920 -310 L 790 -310 Z" fill="#2A3448" />
          {Array.from({ length: 8 }).map((_, j) => <ellipse key={j} cx={-560 + j * 140} cy={-320} rx={34} ry={24} fill={lit ? '#FFD9A0' : '#2A3448'} />)}
          <path d="M -300 -190 L 250 -190 L -150 -40 L -420 -40 Z" fill={mix(cc, '#000000', 0.12)} />
          <rect x={-1040} y={-470} width={330} height={110} rx={55} fill={mix(cc, '#000000', 0.08)} />
          <rect x={-1060} y={-445} width={50} height={60} rx={20} fill="#2A2430" />
          {!fly ? (
            <g>
              <rect x={540} y={-390} width={90} height={190} rx={10} fill="#2A2430" />
              <path d="M 540 -200 L 420 0 L 470 0 L 590 -200 Z" fill={tint('#B8B4AC')} />
              {[0.2, 0.4, 0.6, 0.8].map((q) => <path key={q} d={`M ${540 - 120 * q} ${-200 + 200 * q} l 50 0`} stroke={IRON} strokeWidth={6} />)}
            </g>
          ) : null}
        </g>,
        x,
        it.dir,
      );
    }
    case 'helicopter': {
      const cc = tint(col(it.c, '#2E3A5A'));
      const fly = !!it.fly;
      const hy = fly ? -(it.h ?? 600) + Math.sin(t / 14) * 16 : 0;
      const blade = Math.abs(Math.sin(t * 1.3));
      return g(
        <g transform={`translate(0 ${hy})`}>
          {!fly ? <path d="M -260 0 L 220 0 M -200 0 L -180 -70 M 160 0 L 140 -70" stroke={IRON} strokeWidth={12} /> : null}
          <path d="M -120 -200 L -620 -250 L -620 -210 L -120 -150 Z" fill={cc} />
          <path d="M -640 -320 L -590 -320 L -570 -200 L -620 -200 Z" fill={cc} />
          <ellipse cx={30} cy={-190} rx={260} ry={130} fill={cc} />
          <path d="M 90 -300 Q 280 -280 280 -180 L 120 -180 Z" fill="#9CC0D8" opacity={0.8} />
          <rect x={-10} y={-345} width={30} height={40} fill={IRON} />
          <ellipse cx={5} cy={-350} rx={480} ry={14 + 8 * blade} fill={IRON} opacity={0.55} />
          <circle cx={-620} cy={-260} r={60 + 10 * blade} fill="none" stroke={IRON} strokeWidth={6} opacity={0.5} />
        </g>,
        x,
        it.dir,
      );
    }
    case 'yacht': {
      // on the water: give it a d inside a water band
      const cc = tint(col(it.c, '#F4F2EC'));
      const bob = Math.sin(t / 22 + it.i) * 8;
      return g(
        <g transform={`translate(0 ${bob})`}>
          <path d="M -900 -60 L 1000 -60 Q 960 30 860 60 L -780 60 Q -880 20 -900 -60 Z" fill={cc} />
          <path d="M -880 -20 L 980 -20" stroke={tint('#2E4A7A')} strokeWidth={14} />
          <path d="M -700 -60 L -640 -240 L 620 -240 L 780 -60 Z" fill={cc} />
          <path d="M -560 -240 L -500 -380 L 300 -380 L 420 -240 Z" fill={mix(cc, '#000000', 0.05)} />
          <path d="M -380 -380 L -340 -470 L 60 -470 L 120 -380 Z" fill={cc} />
          {[-600, -300, 0, 300].map((wx) => <rect key={wx} x={wx} y={-200} width={220} height={60} rx={20} fill={lit ? '#FFD9A0' : '#2A3448'} />)}
          {[-450, -150, 150].map((wx) => <rect key={`u${wx}`} x={wx} y={-345} width={220} height={50} rx={18} fill={lit ? '#FFD9A0' : '#2A3448'} />)}
          <path d="M -100 -470 L -100 -620" stroke={IRON} strokeWidth={8} />
        </g>,
        x,
        it.dir,
      );
    }
    case 'mansion': {
      const cc = tint(col(it.c, '#E8DCC6'));
      const roof = tint(col(it.roof, '#4A4A5A'));
      const win = lit ? '#FFC27A' : '#9CC0D8';
      if (lit) [-700, 0, 700].forEach((wx) => c.lights.push([x + wx * k, gy - 400 * k, 380 * k]));
      const wing = (wx: number) => (
        <g>
          <rect x={wx - 420} y={-640} width={840} height={640} fill={cc} />
          <path d={`M ${wx - 460} -640 L ${wx - 380} -760 L ${wx + 380} -760 L ${wx + 460} -640 Z`} fill={roof} />
          {[-280, -90, 100, 290].map((dx) => [-540, -300].map((dy) => <rect key={`${dx}${dy}`} x={wx + dx - 50} y={dy} width={100} height={150} fill={win} stroke={mix(cc, '#000000', 0.2)} strokeWidth={10} />))}
        </g>
      );
      return g(
        <g>
          {wing(-720)}
          {wing(720)}
          <rect x={-320} y={-880} width={640} height={880} fill={mix(cc, '#FFFFFF', 0.08)} />
          <path d="M -380 -880 L 0 -1080 L 380 -880 Z" fill={roof} />
          {[-250, -125, 0, 125, 250].map((cx) => <rect key={cx} x={cx - 22} y={-760} width={44} height={760} fill={mix(cc, '#FFFFFF', 0.25)} />)}
          <path d="M -360 -780 L 360 -780 L 360 -740 L -360 -740 Z" fill={mix(cc, '#000000', 0.1)} />
          <path d="M -90 0 L -90 -260 Q 0 -340 90 -260 L 90 0 Z" fill={tint('#4A3024')} />
          <circle cx={0} cy={-930} r={60} fill={win} stroke={mix(cc, '#000000', 0.2)} strokeWidth={10} />
          <rect x={-420} y={-20} width={840} height={20} fill={mix(cc, '#000000', 0.15)} />
          <rect x={-380} y={-40} width={760} height={20} fill={mix(cc, '#000000', 0.08)} />
        </g>,
      );
    }
    case 'hangar': {
      const cc = tint(col(it.c, '#8A8E9A'));
      return g(
        <g>
          <path d="M -900 0 L -900 -380 Q 0 -820 900 -380 L 900 0 Z" fill={cc} />
          {[-600, -300, 0, 300, 600].map((dx) => <path key={dx} d={`M ${dx} 0 L ${dx} ${-380 - (1 - (dx / 900) ** 2) * 340}`} stroke="#000" strokeWidth={6} opacity={0.12} />)}
          <rect x={-560} y={-420} width={1120} height={420} fill={lit ? '#3A3036' : '#2A2430'} />
          <rect x={-560} y={-420} width={1120} height={14} fill={lit ? '#FFD9A0' : '#5A5A64'} opacity={0.8} />
          {it.text ? <text x={0} y={-560} textAnchor="middle" fontFamily={FONT.title} fontWeight={800} fontSize={90} fill="#F2F0E6">{it.text}</text> : null}
        </g>,
      );
    }
    case 'controltower':
      if (lit) c.lights.push([x, gy - 1180 * k, 260 * k]);
      return g(
        <g>
          <path d="M -90 0 L -70 -1000 L 70 -1000 L 90 0 Z" fill={tint('#B8B4AC')} />
          <path d="M -200 -1000 L -240 -1180 L 240 -1180 L 200 -1000 Z" fill={tint('#5A5A64')} />
          <path d="M -220 -1170 L -190 -1040 L 190 -1040 L 220 -1170 Z" fill={lit ? '#9FD8FF' : '#6AA8D8'} opacity={0.9} />
          <rect x={-250} y={-1220} width={500} height={40} fill={tint('#4A4A54')} />
          <circle cx={0} cy={-1250} r={14} fill="#E2443E" opacity={Math.floor(t / 15) % 2 ? 1 : 0.3} />
        </g>,
      );
    case 'fountain': {
      const sp = Math.sin(t / 3) * 6;
      return g(
        <g>
          <ellipse cx={0} cy={-30} rx={330} ry={60} fill={tint('#B8B4AC')} />
          <ellipse cx={0} cy={-40} rx={290} ry={44} fill="#5AA8D8" />
          <rect x={-30} y={-260} width={60} height={220} fill={tint('#B8B4AC')} />
          <ellipse cx={0} cy={-260} rx={110} ry={24} fill={tint('#B8B4AC')} />
          {[-1, -0.4, 0.4, 1].map((s) => <path key={s} d={`M 0 -300 Q ${s * 120} ${-420 + sp} ${s * 220} -60`} stroke="#BFE8FF" strokeWidth={8} fill="none" opacity={0.75} />)}
        </g>,
      );
    }
    case 'pool': {
      // flat on the ground: u is its centre, w its width (in units at that depth)
      const w = it.w ?? 900;
      return g(
        <g>
          <rect x={-w / 2 - 30} y={-14} width={w + 60} height={44} rx={22} fill={tint('#E6E0D4')} transform="scale(1 0.35)" />
          <ellipse cx={0} cy={0} rx={w / 2} ry={70} fill="#4AB0D8" />
          {Array.from({ length: 6 }).map((_, j) => <path key={j} d={`M ${-w / 2 + 80 + j * (w - 160) / 5} ${-10 + (j % 2) * 20} q 30 -10 60 0`} stroke="#FFFFFF" strokeWidth={5} fill="none" opacity={0.3 + 0.3 * Math.sin(t / 8 + j)} />)}
        </g>,
      );
    }
    case 'extra': {
      const walk = it.pose === 'walk' || it.pose === 'run';
      const v = walk ? (it.pose === 'run' ? 2.2 : 1) * (it.dir ?? 1) : 0;
      const xx = walk ? ((((xAt(u0) + t * v * 1.4 + 420) % 2900) + 2900) % 2900) - 420 : x;
      return <Extra x={xx} y={gy} s={k * 0.82} look={extraLook(seed, it.i, it.top)} pose={it.pose ?? 'stand'} t={t} ph={it.i * 1.7} dir={v < 0 ? -1 : 1} prop={it.prop} />;
    }
    default:
      return null;
  }
};

/** Snow falling, rain, ash and embers rising from a volcano, or bubbles under the sea, over the whole set. */
const Weather: React.FC<{ kind?: string; t: number; seed: number }> = ({ kind, t, seed }) => {
  if (!kind) return null;
  const n = kind === 'rain' ? 120 : 70;
  return (
    <g>
      {Array.from({ length: n }).map((_, i) => {
        const z = 0.4 + rnd(seed + 61, i) * 0.8; // nearer flakes are bigger and faster
        const x0 = -400 + rnd(seed + 62, i) * 2720;
        if (kind === 'rain') {
          const y = ((rnd(seed + 63, i) * 1900 + t * 26 * z) % 1900) - 400;
          return <path key={i} d={`M ${x0 + y * 0.12} ${y} l ${-8 * z} ${-44 * z}`} stroke="#BFD0F0" strokeWidth={2.5 * z} opacity={0.5} />;
        }
        if (kind === 'fireflies') {
          const fx = x0 + Math.sin(t / (40 + 20 * z) + i * 2.3) * 120;
          const fy = 300 + rnd(seed + 63, i) * 700 + Math.cos(t / (50 + 15 * z) + i) * 60;
          const on = 0.3 + 0.7 * Math.max(0, Math.sin(t / 9 + i * 1.9));
          return <g key={i}><circle cx={fx} cy={fy} r={12 * z} fill="#D8FF8A" opacity={0.18 * on} /><circle cx={fx} cy={fy} r={3.5 * z} fill="#F2FFB0" opacity={on} /></g>;
        }
        const up = kind === 'ash' || kind === 'bubbles';
        const fall = ((rnd(seed + 63, i) * 1900 + t * (kind === 'snow' ? 2.2 : kind === 'ash' ? 1.6 : 2.6) * z) % 1900);
        const y = up ? 1500 - fall : fall - 400;
        const x = x0 + Math.sin(t / 30 + i) * 40 * z;
        if (kind === 'snow') return <circle key={i} cx={x} cy={y} r={3 + 4 * z} fill="#FFFFFF" opacity={0.75} />;
        if (kind === 'ash') return <circle key={i} cx={x} cy={y} r={2 + 3 * z} fill={i % 3 ? '#5A5058' : '#FF9A4A'} opacity={i % 3 ? 0.5 : 0.85} />;
        return <circle key={i} cx={x} cy={y} r={4 + 8 * z} fill="none" stroke="#DFF6FF" strokeWidth={2} opacity={0.5} />;
      })}
    </g>
  );
};

/** Everything behind the cast: sky, horizon layers, ground, the items up to the cast's depth, and the light of the time of day. */
type Cam = { dx: number; dy: number };
/** Parallax: how far a thing at ground point y follows the camera (1 = stays put on screen, like the sky; 0 = the cast's depth; below 0 = nearer, slides faster). */
const follow = (y: number) => Math.max(-1.2, Math.min(0.9, 1 - kAt(y) / SCENE_S));
const Par: React.FC<{ cam?: Cam; fx: number; fy?: number; children: React.ReactNode }> = ({ cam, fx, fy = 0, children }) =>
  cam && (cam.dx || cam.dy) ? <g transform={`translate(${cam.dx * fx} ${cam.dy * fy})`}>{children}</g> : <>{children}</>;
/** Draw an item now (not later as a component), so the lights it adds are in c.lights before they are drawn; both move with its parallax. */
const drawItem = (it: SItem, c: Ctx, cam?: Cam) => {
  const n0 = c.lights.length;
  const node = Piece({ it, c });
  const fx = follow(yAt(it.d ?? 0.3));
  for (let i = n0; i < c.lights.length; i++) c.lights[i][0] += (cam?.dx ?? 0) * fx;
  return <Par key={it.i} cam={cam} fx={fx}>{node}</Par>;
};

export const SceneSet: React.FC<{ rc: SceneRecipe; t: number; id: string; seed?: number; time?: Time; sign?: string; crowd?: number; view?: View; weather?: string; cam?: Cam }> = ({
  rc, t, id, seed = 1, time, sign, crowd = 1, view, weather, cam,
}) => {
  const tm = sceneTime(rc, time);
  const S = SKY[tm];
  const items = expandScene(rc, seed, crowd);
  const back = items.filter((it) => (it.d ?? 0.3) <= CAST_D + 0.04);
  const c: Ctx = { t, seed, time: tm, lights: [], view, sign };
  const far = back.filter((it) => (it.d ?? 0.3) < 0.18);
  const mid = back.filter((it) => (it.d ?? 0.3) >= 0.18);
  return (
    <g>
      <Par cam={cam} fx={0.92} fy={0.85}><Sky id={id} time={tm} t={t} seed={seed} clouds={rc.clouds ?? 4} planet={rc.planet} full={!rc.ground.length} /></Par>
      {rc.layers.map((L, i, all) => <Par key={i} cam={cam} fx={0.75 - (0.2 * i) / Math.max(1, all.length - 1)} fy={0.5}><Layer L={L} i={i} n={all.length} time={tm} t={t} seed={seed} /></Par>)}
      <Ground bands={rc.ground} time={tm} seed={seed} t={t} uid={id} />
      {far.map((it) => drawItem(it, c, cam))}
      {/* haze over the far distance, in the colour of the horizon */}
      <defs>
        <linearGradient id={`${id}hz`} x1="0" y1={SH - 260} x2="0" y2={SH + 90} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={S.hor} stopOpacity={0} />
          <stop offset="0.7" stopColor={S.hor} stopOpacity={tm === 'night' ? 0.12 : 0.3} />
          <stop offset="1" stopColor={S.hor} stopOpacity={0} />
        </linearGradient>
      </defs>
      <rect x={-420} y={SH - 260} width={2760} height={350} fill={`url(#${id}hz)`} />
      {tm === 'dusk' ? <rect x={-420} y={SH - 2} width={2760} height={4} fill="#FFB46A" opacity={0.35} /> : null}
      {mid.map((it) => drawItem(it, c, cam))}
      {/* the time of day over everything below the sky, then the lamps on top of it */}
      <rect x={-420} y={SH - 200} width={2760} height={1700} fill={S.veil} opacity={S.vo * 0.5} style={{ mixBlendMode: 'multiply' }} />
      {c.lights.map(([lx, ly, r], i) => <Glow key={i} x={lx} y={ly} r={r} o={tm === 'night' ? 0.85 : 0.6} />)}
      <Weather kind={weather === 'none' ? undefined : weather ?? rc.weather ?? (tm === 'under' ? 'bubbles' : undefined)} t={t} seed={seed} />
    </g>
  );
};

/** The items in front of the cast (deeper than where they stand), left out where they would cover someone. */
export const SceneNear: React.FC<{ rc: SceneRecipe; t: number; seed?: number; time?: Time; crowd?: number; xs: number[]; cam?: Cam }> = ({ rc, t, seed = 1, time, crowd = 1, xs, cam }) => {
  const tm = sceneTime(rc, time);
  const c: Ctx = { t, seed, time: tm, lights: [] };
  const lo = xs.length ? Math.min(...xs) - 260 : 960;
  const hi = xs.length ? Math.max(...xs) + 260 : 960;
  const front = expandScene(rc, seed, crowd).filter((it) => {
    if ((it.d ?? 0.3) <= CAST_D + 0.04) return false;
    const x = xAt(Array.isArray(it.u) ? it.u[0] : it.u);
    const half = 300 * kAt(yAt(it.d));
    return x + half < lo || x - half > hi;
  });
  if (!front.length) return null;
  return (
    <g>
      {front.map((it) => drawItem(it, c, cam))}
      {c.lights.map(([lx, ly, r], i) => <Glow key={i} x={lx} y={ly} r={r} o={0.6} />)}
    </g>
  );
};
