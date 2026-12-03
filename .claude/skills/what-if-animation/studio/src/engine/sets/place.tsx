import React from 'react';
import { makeRoom, Box, S3, pts, Room, Pt } from '../room';
import { RoomShell, BackWindow, Pendant, pendantLight, WallLight, FloorPlant, WallFrame, WallClock, FloorShadow, stand } from '../furnish';
import { Glow, LightVeil, Dust, Cone } from '../light';
import { rnd, lerp } from '../anim';
import { FONT } from '../fonts';
import { Kid, KIDS } from './classroom';

// The place generator: an indoor set built from a recipe (data) and a seed. One room geometry for every place, so the
// cameras, the cast placement and the props work the same everywhere; the recipe says what is on the walls, on the
// floor, how it is lit and who is in the background. The seed picks the colour variant, mirrors the layout, and
// drops or swaps the optional pieces, so the same kind of place looks different from one video to the next.
// Recipes live in places.ts; ledger set "place" with opts {kind, seed, night, sign, near, crowd, veil}.

export const PL = makeRoom({ x: 960, y: 470 }, { x0: 440, x1: 1480, y0: 250, y1: 735 }, 3.4);
export const PLACE_W = 0.45; // where the cast stands
export const NEAR_TOP = 0.7; // v of the top of a counter / desk / table in front of the cast

export type Item = { k: string; p?: number; alt?: Item[]; [key: string]: any };
export type Recipe = {
  name: string;
  words: string[]; // the words in a script that mean this place (draft.py reads them from places.json)
  walls: [string, string][]; // [back wall, side walls] colour variants
  floor: 'boards' | 'tiles';
  floorC: string;
  lines: string;
  ceiling?: string;
  veil: number; // how dark the room is between its lights
  near: string; // what stands in front of the cast: counter | desk | table | labbench | checkout | reception | none
  nearItems?: string[];
  amb: string; // ambience clip
  night?: boolean; // always dark outside the windows
  items: Item[];
};
type Light = [number, number, number];
type View = { x0: number; y0: number; x1: number; y1: number };
type Ctx = { R: Room; t: number; seed: number; id: string; night: boolean; lights: Light[]; accent: string; view?: View };
/**
 * Keep a sign whole in the shot: a sign the frame would cut at the top moves down into frame (a film cheat nobody
 * sees across a cut, kept below the chapter header); one cut at the sides by more than half is left out of this shot. Returns [dy, hide].
 */
export const fitSign = (v: View | undefined, b: View): [number, boolean] => {
  if (!v) return [0, false];
  const visW = Math.min(b.x1, v.x1) - Math.max(b.x0, v.x0);
  if (b.y1 <= v.y0 || b.y0 >= v.y1 || visW <= 0) return [0, false]; // fully out of the shot: nothing to fix
  if (visW < (b.x1 - b.x0) * 0.98) return [0, true];
  const top = v.y0 + (110 * (v.y1 - v.y0)) / 1080; // below the chapter header's band (about 110px of screen)
  return [b.y0 < top ? top - b.y0 : 0, false];
};

const SKIN = ['#E8B48A', '#C98E62', '#8E5A3C', '#F0C8A0', '#B07850'];
const HAIR = ['#2A1C18', '#5A3A28', '#1A1418', '#8A5A30', '#3A2420', '#C9925A'];
const TOPS = ['#6A8A9A', '#9A6A5A', '#7A7A4A', '#6A5A8A', '#4A6A5A', '#8A5A6A', '#5A6A8A', '#A08050'];
const BOOK = ['#8A3A34', '#3E5A7A', '#6A7A3A', '#C9A04A', '#5A3A5A', '#2E5A52', '#B0704A', '#D9C6A0'];
const GOODS = ['#D9534F', '#E9C46A', '#4A9A7A', '#4A7AA0', '#F28C6A', '#E6E0D4', '#9A5AA0', '#7AB04A'];

const bx = (R: Room, u: number) => lerp(R.back.x0, R.back.x1, u);
const by = (R: Room, v: number) => lerp(R.back.y0, R.back.y1, v);
const ksc = (R: Room, w: number) => R.s(w) / R.s(0);

// ---------------------------------------------------------------- background people
export type ExtraLook = { skin: string; hair: string; top: string; legs: string; style: number };
export const extraLook = (seed: number, i: number, top?: string): ExtraLook => ({
  skin: SKIN[Math.floor(rnd(seed + 3, i) * SKIN.length)],
  hair: HAIR[Math.floor(rnd(seed + 5, i) * HAIR.length)],
  top: top ?? TOPS[Math.floor(rnd(seed + 7, i) * TOPS.length)],
  legs: ['#2E3446', '#3A3030', '#2A2A32', '#4A4A5A'][Math.floor(rnd(seed + 9, i) * 4)],
  style: Math.floor(rnd(seed + 11, i) * 4),
});

/**
 * A background person in the set's style (a soft rounded body, a round head, dot eyes), smaller and quieter than the
 * cast. (x, y) are the feet (for 'sit', the seat). pose: stand | sit | back (seen from behind) | run | walk | talk.
 */
export const Extra: React.FC<{ x: number; y: number; s: number; look: ExtraLook; pose?: string; t: number; ph?: number; dir?: number; prop?: string }> = ({
  x, y, s, look, pose = 'stand', t, ph = 0, dir = 1, prop,
}) => {
  const run = pose === 'run';
  const walk = pose === 'walk';
  const sit = pose === 'sit';
  const back = pose === 'back';
  const cyc = run ? Math.sin(t / 3 + ph) : walk ? Math.sin(t / 5 + ph) : 0;
  const bob = run ? Math.abs(cyc) * 8 : walk ? Math.abs(cyc) * 3 : Math.sin(t / 22 + ph) * 1.5;
  const hipY = sit ? 0 : -150;
  const turn = back ? 0 : Math.sin(t / 47 + ph * 3) > 0.7 ? 1 : 0;
  const talk = pose === 'talk' ? Math.max(0, Math.sin(t / 3 + ph)) : 0;
  const leg = (side: number) => {
    if (sit) return null;
    const a = (run ? 34 : walk ? 18 : 0) * cyc * side;
    return (
      <g transform={`rotate(${a} ${side * 16} ${hipY})`}>
        <rect x={side * 16 - 13} y={hipY} width={26} height={140} rx={12} fill={look.legs} />
        <ellipse cx={side * 16 + 6 * dir} cy={hipY + 142} rx={20} ry={10} fill="#1A1620" />
      </g>
    );
  };
  const arm = (side: number) => {
    const a = (run ? -50 : walk ? -22 : talk ? -30 * (side > 0 ? 1 : 0) : 6) * (run || walk ? cyc * side : 1) * (side < 0 && !run && !walk ? -1 : 1);
    return (
      <g transform={`rotate(${a} ${side * 40} ${hipY - 160})`}>
        <path d={`M ${side * 40} ${hipY - 160} L ${side * 48} ${hipY - 50}`} stroke={look.top} strokeWidth={24} strokeLinecap="round" />
        <circle cx={side * 48} cy={hipY - 46} r={13} fill={look.skin} />
      </g>
    );
  };
  return (
    <g data-wi="extra" transform={`translate(${x} ${y - bob}) scale(${s * dir} ${s})`}>
      {!sit ? <ellipse cx={0} cy={bob / s + 2} rx={60} ry={12} fill="#000" opacity={0.3} /> : null}
      {leg(-1)}
      {leg(1)}
      {arm(-1)}
      <path d={`M -46 ${hipY + 6} Q -54 ${hipY - 200} 0 ${hipY - 206} Q 54 ${hipY - 200} 46 ${hipY + 6} Z`} fill={look.top} />
      <path d={`M -46 ${hipY + 6} Q -54 ${hipY - 200} 0 ${hipY - 206} L 0 ${hipY + 6} Z`} fill="#000" opacity={0.12} />
      {prop === 'coat' ? <path d={`M -30 ${hipY - 196} L 0 ${hipY - 120} L 30 ${hipY - 196}`} stroke="#E6EEF0" strokeWidth={10} fill="none" /> : null}
      {arm(1)}
      {prop === 'cup' ? <rect x={36} y={hipY - 74} width={22} height={28} rx={4} fill="#E6E0D4" /> : null}
      {prop === 'phone' ? <rect x={38} y={hipY - 84} width={18} height={30} rx={3} fill="#1E2030" /> : null}
      <g transform={`translate(0 ${hipY - 262})`}>
        <circle r={50} fill={back ? look.hair : look.skin} />
        {back ? null : (
          <g transform={`translate(${turn * 14} 0)`}>
            <path d={look.style === 2 ? 'M -52 -4 Q -50 -58 0 -58 Q 50 -58 52 -4 Q 30 -30 -52 -4 Z' : 'M -52 2 Q -54 -58 0 -60 Q 54 -58 52 2 Q 40 -34 0 -36 Q -40 -34 -52 2 Z'} fill={look.hair} />
            <circle cx={-16} cy={4} r={5.5} fill="#1D2033" />
            <circle cx={16} cy={4} r={5.5} fill="#1D2033" />
            {talk > 0.3 ? <ellipse cx={0} cy={26} rx={9} ry={7 * talk} fill="#1D2033" /> : <path d="M -10 24 Q 0 31 10 24" stroke="#1D2033" strokeWidth={4} fill="none" strokeLinecap="round" />}
          </g>
        )}
        {look.style === 1 ? <circle cx={0} cy={-52} r={20} fill={look.hair} /> : null}
        {look.style === 3 ? <path d={back ? 'M -40 20 Q -46 70 -24 80 L 24 80 Q 46 70 40 20 Z' : 'M -50 0 Q -58 60 -36 66 L -30 10 Z M 50 0 Q 58 60 36 66 L 30 10 Z'} fill={look.hair} /> : null}
      </g>
    </g>
  );
};

// ---------------------------------------------------------------- shelf contents
const shelfItems = (R: Room, u0: number, u1: number, v: number, w: number, fill: string, seed: number, row: number, maxH: number): React.ReactNode[] => {
  const out: React.ReactNode[] = [];
  const k = ksc(R, w);
  let u = u0 + 0.004;
  let i = 0;
  while (u < u1 - 0.008 && i < 80) {
    const r = rnd(seed + row * 13, i);
    const p = R.P(u, v, w);
    const wide = (bw: number) => bw / ((R.back.x1 - R.back.x0) * R.s(w));
    if (fill === 'books' || fill === 'files') {
      const bw = (fill === 'files' ? 20 : 9 + r * 10) * k;
      const h = Math.min(maxH, (fill === 'files' ? 0.9 : 0.6 + 0.35 * rnd(seed, i + 40)) * maxH);
      const c = fill === 'files' ? ['#3E5A7A', '#5A6A7A', '#8A3A34', '#2E4A5A'][i % 4] : BOOK[Math.floor(rnd(seed + 2, i + row * 7) * BOOK.length)];
      const lean = r > 0.93 ? 12 : 0;
      out.push(
        <g key={`b${row}-${i}`} transform={lean ? `rotate(${lean} ${p.x + bw} ${p.y})` : undefined}>
          <rect x={p.x} y={p.y - h} width={bw - 1.5} height={h} fill={c} />
          <rect x={p.x + 1.5} y={p.y - h * 0.8} width={bw - 4.5} height={fill === 'files' ? 10 * k : 2.5 * k} fill={fill === 'files' ? '#E6E0D4' : '#F2D9A0'} opacity={0.55} />
        </g>,
      );
      u += wide(bw + (r > 0.88 ? 14 * k : 0));
    } else if (fill === 'goods') {
      const bw = (16 + r * 10) * k;
      const h = Math.min(maxH, (0.45 + 0.4 * rnd(seed, i + 9)) * maxH);
      const c = GOODS[Math.floor(rnd(seed + 4, i + row * 5) * GOODS.length)];
      out.push(
        <g key={`g${row}-${i}`}>
          <rect x={p.x} y={p.y - h} width={bw - 2} height={h} rx={2} fill={c} />
          <rect x={p.x + 2} y={p.y - h * 0.6} width={bw - 6} height={h * 0.25} fill="#FFFFFF" opacity={0.35} />
        </g>,
      );
      u += wide(bw);
    } else if (fill === 'bottles' || fill === 'flasks') {
      const bw = 14 * k;
      const h = Math.min(maxH, 0.85 * maxH);
      const c = fill === 'flasks' ? ['#5AB08A', '#E9A84A', '#4A9AD0', '#D05A7A', '#9AD04A'][i % 5] : ['#3E6A3A', '#6A3A2A', '#8A6A2A', '#2A4A3A'][Math.floor(r * 4)];
      out.push(
        fill === 'flasks' ? (
          <g key={`f${row}-${i}`}>
            <path d={`M ${p.x + bw * 0.35} ${p.y - h} L ${p.x + bw * 0.35} ${p.y - h * 0.6} L ${p.x - bw * 0.2} ${p.y} L ${p.x + bw * 1.2} ${p.y} L ${p.x + bw * 0.65} ${p.y - h * 0.6} L ${p.x + bw * 0.65} ${p.y - h} Z`} fill="#CFE4E8" opacity={0.45} />
            <path d={`M ${p.x - bw * 0.05} ${p.y - h * 0.3} L ${p.x + bw * 1.05} ${p.y - h * 0.3} L ${p.x + bw * 1.2} ${p.y} L ${p.x - bw * 0.2} ${p.y} Z`} fill={c} opacity={0.85} />
          </g>
        ) : (
          <g key={`f${row}-${i}`}>
            <rect x={p.x} y={p.y - h * 0.7} width={bw} height={h * 0.7} rx={4} fill={c} />
            <rect x={p.x + bw * 0.3} y={p.y - h} width={bw * 0.4} height={h * 0.32} fill={c} />
            <rect x={p.x + 2} y={p.y - h * 0.45} width={bw - 4} height={h * 0.18} fill="#E6D4B6" opacity={0.7} />
          </g>
        ),
      );
      u += wide(bw + 6 * k);
    } else if (fill === 'mugs' || fill === 'jars') {
      const bw = 22 * k;
      const h = Math.min(maxH, (fill === 'jars' ? 0.7 : 0.4) * maxH);
      const c = fill === 'jars' ? ['#C98E58', '#9FB49A', '#D9C69A', '#B9705A'][i % 4] : ['#E6E0D4', '#C2553E', '#4A7AA0', '#E9C46A'][i % 4];
      out.push(
        <g key={`m${row}-${i}`}>
          <rect x={p.x} y={p.y - h} width={bw} height={h} rx={5} fill={c} opacity={0.92} />
          {fill === 'jars' ? <rect x={p.x - 1} y={p.y - h - 5} width={bw + 2} height={6} rx={2} fill="#3A2C2A" /> : <path d={`M ${p.x + bw} ${p.y - h * 0.7} q ${9 * k} ${h * 0.25} 0 ${h * 0.5}`} stroke={c} strokeWidth={4 * k} fill="none" />}
        </g>,
      );
      u += wide(bw + 10 * k);
    } else if (fill === 'weights') {
      const rr = (12 + (i % 3) * 3) * k;
      out.push(
        <g key={`w${row}-${i}`}>
          <rect x={p.x + rr * 0.6} y={p.y - rr - 3 * k} width={rr * 1.8} height={6 * k} fill="#8A8E98" />
          <circle cx={p.x + rr * 0.6} cy={p.y - rr} r={rr} fill="#1E2028" stroke="#3A3E48" strokeWidth={2} />
          <circle cx={p.x + rr * 2.4} cy={p.y - rr} r={rr} fill="#1E2028" stroke="#3A3E48" strokeWidth={2} />
        </g>,
      );
      u += wide(rr * 3.6);
    } else {
      // boxes
      const bw = (30 + r * 24) * k;
      const h = Math.min(maxH, (0.5 + 0.4 * r) * maxH);
      out.push(<rect key={`x${row}-${i}`} x={p.x} y={p.y - h} width={bw - 3} height={h} fill={['#A0805A', '#8A6A4A', '#B89A6A'][i % 3]} />);
      u += wide(bw);
    }
    i++;
  }
  return out;
};

// ---------------------------------------------------------------- the pieces
type Piece = (c: Ctx, p: Item, key: string) => React.ReactNode;

const P_: Record<string, Piece> = {
  // a window in the back wall onto the sky; blinds for offices and wards
  win: (c, p, key) => {
    const { R } = c;
    const [a, b] = p.u;
    const [v0, v1] = p.v ?? [0.14, 0.6];
    const x0 = bx(R, a), x1 = bx(R, b), y0 = by(R, v0), y1 = by(R, v1);
    c.lights.push([(x0 + x1) / 2, (y0 + y1) / 2, Math.max(260, (x1 - x0) * 0.9)]);
    return (
      <g key={key}>
        <BackWindow r={R} id={`${c.id}${key}`} t={c.t} x0={x0} x1={x1} y0={y0} y1={y1} cols={p.cols ?? 2} curtains={!!p.curtains} night={c.night} sun={{ x: lerp(x0, x1, p.sunU ?? 0.7), y: y1 - 14 }} />
        {p.blinds ? (
          <g>
            {Array.from({ length: Math.floor((y1 - y0) / 15) }).map((_, i) => (
              <rect key={i} x={x0} y={y0 + i * 15} width={x1 - x0} height={7} fill={p.blinds === true ? '#C9C2B4' : p.blinds} opacity={i * 15 < (y1 - y0) * (p.open ?? 0.55) ? 0.8 : 0.25} />
            ))}
            <rect x={x0 - 6} y={y0 - 8} width={x1 - x0 + 12} height={10} fill="#8A8478" />
          </g>
        ) : null}
      </g>
    );
  },
  // a shelving unit against the back wall
  shelf: (c, p, key) => {
    const { R } = c;
    const [a, b] = p.u;
    const [v0, v1] = p.v ?? [0.2, 1];
    const rows = p.rows ?? 4;
    const d = p.d ?? 0.05;
    const wood = p.c ?? '#5B4038';
    const out: React.ReactNode[] = [];
    out.push(<rect key="bk" x={bx(R, a)} y={by(R, v0)} width={bx(R, b) - bx(R, a)} height={by(R, v1) - by(R, v0)} fill="#000" opacity={0.28} />);
    const step = (v1 - v0) / rows;
    for (let r = 0; r < rows; r++) {
      const v = v0 + step * (r + 1) - 0.012;
      out.push(...shelfItems(R, a, b, v, d * 0.5, p.fill ?? 'books', c.seed + (p.sd ?? 0), r, (by(R, v0 + step) - by(R, v0)) * ksc(R, d * 0.5) * 0.82));
      out.push(<Box key={`sb${r}`} r={R} u={[a, b]} v={[v, v + 0.014]} w={[0, d]} front={wood} top={p.top ?? '#7A5747'} side={p.dark ?? '#3A2826'} />);
    }
    out.push(<Box key="up0" r={R} u={[a - 0.008, a]} v={[v0, v1]} w={[0, d]} front={wood} side={p.dark ?? '#3A2826'} />);
    out.push(<Box key="up1" r={R} u={[b, b + 0.008]} v={[v0, v1]} w={[0, d]} front={wood} side={p.dark ?? '#3A2826'} />);
    out.push(<Box key="topb" r={R} u={[a - 0.008, b + 0.008]} v={[v0 - 0.016, v0]} w={[0, d]} front={wood} side={p.dark ?? '#3A2826'} />);
    return <g key={key}>{out}</g>;
  },
  // a counter along the back wall, with things on it
  counter: (c, p, key) => {
    const { R, t } = c;
    const [a, b] = p.u;
    const T = p.top ?? 0.72;
    const d = p.d ?? 0.12;
    const front = p.c ?? '#4F5F5A';
    const out: React.ReactNode[] = [];
    out.push(<FloorShadow key="sh" r={R} u={[a, b]} w={[0, d]} />);
    out.push(<Box key="b" r={R} u={[a, b]} v={[T, 1]} w={[0, d]} front={front} side={p.dark ?? '#3E4B47'} />);
    const n = Math.max(2, Math.round((b - a) / 0.09));
    for (let i = 0; i < n; i++) {
      const u0 = a + ((b - a) * i) / n + 0.006;
      const u1 = a + ((b - a) * (i + 1)) / n - 0.006;
      out.push(<polygon key={`d${i}`} points={R.Q([[u0, T + 0.03, d], [u1, T + 0.03, d], [u1, 0.97, d], [u0, 0.97, d]])} fill="none" stroke="#000" strokeOpacity={0.25} strokeWidth={3} />);
    }
    out.push(<Box key="tp" r={R} u={[a - 0.005, b + 0.005]} v={[T - 0.02, T]} w={[0, d + 0.012]} front={p.edge ?? '#8E8474'} top={p.topC ?? '#B9AE9C'} side={p.edge ?? '#8E8474'} rim />);
    (p.on ?? []).forEach((o: string, i: number) => {
      const u = lerp(a, b, (i + 0.5) / (p.on.length || 1));
      const q = R.P(u, T - 0.02, d * 0.5);
      const k = ksc(R, d * 0.5);
      if (o === 'coffee') {
        out.push(
          <g key={`o${i}`}>
            <rect x={q.x - 44 * k} y={q.y - 96 * k} width={88 * k} height={96 * k} rx={6} fill="#8A9298" />
            <rect x={q.x - 44 * k} y={q.y - 96 * k} width={88 * k} height={24 * k} rx={6} fill="#5A6268" />
            <rect x={q.x - 26 * k} y={q.y - 60 * k} width={52 * k} height={8 * k} fill="#2A2A30" />
            <rect x={q.x - 14 * k} y={q.y - 26 * k} width={28 * k} height={24 * k} rx={3} fill="#E6E0D4" />
            {[0, 1, 2].map((j) => (
              <path key={j} d={`M ${q.x - 8 + j * 8} ${q.y - 34 * k} q -6 -14 0 -26 q 6 -12 0 -24`} stroke="#FFFFFF" strokeWidth={3} fill="none" opacity={0.18 + 0.15 * Math.sin(t / 6 + j)} transform={`translate(0 ${-((t * 0.8 + j * 9) % 20)})`} />
            ))}
          </g>,
        );
      } else if (o === 'register') {
        out.push(
          <g key={`o${i}`}>
            <polygon points={pts([{ x: q.x - 40 * k, y: q.y }, { x: q.x + 40 * k, y: q.y }, { x: q.x + 34 * k, y: q.y - 34 * k }, { x: q.x - 34 * k, y: q.y - 34 * k }])} fill="#2A2A32" />
            <rect x={q.x - 30 * k} y={q.y - 76 * k} width={60 * k} height={40 * k} rx={4} fill="#1E1E24" />
            <rect x={q.x - 25 * k} y={q.y - 71 * k} width={50 * k} height={28 * k} fill="#5AC8A8" opacity={0.8} />
          </g>,
        );
        c.lights.push([q.x, q.y - 56 * k, 90]);
      } else if (o === 'cakes') {
        out.push(
          <g key={`o${i}`}>
            <rect x={q.x - 70 * k} y={q.y - 70 * k} width={140 * k} height={70 * k} rx={6} fill="#CFE4E8" opacity={0.22} />
            <rect x={q.x - 70 * k} y={q.y - 70 * k} width={140 * k} height={70 * k} rx={6} fill="none" stroke="#E6F0F2" strokeWidth={2} opacity={0.6} />
            {[-46, -16, 14, 44].map((dx, j) => (
              <g key={j}>
                <ellipse cx={q.x + dx * k} cy={q.y - 12 * k} rx={13 * k} ry={9 * k} fill={['#C98E58', '#E9C46A', '#B0704A', '#F2D9A0'][j]} />
                <circle cx={q.x + dx * k} cy={q.y - 20 * k} r={4 * k} fill="#D9534F" />
              </g>
            ))}
            <rect x={q.x - 70 * k} y={q.y - 36 * k} width={140 * k} height={3} fill="#E6F0F2" opacity={0.5} />
            {[-46, 0, 44].map((dx, j) => (
              <rect key={j} x={q.x + dx * k - 12 * k} y={q.y - 54 * k} width={24 * k} height={14 * k} rx={4} fill={['#E6A0A0', '#8A5A3A', '#F2E0B0'][j]} />
            ))}
          </g>,
        );
      } else if (o === 'screen') {
        out.push(
          <g key={`o${i}`}>
            <rect x={q.x - 4} y={q.y - 30 * k} width={8} height={30 * k} fill="#2A2A32" />
            <rect x={q.x - 48 * k} y={q.y - 92 * k} width={96 * k} height={64 * k} rx={4} fill="#1E1E24" />
            <rect x={q.x - 43 * k} y={q.y - 87 * k} width={86 * k} height={54 * k} fill="#6A9AD0" opacity={0.75} />
          </g>,
        );
        c.lights.push([q.x, q.y - 60 * k, 110]);
      } else if (o === 'plant') {
        out.push(
          <g key={`o${i}`}>
            <rect x={q.x - 16 * k} y={q.y - 30 * k} width={32 * k} height={30 * k} rx={4} fill="#8A5040" />
            {[-30, -10, 12, 30].map((dx, j) => (
              <ellipse key={j} cx={q.x + dx * k * 0.8} cy={q.y - 52 * k - Math.abs(dx) * -0.3 * k} rx={12 * k} ry={22 * k} fill={j % 2 ? '#3F5E44' : '#4E7350'} transform={`rotate(${dx} ${q.x} ${q.y - 30 * k})`} />
            ))}
          </g>,
        );
      } else if (o === 'bell') {
        out.push(<path key={`o${i}`} d={`M ${q.x - 18 * k} ${q.y} L ${q.x + 18 * k} ${q.y} Q ${q.x + 16 * k} ${q.y - 22 * k} ${q.x} ${q.y - 22 * k} Q ${q.x - 16 * k} ${q.y - 22 * k} ${q.x - 18 * k} ${q.y} Z`} fill="#C9B48A" />);
      } else if (o === 'papers') {
        out.push(
          <g key={`o${i}`}>
            {[0, 1, 2].map((j) => (
              <rect key={j} x={q.x - 30 * k + j * 3} y={q.y - (6 + j * 4) * k} width={60 * k} height={6 * k} fill="#EDE6D6" transform={`rotate(${-3 + j * 2} ${q.x} ${q.y})`} />
            ))}
          </g>,
        );
      } else if (o === 'sink') {
        out.push(<polygon key={`o${i}`} points={R.Q([[u - 0.05, T - 0.02, 0.02], [u + 0.05, T - 0.02, 0.02], [u + 0.05, T - 0.02, d - 0.02], [u - 0.05, T - 0.02, d - 0.02]])} fill="#5A6268" />);
      }
    });
    // a glass partition on the counter (banks, receptions, pharmacies)
    if (p.glass) {
      const g0 = R.P(a, 0.24, d * 0.6);
      const g1 = R.P(b, T - 0.02, d * 0.6);
      const nn = p.windows ?? 3;
      out.push(
        <g key="gl">
          <rect x={g0.x} y={g0.y} width={g1.x - g0.x} height={g1.y - g0.y} fill="#BFD8E0" opacity={0.16} />
          {Array.from({ length: nn + 1 }).map((_, j) => {
            const x = lerp(g0.x, g1.x, j / nn);
            return <rect key={j} x={x - 5} y={g0.y} width={10} height={g1.y - g0.y} fill="#3A4448" />;
          })}
          <rect x={g0.x} y={g0.y - 8} width={g1.x - g0.x} height={12} fill="#3A4448" />
          {Array.from({ length: nn }).map((_, j) => {
            const x = lerp(g0.x, g1.x, (j + 0.5) / nn);
            return (
              <g key={`n${j}`}>
                <path d={`M ${x - 60} ${g0.y + 30} L ${x - 10} ${g0.y + 120}`} stroke="#FFFFFF" strokeWidth={10} opacity={0.12} />
                <rect x={x - 26} y={g0.y + 8} width={52} height={30} rx={4} fill="#1E2428" />
                <text x={x} y={g0.y + 31} textAnchor="middle" fontFamily={FONT.ui} fontSize={22} fill="#7AE0C0">{j + 1}</text>
                <rect x={x - 40} y={g1.y - 26} width={80} height={14} rx={7} fill="#1E2428" />
              </g>
            );
          })}
        </g>,
      );
    }
    return <g key={key}>{out}</g>;
  },
  // anything flat on the back wall: whiteboard, menu, screen, notice board, mirror, poster, chart
  board: (c, p, key) => {
    const { R, t, seed } = c;
    const [a, b] = p.u;
    const [v0, v1] = p.v ?? [0.15, 0.5];
    const x = bx(R, a), y = by(R, v0), w = bx(R, b) - x, h = by(R, v1) - y;
    const kind = p.kind ?? 'white';
    const scrib = (col: string, n: number, s0: number) =>
      Array.from({ length: n }).map((_, i) => {
        const yy = y + h * (0.22 + (0.62 * i) / Math.max(1, n - 1));
        const len = w * (0.35 + 0.45 * rnd(seed + s0, i));
        return <path key={`${s0}${i}`} d={`M ${x + w * 0.08} ${yy} q ${len * 0.25} ${-8} ${len * 0.5} 0 t ${len * 0.5} 0`} stroke={col} strokeWidth={3.5} fill="none" opacity={0.8} />;
      });
    let inner: React.ReactNode = null;
    if (kind === 'white') {
      inner = (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="#E2E4E0" />
          {scrib('#3A5AA0', 4, 1)}
          <rect x={x + w * 0.62} y={y + h * 0.5} width={w * 0.06} height={h * 0.32} fill="#D9534F" opacity={0.7} />
          <rect x={x + w * 0.7} y={y + h * 0.36} width={w * 0.06} height={h * 0.46} fill="#4A9A7A" opacity={0.7} />
          <rect x={x + w * 0.78} y={y + h * 0.24} width={w * 0.06} height={h * 0.58} fill="#3A5AA0" opacity={0.7} />
          <rect x={x + w * 0.3} y={y + h} width={w * 0.4} height={8} fill="#8A8E98" />
        </g>
      );
    } else if (kind === 'menu' || kind === 'chalk') {
      inner = (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="#22302C" />
          {p.text ? <text x={x + w / 2} y={y + h * 0.2} textAnchor="middle" fontFamily={FONT.hand} fontSize={Math.min(46, h * 0.16)} fill="#F2E8D0">{p.text}</text> : null}
          {Array.from({ length: kind === 'menu' ? 5 : 4 }).map((_, i) => {
            const yy = y + h * (0.36 + i * 0.13);
            return (
              <g key={i}>
                <path d={`M ${x + w * 0.1} ${yy} l ${w * (0.3 + 0.2 * rnd(seed, i))} 0`} stroke="#E6DCC4" strokeWidth={4} strokeDasharray="14 6" opacity={0.75} />
                {kind === 'menu' ? <text x={x + w * 0.88} y={yy + 7} textAnchor="end" fontFamily={FONT.hand} fontSize={Math.min(26, h * 0.09)} fill="#E9C46A">{(2 + rnd(seed + 1, i) * 4).toFixed(2)}</text> : null}
              </g>
            );
          })}
        </g>
      );
    } else if (kind === 'screen') {
      const mode = p.show ?? 'bars';
      c.lights.push([x + w / 2, y + h / 2, Math.max(w, h)]);
      inner = (
        <g>
          <rect x={x - 8} y={y - 8} width={w + 16} height={h + 16} rx={6} fill="#141418" />
          <rect x={x} y={y} width={w} height={h} fill={p.bg ?? '#1E3A5A'} />
          {mode === 'bars'
            ? [0, 1, 2, 3, 4].map((i) => {
                const bh = h * (0.2 + 0.6 * rnd(seed + 8, i)) * (0.92 + 0.08 * Math.sin(t / 9 + i));
                return <rect key={i} x={x + w * (0.12 + i * 0.16)} y={y + h * 0.88 - bh} width={w * 0.1} height={bh} fill={['#5AC8A8', '#E9C46A', '#F28C6A', '#6AA8E0', '#B08AE0'][i]} />;
              })
            : null}
          {mode === 'pulse' ? (
            <path
              d={Array.from({ length: 40 }).map((_, i) => {
                const xx = x + (w * i) / 39;
                const ph = (i + t * 0.6) % 13;
                const yy = y + h * 0.55 - (ph < 1 ? h * 0.3 : ph < 2 ? -h * 0.15 : 0);
                return `${i ? 'L' : 'M'} ${xx.toFixed(1)} ${yy.toFixed(1)}`;
              }).join(' ')}
              stroke="#5AE08A"
              strokeWidth={4}
              fill="none"
            />
          ) : null}
          {mode === 'number' ? (
            <g>
              <text x={x + w / 2} y={y + h * 0.32} textAnchor="middle" fontFamily={FONT.ui} fontSize={h * 0.15} fill="#E6E0D4">{p.label ?? 'NOW SERVING'}</text>
              <text x={x + w / 2} y={y + h * 0.82} textAnchor="middle" fontFamily={FONT.ui} fontSize={h * 0.46} fill="#FF7A5A">{p.text ?? String(30 + Math.floor(rnd(seed, 3) * 60))}</text>
            </g>
          ) : null}
          {mode === 'tv' ? (
            <g>
              <rect x={x} y={y + h * 0.6} width={w} height={h * 0.4} fill="#3A6A4A" />
              <circle cx={x + w * (0.3 + 0.4 * ((t / 200) % 1))} cy={y + h * 0.4} r={h * 0.12} fill="#F2D9A0" />
            </g>
          ) : null}
          {mode === 'film' ? (
            <g>
              {[0, 1, 2].map((i) => (
                <g key={i}>
                  <rect x={x + w * (0.06 + i * 0.32)} y={y + h * 0.12} width={w * 0.24} height={h * 0.5} fill={['#A04A3A', '#3A5AA0', '#6A8A3A'][i]} />
                  <path d={`M ${x + w * (0.06 + i * 0.32)} ${y + h * 0.62} l ${w * 0.12} ${-h * 0.28} l ${w * 0.12} ${h * 0.28} Z`} fill="#000" opacity={0.35} />
                  <rect x={x + w * (0.06 + i * 0.32)} y={y + h * 0.7} width={w * 0.24} height={h * 0.07} fill="#E6E0D4" opacity={0.8} />
                  <rect x={x + w * (0.06 + i * 0.32)} y={y + h * 0.82} width={w * 0.14} height={h * 0.06} fill="#E9C46A" opacity={0.8} />
                </g>
              ))}
            </g>
          ) : null}
          {mode === 'text' ? <text x={x + w / 2} y={y + h * 0.62} textAnchor="middle" fontFamily={FONT.title} fontWeight={800} fontSize={Math.min(h * 0.4, (w / Math.max(4, String(p.text ?? '').length)) * 1.5)} fill="#E6E0D4">{p.text}</text> : null}
          <path d={`M ${x} ${y} L ${x + w * 0.35} ${y} L ${x} ${y + h * 0.6} Z`} fill="#FFFFFF" opacity={0.06} />
        </g>
      );
    } else if (kind === 'notice') {
      inner = (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="#A0764E" />
          {Array.from({ length: 7 }).map((_, i) => {
            const px = x + w * (0.06 + 0.8 * rnd(seed + 20, i));
            const py = y + h * (0.06 + 0.6 * rnd(seed + 21, i));
            const pw = w * (0.14 + 0.08 * rnd(seed + 22, i));
            return (
              <g key={i} transform={`rotate(${-6 + 12 * rnd(seed + 23, i)} ${px} ${py})`}>
                <rect x={px} y={py} width={Math.min(pw, x + w - px - 4)} height={pw * 1.2} fill={['#F2EEE0', '#F2D96A', '#9AD0E0', '#F2A0A0'][i % 4]} />
                <circle cx={px + pw / 2} cy={py + 6} r={5} fill="#D9534F" />
              </g>
            );
          })}
        </g>
      );
    } else if (kind === 'mirror') {
      inner = (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="#6A7E8A" />
          {[0.1, 0.32, 0.6, 0.8].map((k, i) => (
            <path key={i} d={`M ${x + w * k} ${y + h} L ${x + w * (k + 0.12)} ${y}`} stroke="#E6F0F4" strokeWidth={14 + i * 6} opacity={0.08} />
          ))}
          {Array.from({ length: Math.max(1, Math.round(w / 220)) }).map((_, i, arr) => <rect key={i} x={x + (w * (i + 1)) / (arr.length + 1) - 2} y={y} width={4} height={h} fill="#3A4650" opacity={i < arr.length ? 0.6 : 0} />)}
        </g>
      );
    } else if (kind === 'poster' || kind === 'film') {
      // an invented poster: a gradient, one big shape, two lines of title bars (no real titles)
      const hue = p.c ?? ['#A04A3A', '#3A5AA0', '#6A8A3A', '#8A4A8A', '#C98E3A'][Math.floor(rnd(seed + (p.sd ?? 0), 1) * 5)];
      const shape = Math.floor(rnd(seed + (p.sd ?? 0), 2) * 3);
      if (kind === 'film') c.lights.push([x + w / 2, y + h / 2, Math.max(w, h) * 0.9]);
      inner = (
        <g>
          <rect x={x} y={y} width={w} height={h} fill={hue} />
          <rect x={x} y={y + h * 0.5} width={w} height={h * 0.5} fill="#000" opacity={0.3} />
          {shape === 0 ? <circle cx={x + w / 2} cy={y + h * 0.42} r={w * 0.26} fill="#F2D9A0" opacity={0.85} /> : null}
          {shape === 1 ? <path d={`M ${x + w * 0.1} ${y + h * 0.68} L ${x + w * 0.42} ${y + h * 0.24} L ${x + w * 0.6} ${y + h * 0.5} L ${x + w * 0.72} ${y + h * 0.36} L ${x + w * 0.92} ${y + h * 0.68} Z`} fill="#1E1824" opacity={0.8} /> : null}
          {shape === 2 ? <path d={`M ${x + w / 2} ${y + h * 0.16} l ${w * 0.1} ${h * 0.3} l ${-w * 0.2} 0 Z M ${x + w * 0.44} ${y + h * 0.46} l ${w * 0.12} 0 l ${w * 0.06} ${h * 0.12} l ${-w * 0.24} 0 Z`} fill="#E6E0D4" /> : null}
          {p.text ? (
            <text x={x + w / 2} y={y + h * 0.82} textAnchor="middle" fontFamily={FONT.title} fontWeight={800} fontSize={Math.min(h * 0.1, (w / Math.max(4, String(p.text).length)) * 1.6)} fill="#F2E8D0">{p.text}</text>
          ) : (
            <g>
              <rect x={x + w * 0.15} y={y + h * 0.76} width={w * 0.7} height={h * 0.06} fill="#F2E8D0" />
              <rect x={x + w * 0.28} y={y + h * 0.86} width={w * 0.44} height={h * 0.035} fill="#F2E8D0" opacity={0.7} />
            </g>
          )}
        </g>
      );
    } else if (kind === 'brick') {
      const rows = Math.floor(h / 26);
      inner = (
        <g>
          <rect x={x} y={y} width={w} height={h} fill={p.c ?? '#6A4038'} />
          {Array.from({ length: rows }).map((_, r) => (
            <g key={r}>
              <path d={`M ${x} ${y + r * 26} L ${x + w} ${y + r * 26}`} stroke="#3A2420" strokeWidth={3} opacity={0.6} />
              {Array.from({ length: Math.ceil(w / 60) }).map((_, i) => (
                <path key={i} d={`M ${x + i * 60 + (r % 2) * 30} ${y + r * 26} l 0 26`} stroke="#3A2420" strokeWidth={3} opacity={0.6} />
              ))}
            </g>
          ))}
        </g>
      );
      return <g key={key}>{inner}</g>; // brick is a wall finish: no frame
    } else if (kind === 'panel') {
      inner = <rect x={x} y={y} width={w} height={h} fill={p.c ?? '#2E3438'} />;
      return <g key={key}>{inner}</g>;
    }
    return (
      <g key={key}>
        <rect x={x - 10} y={y - 10} width={w + 20} height={h + 20} fill={kind === 'menu' || kind === 'chalk' || kind === 'notice' ? '#5B4038' : kind === 'mirror' ? '#8A8E98' : '#1E1824'} />
        {inner}
      </g>
    );
  },
  // a door in the back wall
  door: (c, p, key) => {
    const { R } = c;
    const u = p.u as number;
    const wd = p.wd ?? 0.1;
    const top = p.top ?? 0.36;
    const x0 = bx(R, u - wd / 2), x1 = bx(R, u + wd / 2), y0 = by(R, top), y1 = by(R, 1);
    const kind = p.kind ?? 'wood';
    const leaf = kind === 'glass' ? '#4A6A78' : kind === 'metal' ? '#6A7078' : p.c ?? '#5B4038';
    const dbl = kind === 'double' || kind === 'metal';
    return (
      <g key={key}>
        <rect x={x0 - 12} y={y0 - 12} width={x1 - x0 + 24} height={y1 - y0 + 12} fill="#1E1824" />
        <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill={leaf} />
        {kind === 'glass' ? <path d={`M ${x0 + 10} ${y1 - 20} L ${x0 + (x1 - x0) * 0.6} ${y0 + 10}`} stroke="#E6F0F4" strokeWidth={16} opacity={0.12} /> : null}
        {dbl ? <rect x={(x0 + x1) / 2 - 2} y={y0} width={4} height={y1 - y0} fill="#1E1824" /> : <rect x={x0 + 12} y={y0 + 14} width={x1 - x0 - 24} height={(y1 - y0) * 0.36} fill="#000" opacity={kind === 'glass' ? 0 : 0.12} />}
        {kind === 'metal' ? <rect x={x0 + 8} y={y0 + (y1 - y0) * 0.1} width={x1 - x0 - 16} height={(y1 - y0) * 0.2} fill="#BFD8E0" opacity={0.3} /> : null}
        <rect x={dbl ? (x0 + x1) / 2 - 16 : x1 - 22} y={by(R, 0.7)} width={dbl ? 32 : 8} height={dbl ? 8 : 26} rx={4} fill="#C9B48A" />
        {p.label && !fitSign(c.view, { x0: (x0 + x1) / 2 - Math.max(60, String(p.label).length * 9), y0: y0 - 60, x1: (x0 + x1) / 2 + Math.max(60, String(p.label).length * 9), y1: y0 - 24 })[1] ? (
          <g data-wi="sign">
            <rect x={(x0 + x1) / 2 - Math.max(60, String(p.label).length * 9)} y={y0 - 60} width={Math.max(120, String(p.label).length * 18)} height={36} rx={4} fill={p.labelBg ?? '#1E2428'} />
            <text x={(x0 + x1) / 2} y={y0 - 34} textAnchor="middle" fontFamily={FONT.ui} fontSize={22} fill={p.labelC ?? '#E6E0D4'}>{p.label}</text>
          </g>
        ) : null}
      </g>
    );
  },
  // a sign on the back wall: a plate, or neon lettering that lights the wall
  sign: (c, p, key) => {
    const { R, t } = c;
    const x = bx(R, p.u ?? 0.5);
    const y = by(R, p.v ?? 0.1);
    const text = String(p.text ?? '');
    const size = p.size ?? 44;
    const w = Math.max(120, text.length * size * 0.66 + 50);
    const [dy, hide] = fitSign(c.view, { x0: x - w / 2 - (p.neon ? w * 0.1 : 0), y0: y - size * (p.neon ? 1.0 : 1.05), x1: x + w / 2 + (p.neon ? w * 0.1 : 0), y1: y + size * 0.45 });
    if (hide) return null;
    if (dy) return <g key={key} transform={`translate(0 ${dy})`}>{P_.sign({ ...c, view: undefined }, p, key)}</g>;
    if (p.neon) {
      const col = p.c ?? '#FF7AB0';
      const flick = Math.sin(t * 1.7) > 0.97 ? 0.5 : 1;
      c.lights.push([x, y, w * 0.8]);
      return (
        <g key={key} data-wi="sign">
          <Glow x={x} y={y - size * 0.3} r={w * 0.6} kind={col.startsWith('#6') || col.startsWith('#5') ? 'cool' : 'warm'} o={0.35 * flick} />
          <text x={x} y={y} textAnchor="middle" fontFamily={p.font === 'hand' ? FONT.hand : FONT.title} fontWeight={700} fontSize={size} fill="none" stroke={col} strokeWidth={9} opacity={0.35 * flick}>{text}</text>
          <text x={x} y={y} textAnchor="middle" fontFamily={p.font === 'hand' ? FONT.hand : FONT.title} fontWeight={700} fontSize={size} fill="#FFF4F8" stroke={col} strokeWidth={2.5} opacity={flick}>{text}</text>
        </g>
      );
    }
    return (
      <g key={key} data-wi="sign">
        <rect x={x - w / 2 + 4} y={y - size * 1.05 + 6} width={w} height={size * 1.5} rx={6} fill="#000" opacity={0.3} />
        <rect x={x - w / 2} y={y - size * 1.05} width={w} height={size * 1.5} rx={6} fill={p.bg ?? '#1E2428'} />
        <text x={x} y={y} textAnchor="middle" fontFamily={p.font === 'ui' ? FONT.ui : FONT.title} fontWeight={800} fontSize={size} fill={p.c ?? '#F2E8D0'} letterSpacing={2}>{text}</text>
      </g>
    );
  },
  frames: (c, p, key) => {
    const { R, seed } = c;
    const n = p.n ?? 2;
    const [a, b] = p.u;
    return (
      <g key={key}>
        {Array.from({ length: n }).map((_, i) => {
          const u = lerp(a, b, (i + 0.5) / n);
          const w = (p.w ?? 90) * (0.85 + 0.3 * rnd(seed, i + 50));
          const h = (p.h ?? 110) * (0.85 + 0.3 * rnd(seed, i + 51));
          return <WallFrame key={i} x={bx(R, u) - w / 2} y={by(R, p.v ?? 0.3) - h / 2 + (i % 2) * 14} w={w} h={h} art={(Math.floor(rnd(seed, i + 52) * 3) as 0 | 1 | 2)} />;
        })}
      </g>
    );
  },
  clock: (c, p, key) => <WallClock key={key} x={bx(c.R, p.u ?? 0.5)} y={by(c.R, p.v ?? 0.12)} r={p.r ?? 28} t={c.t} />,
  // a string of warm bulbs across the top of the back wall
  string: (c, p, key) => {
    const { R, t } = c;
    const x0 = bx(R, p.u?.[0] ?? 0.02), x1 = bx(R, p.u?.[1] ?? 0.98), y = by(R, p.v ?? 0.06);
    const n = p.n ?? 14;
    const sag = p.sag ?? 40;
    const at = (k: number) => ({ x: lerp(x0, x1, k), y: y + Math.sin(Math.PI * ((k * 3) % 1)) * sag });
    return (
      <g key={key}>
        <path d={Array.from({ length: 61 }).map((_, i) => { const q = at(i / 60); return `${i ? 'L' : 'M'} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`; }).join(' ')} stroke="#1A1420" strokeWidth={2.5} fill="none" />
        {Array.from({ length: n }).map((_, i) => {
          const q = at((i + 0.5) / n);
          return (
            <g key={i}>
              <circle cx={q.x} cy={q.y + 10} r={7} fill="#FFE2A0" opacity={0.85 + 0.15 * Math.sin(t / 11 + i)} />
              <Glow x={q.x} y={q.y + 10} r={46} o={0.4} />
            </g>
          );
        })}
      </g>
    );
  },
  // ceiling light panels (offices, wards, shops): cool and even
  panels: (c, p, key) => {
    const { R } = c;
    const us: number[] = p.us ?? [0.3, 0.7];
    const ws: number[] = p.ws ?? [0.2, 0.55];
    const out: React.ReactNode[] = [];
    ws.forEach((w, j) =>
      us.forEach((u, i) => {
        const hw = (p.size ?? 0.07);
        out.push(<polygon key={`${i}-${j}`} points={R.Q([[u - hw, 0, w - 0.06], [u + hw, 0, w - 0.06], [u + hw, 0, w + 0.06], [u - hw, 0, w + 0.06]])} fill="#EAF2F0" />);
        const q = R.P(u, 0.02, w);
        out.push(<Glow key={`g${i}-${j}`} x={q.x} y={q.y + 20} r={260 * ksc(R, w) * 0.6} kind="cool" o={0.3} />);
        c.lights.push([q.x, q.y + 200, 420 * ksc(R, w) * 0.55]);
      }),
    );
    return <g key={key}>{out}</g>;
  },
  pendants: (c, p, key) => {
    const { R, t } = c;
    const us: number[] = p.us ?? [0.3, 0.7];
    return (
      <g key={key}>
        {us.map((u, i) => {
          c.lights.push(pendantLight(R, u, p.w ?? 0.3, p.v ?? 0.22));
          return <Pendant key={i} r={R} u={u} w={p.w ?? 0.3} v={p.v ?? 0.22} t={c.t + i * 9} cone={p.cone ?? 0.22} glow={p.glow ?? 0.5} />;
        })}
      </g>
    );
  },
  // track spots on the ceiling with soft cones down the walls (gyms, cinemas, galleries)
  spots: (c, p, key) => {
    const { R } = c;
    const us: number[] = p.us ?? [0.2, 0.4, 0.6, 0.8];
    const w = p.w ?? 0.08;
    return (
      <g key={key}>
        {us.map((u, i) => {
          const q = R.P(u, 0, w);
          const k = ksc(R, w);
          c.lights.push([q.x, q.y + 200 * k, 300 * k]);
          return (
            <g key={i}>
              <rect x={q.x - 10 * k} y={q.y} width={20 * k} height={14 * k} fill="#1A1620" />
              <circle cx={q.x} cy={q.y + 18 * k} r={9 * k} fill="#FFE8C0" />
              <Cone d={`M ${q.x - 8 * k} ${q.y + 20 * k} L ${q.x + 8 * k} ${q.y + 20 * k} L ${q.x + 110 * k} ${q.y + 460 * k} L ${q.x - 110 * k} ${q.y + 460 * k} Z`} o={p.cone ?? 0.22} />
            </g>
          );
        })}
      </g>
    );
  },
  lamps: (c, p, key) => (
    <g key={key}>
      {(p.at as [number, number, number][]).map(([u, v, w], i) => {
        const q = c.R.P(u, v, w);
        c.lights.push([q.x, q.y - 24, 300]);
        return <WallLight key={i} r={c.R} u={u} v={v} w={w} />;
      })}
    </g>
  ),
  // shelving on a side wall, running toward the camera
  sideShelf: (c, p, key) => {
    const { R, seed } = c;
    const L = p.side !== 'R';
    const u0 = L ? 0 : 1 - (p.d ?? 0.05);
    const u1 = L ? p.d ?? 0.05 : 1;
    const [w0, w1] = p.w ?? [0.05, 0.4];
    const [v0, v1] = p.v ?? [0.15, 1];
    const rows = p.rows ?? 5;
    const face = L ? u1 : u0;
    const out: React.ReactNode[] = [<Box key="b" r={R} u={[u0, u1]} v={[v0, v1]} w={[w0, w1]} front={p.c ?? '#4A3430'} side={p.dark ?? '#33231F'} />];
    const step = (v1 - v0) / rows;
    for (let r = 0; r < rows; r++) {
      const vb = v0 + step * (r + 1) - 0.01;
      out.push(<polygon key={`s${r}`} points={R.Q([[face, vb, w0], [face, vb, w1], [face, vb + 0.012, w1], [face, vb + 0.012, w0]])} fill={p.top ?? '#7A5747'} />);
      const n = 26;
      for (let i = 0; i < n; i++) {
        const wa = lerp(w0, w1, i / n) + 0.002;
        const wb = lerp(w0, w1, (i + 1) / n) - 0.002;
        if (rnd(seed + r, i) > 0.92) continue;
        const ht = step * (0.55 + 0.35 * rnd(seed + r + 30, i));
        const col = (p.fill === 'goods' ? GOODS : p.fill === 'files' ? ['#3E5A7A', '#5A6A7A', '#2E4A5A'] : BOOK)[Math.floor(rnd(seed + r + 60, i) * (p.fill === 'goods' ? GOODS.length : p.fill === 'files' ? 3 : BOOK.length))];
        out.push(<polygon key={`i${r}-${i}`} points={R.Q([[face, vb - ht, wa], [face, vb - ht, wb], [face, vb, wb], [face, vb, wa]])} fill={col} />);
      }
    }
    return <g key={key}>{out}</g>;
  },
  // a notice board / poster / screen flat on a side wall
  sideBoard: (c, p, key) => {
    const { R } = c;
    const u = p.side === 'R' ? 1 : 0;
    const [w0, w1] = p.w ?? [0.15, 0.35];
    const [v0, v1] = p.v ?? [0.25, 0.55];
    return (
      <g key={key}>
        <polygon points={R.Q([[u, v0 - 0.02, w0 - 0.01], [u, v0 - 0.02, w1 + 0.01], [u, v1 + 0.02, w1 + 0.01], [u, v1 + 0.02, w0 - 0.01]])} fill="#1E1824" />
        <polygon points={R.Q([[u, v0, w0], [u, v0, w1], [u, v1, w1], [u, v1, w0]])} fill={p.c ?? '#A0764E'} />
        {p.kind === 'notice'
          ? [0.2, 0.5, 0.75].map((k, i) => (
              <polygon key={i} points={R.Q([[u, lerp(v0, v1, 0.15 + i * 0.1), lerp(w0, w1, k - 0.1)], [u, lerp(v0, v1, 0.15 + i * 0.1), lerp(w0, w1, k + 0.08)], [u, lerp(v0, v1, 0.6 + i * 0.1), lerp(w0, w1, k + 0.08)], [u, lerp(v0, v1, 0.6 + i * 0.1), lerp(w0, w1, k - 0.1)]])} fill={['#F2EEE0', '#F2D96A', '#9AD0E0'][i]} />
            ))
          : null}
      </g>
    );
  },
  sideDoor: (c, p, key) => {
    const { R } = c;
    const u = p.side === 'R' ? 1 : 0;
    const [w0, w1] = p.w ?? [0.2, 0.34];
    return (
      <g key={key}>
        <polygon points={R.Q([[u, 0.33, w0 - 0.015], [u, 0.33, w1 + 0.015], [u, 1, w1 + 0.015], [u, 1, w0 - 0.015]])} fill="#1E1824" />
        <polygon points={R.Q([[u, 0.36, w0], [u, 0.36, w1], [u, 1, w1], [u, 1, w0]])} fill={p.c ?? '#5B4038'} />
        {p.label ? (() => {
          const q = R.P(u, 0.27, (w0 + w1) / 2);
          return (
            <g>
              <rect x={q.x - 50} y={q.y - 18} width={100} height={30} rx={4} fill={p.labelBg ?? '#2A7A4A'} />
              <text x={q.x} y={q.y + 4} textAnchor="middle" fontFamily={FONT.ui} fontSize={18} fill="#F2F2E8">{p.label}</text>
            </g>
          );
        })() : null}
      </g>
    );
  },

  // ---------------------------------------------------------------- floor pieces (have a w; drawn back to front)
  table: (c, p, key) => {
    const { R } = c;
    const u = p.u as number;
    const w = p.w as number;
    const hw = p.wd ?? 0.06;
    const hd = p.dd ?? 0.04;
    const T = p.top ?? 0.78;
    const k = ksc(R, w);
    const cloth = p.cloth;
    const out: React.ReactNode[] = [];
    out.push(<FloorShadow key="sh" r={R} u={[u - hw, u + hw]} w={[w - hd, w + hd]} o={0.3} />);
    if (p.chairs) {
      [-1, 1].forEach((sd) => {
        const cu = u + sd * (hw + 0.025);
        const seat = R.P(cu, 0.84, w);
        out.push(
          <g key={`ch${sd}`}>
            <path d={`M ${seat.x - 16 * k} ${seat.y} L ${seat.x - 16 * k} ${R.P(cu, 1, w).y} M ${seat.x + 16 * k} ${seat.y} L ${seat.x + 16 * k} ${R.P(cu, 1, w).y}`} stroke="#1E1A22" strokeWidth={5 * k} />
            <rect x={seat.x - 22 * k} y={seat.y - 6 * k} width={44 * k} height={10 * k} rx={3} fill={p.chairC ?? '#6A4A3E'} />
            <rect x={seat.x + (sd > 0 ? 14 : -22) * k} y={seat.y - 64 * k} width={8 * k} height={60 * k} rx={3} fill={p.chairC ?? '#6A4A3E'} />
          </g>,
        );
      });
    }
    const a = R.P(u - hw, T, w + hd);
    const b = R.P(u + hw, T, w + hd);
    const f = R.P(u, 1, w + hd * 0.5);
    if (cloth) {
      out.push(<Box key="cl" r={R} u={[u - hw, u + hw]} v={[T, 0.93]} w={[w - hd, w + hd]} front="#C9BFAE" side="#A89E8E" top={cloth} />);
    } else {
      out.push(<path key="lg" d={`M ${(a.x + b.x) / 2} ${a.y} L ${f.x} ${f.y} M ${f.x - 30 * k} ${f.y} L ${f.x + 30 * k} ${f.y}`} stroke="#1E1A22" strokeWidth={7 * k} strokeLinecap="round" />);
      [[u - hw + 0.008], [u + hw - 0.008]].forEach(([lu], i) => {
        if (p.round) return;
        const l0 = R.P(lu, T, w + hd - 0.01);
        const l1 = R.P(lu, 1, w + hd - 0.01);
        out.push(<path key={`l${i}`} d={`M ${l0.x} ${l0.y} L ${l1.x} ${l1.y}`} stroke="#2A2026" strokeWidth={6 * k} />);
      });
    }
    out.push(p.round ? (
      <g key="tp">
        <ellipse cx={(a.x + b.x) / 2} cy={a.y - 6 * k} rx={(b.x - a.x) / 2} ry={16 * k} fill={p.topEdge ?? '#5B4038'} />
        <ellipse cx={(a.x + b.x) / 2} cy={a.y - 10 * k} rx={(b.x - a.x) / 2} ry={15 * k} fill={p.c ?? '#7A5747'} />
      </g>
    ) : (
      <Box key="tp" r={R} u={[u - hw, u + hw]} v={[T - 0.015, T]} w={[w - hd, w + hd]} front={p.topEdge ?? '#5B4038'} top={cloth ?? p.c ?? '#7A5747'} side={p.topEdge ?? '#4A3430'} />
    ));
    (p.on ?? []).forEach((o: string, i: number) => {
      const q = R.P(u - hw * 0.5 + (hw * i) / Math.max(1, (p.on.length - 1) * 0.5 + 0.0001) * 0.5, T - 0.015, w);
      if (o === 'cup') out.push(<rect key={`o${i}`} x={q.x - 8 * k} y={q.y - 16 * k} width={16 * k} height={16 * k} rx={3} fill="#E6E0D4" />);
      if (o === 'plate') out.push(<ellipse key={`o${i}`} cx={q.x} cy={q.y - 2} rx={22 * k} ry={6 * k} fill="#F2EEE6" />);
      if (o === 'candle') {
        out.push(
          <g key={`o${i}`}>
            <rect x={q.x - 4 * k} y={q.y - 24 * k} width={8 * k} height={24 * k} fill="#F2E8D0" />
            <ellipse cx={q.x} cy={q.y - 30 * k} rx={4 * k} ry={7 * k} fill="#FFD27A" />
            <Glow x={q.x} y={q.y - 30 * k} r={70 * k} o={0.6} />
          </g>,
        );
        c.lights.push([q.x, q.y - 30 * k, 130 * k]);
      }
      if (o === 'lamp') {
        out.push(
          <g key={`o${i}`}>
            <path d={`M ${q.x} ${q.y} L ${q.x} ${q.y - 40 * k}`} stroke="#C9B48A" strokeWidth={4 * k} />
            <path d={`M ${q.x - 22 * k} ${q.y - 40 * k} L ${q.x + 22 * k} ${q.y - 40 * k} L ${q.x + 14 * k} ${q.y - 56 * k} L ${q.x - 14 * k} ${q.y - 56 * k} Z`} fill="#2E6A4A" />
            <Glow x={q.x} y={q.y - 36 * k} r={90 * k} o={0.55} />
          </g>,
        );
        c.lights.push([q.x, q.y - 30 * k, 160 * k]);
      }
      if (o === 'books') out.push(<g key={`o${i}`}>{[0, 1, 2].map((j) => <rect key={j} x={q.x - 22 * k} y={q.y - (8 + j * 8) * k} width={44 * k - j * 4} height={8 * k} fill={BOOK[(j + i) % BOOK.length]} />)}</g>);
      if (o === 'laptop') out.push(<g key={`o${i}`}><rect x={q.x - 26 * k} y={q.y - 34 * k} width={52 * k} height={34 * k} rx={3} fill="#8A8EA6" /><circle cx={q.x} cy={q.y - 18 * k} r={4 * k} fill="#E6E0D4" opacity={0.7} /></g>);
      if (o === 'flask') out.push(<path key={`o${i}`} d={`M ${q.x - 5 * k} ${q.y - 30 * k} L ${q.x - 5 * k} ${q.y - 18 * k} L ${q.x - 16 * k} ${q.y} L ${q.x + 16 * k} ${q.y} L ${q.x + 5 * k} ${q.y - 18 * k} L ${q.x + 5 * k} ${q.y - 30 * k} Z`} fill={['#5AB08A', '#E9A84A', '#4A9AD0'][i % 3]} opacity={0.85} />);
      if (o === 'magazines') out.push(<g key={`o${i}`}><rect x={q.x - 26 * k} y={q.y - 5 * k} width={36 * k} height={5 * k} fill="#D9534F" transform={`rotate(-8 ${q.x} ${q.y})`} /><rect x={q.x - 6 * k} y={q.y - 4 * k} width={34 * k} height={4 * k} fill="#4A7AA0" /></g>);
    });
    return <g key={key}>{out}</g>;
  },
  // a desk facing the back wall, with a monitor (we see its screen) and a worker from behind
  desk: (c, p, key) => {
    const { R, t, seed } = c;
    const u = p.u as number;
    const w = p.w as number;
    const hw = p.wd ?? 0.08;
    const T = 0.8;
    const k = ksc(R, w);
    const scr = R.P(u, T - 0.015, w - 0.02);
    c.lights.push([scr.x, scr.y - 50 * k, 150 * k]);
    const out: React.ReactNode[] = [
      <FloorShadow key="sh" r={R} u={[u - hw, u + hw]} w={[w - 0.04, w + 0.03]} o={0.3} />,
      <rect key="mn" x={scr.x - 46 * k} y={scr.y - 70 * k} width={92 * k} height={58 * k} rx={4} fill="#1E1E24" />,
      <rect key="ms" x={scr.x - 41 * k} y={scr.y - 65 * k} width={82 * k} height={48 * k} fill={['#4A7AB0', '#5AA08A', '#B07A4A'][Math.floor(rnd(seed, u * 100) * 3)]} opacity={0.85} />,
      <rect key="mk" x={scr.x - 4 * k} y={scr.y - 12 * k} width={8 * k} height={12 * k} fill="#2A2A32" />,
    ];
    if (p.partition) out.unshift(<Box key="pt" r={R} u={[u - hw - 0.01, u + hw + 0.01]} v={[0.6, 1]} w={[w - 0.05, w - 0.04]} front={p.partition} side="#3A4048" top="#6A7078" />);
    out.push(<Box key="tp" r={R} u={[u - hw, u + hw]} v={[T - 0.015, T]} w={[w - 0.04, w + 0.03]} front="#5B4038" top={p.c ?? '#B9AE9C'} side="#4A3430" />);
    out.push(<Box key="ped" r={R} u={[u + hw - 0.03, u + hw - 0.002]} v={[T, 1]} w={[w + 0.0, w + 0.03]} front="#4A4E56" side="#3A3E46" />);
    if (p.worker !== false) {
      const st = stand(R, u, w + 0.06);
      out.push(<Kid key="kd" x={st.x} y={R.P(u, 0.88, w + 0.06).y} s={st.scale * 0.95} look={KIDS[Math.floor(rnd(seed, u * 37) * KIDS.length)]} turn={Math.sin(t / 61 + u * 9) > 0.85 ? 1 : 0} t={t} />);
    }
    return <g key={key}>{out}</g>;
  },
  sofa: (c, p, key) => {
    const { R } = c;
    const [a, b] = p.u;
    const w = p.w ?? 0.04;
    const col = p.c ?? '#6A4A5A';
    return (
      <g key={key}>
        <FloorShadow r={R} u={[a, b]} w={[w, w + 0.12]} o={0.4} />
        <Box r={R} u={[a, b]} v={[0.66, 0.88]} w={[w, w + 0.035]} front={col} side="#4A3440" top="#7A5A6A" />
        <Box r={R} u={[a, b]} v={[0.82, 0.97]} w={[w + 0.035, w + 0.12]} front="#5A3E4C" side="#4A3440" top={col} />
        {[0, 1, 2].map((i) => {
          const u0 = lerp(a + 0.02, b - 0.02, i / 3) + 0.004;
          const u1 = lerp(a + 0.02, b - 0.02, (i + 1) / 3) - 0.004;
          return <Box key={i} r={R} u={[u0, u1]} v={[0.79, 0.83]} w={[w + 0.035, w + 0.115]} front="#7A5A6A" top="#8A6A7A" side="#5A3E4C" />;
        })}
        <Box r={R} u={[a - 0.005, a + 0.025]} v={[0.74, 0.97]} w={[w, w + 0.12]} front="#5A3E4C" side="#4A3440" top={col} />
        <Box r={R} u={[b - 0.025, b + 0.005]} v={[0.74, 0.97]} w={[w, w + 0.12]} front="#5A3E4C" side="#4A3440" top={col} />
        <Box r={R} u={[a + 0.06, a + 0.12]} v={[0.7, 0.8]} w={[w + 0.04, w + 0.06]} front="#E9C46A" side="#C9A44A" top="#F2D48A" />
      </g>
    );
  },
  rug: (c, p, key) => {
    const { R } = c;
    const [a, b] = p.u;
    const [w0, w1] = p.w;
    return (
      <g key={key}>
        <polygon points={R.Q([[a, 1, w0], [b, 1, w0], [b, 1, w1], [a, 1, w1]])} fill={p.c ?? '#7A4A4A'} opacity={0.85} />
        <polygon points={R.Q([[a + 0.02, 1, w0 + 0.02], [b - 0.02, 1, w0 + 0.02], [b - 0.02, 1, w1 - 0.02], [a + 0.02, 1, w1 - 0.02]])} fill="none" stroke="#E9C46A" strokeWidth={3} opacity={0.5} />
      </g>
    );
  },
  tvunit: (c, p, key) => {
    const { R, t } = c;
    const [a, b] = p.u;
    const tv0 = R.P(a + 0.04, 0.42, 0);
    const tv1 = R.P(b - 0.04, 0.72, 0);
    c.lights.push([(tv0.x + tv1.x) / 2, (tv0.y + tv1.y) / 2, (tv1.x - tv0.x) * 1.1]);
    return (
      <g key={key}>
        <rect x={tv0.x - 8} y={tv0.y - 8} width={tv1.x - tv0.x + 16} height={tv1.y - tv0.y + 16} rx={4} fill="#121216" />
        <rect x={tv0.x} y={tv0.y} width={tv1.x - tv0.x} height={tv1.y - tv0.y} fill="#2A4A6A" />
        <rect x={tv0.x} y={tv0.y + (tv1.y - tv0.y) * 0.62} width={tv1.x - tv0.x} height={(tv1.y - tv0.y) * 0.38} fill="#3A6A4A" />
        <circle cx={tv0.x + (tv1.x - tv0.x) * (0.25 + 0.5 * ((t / 240) % 1))} cy={tv0.y + (tv1.y - tv0.y) * 0.4} r={14} fill="#F2D9A0" />
        <Glow x={(tv0.x + tv1.x) / 2} y={(tv0.y + tv1.y) / 2} r={(tv1.x - tv0.x) * 0.8} kind="cool" o={0.3} />
        <Box r={R} u={[a, b]} v={[0.82, 1]} w={[0, 0.06]} front="#4A3430" side="#33231F" top="#6A4E40" />
      </g>
    );
  },
  bed: (c, p, key) => {
    const { R } = c;
    const [a, b] = p.u;
    const [w0, w1] = p.w ?? [0.06, 0.34];
    return (
      <g key={key}>
        <FloorShadow r={R} u={[a, b]} w={[w0, w1]} o={0.4} />
        <Box r={R} u={[a, b]} v={[0.76, 0.84]} w={[w0, w1]} front="#8A9298" side="#6A7278" top="#9AA2A8" />
        <Box r={R} u={[a + 0.004, b - 0.004]} v={[0.72, 0.77]} w={[w0 + 0.005, w1 - 0.005]} front="#E6EAEA" side="#C9CFCF" top="#F2F4F2" />
        <Box r={R} u={[a + 0.004, b - 0.004]} v={[0.71, 0.76]} w={[w0 + 0.09, w1 - 0.004]} front={p.c ?? '#6A9AB0'} side="#4A7A90" top={p.c ?? '#7AAAC0'} />
        <Box r={R} u={[a + 0.02, b - 0.02]} v={[0.66, 0.72]} w={[w0 + 0.01, w0 + 0.07]} front="#F2F4F2" top="#FFFFFF" side="#D9DEDE" />
        <Box r={R} u={[a - 0.004, b + 0.004]} v={[0.5, 0.84]} w={[w0 - 0.012, w0]} front="#7A848A" side="#5A6268" top="#8A9298" />
        {[a + 0.01, b - 0.01].map((u, i) => {
          const q = R.P(u, 1, w1 - 0.01);
          return <circle key={i} cx={q.x} cy={q.y - 8} r={9 * ksc(R, w1)} fill="#2A2A32" />;
        })}
        {[a, b].map((u, i) => (
          <polygon key={`r${i}`} points={R.Q([[u, 0.68, w0 + 0.1], [u, 0.68, w1 - 0.06], [u, 0.7, w1 - 0.06], [u, 0.7, w0 + 0.1]])} fill="#C9D0D4" />
        ))}
        {[a, b].map((u, i) => {
          const l0 = R.P(u, 0.84, w1 - 0.01);
          const l1 = R.P(u, 1, w1 - 0.01);
          return <path key={`l${i}`} d={`M ${l0.x} ${l0.y} L ${l1.x} ${l1.y - 14}`} stroke="#6A7278" strokeWidth={6} />;
        })}
      </g>
    );
  },
  // a monitor on a stand (a heart-rate line) and/or a drip stand
  ward: (c, p, key) => {
    const { R, t } = c;
    const u = p.u as number;
    const w = p.w as number;
    const k = ksc(R, w);
    const f = R.P(u, 1, w);
    const top = R.P(u, 0.32, w);
    const sx = top.x - 54 * k, sy = top.y, sw = 108 * k, sh = 70 * k;
    c.lights.push([top.x, top.y + sh / 2, 160 * k]);
    return (
      <g key={key}>
        <path d={`M ${f.x} ${f.y} L ${f.x} ${top.y + sh}`} stroke="#8A9298" strokeWidth={6 * k} />
        <path d={`M ${f.x - 30 * k} ${f.y} L ${f.x + 30 * k} ${f.y}`} stroke="#6A7278" strokeWidth={6 * k} />
        <rect x={sx - 6} y={sy - 6} width={sw + 12} height={sh + 12} rx={5} fill="#2A2E34" />
        <rect x={sx} y={sy} width={sw} height={sh} fill="#0E1A16" />
        <path d={Array.from({ length: 30 }).map((_, i) => { const ph = (i + t * 0.5) % 12; const yy = sy + sh * 0.55 - (ph < 1 ? sh * 0.35 : ph < 2 ? -sh * 0.15 : 0); return `${i ? 'L' : 'M'} ${(sx + (sw * i) / 29).toFixed(1)} ${yy.toFixed(1)}`; }).join(' ')} stroke="#5AE08A" strokeWidth={3} fill="none" />
        <text x={sx + sw - 6} y={sy + 18 * k} textAnchor="end" fontFamily={FONT.ui} fontSize={14 * k} fill="#5AE08A">72</text>
        {p.drip ? (
          <g>
            <path d={`M ${f.x + 50 * k} ${f.y} L ${f.x + 50 * k} ${top.y - 40 * k} M ${f.x + 30 * k} ${top.y - 40 * k} L ${f.x + 70 * k} ${top.y - 40 * k}`} stroke="#B9C0C4" strokeWidth={5 * k} />
            <rect x={f.x + 56 * k} y={top.y - 36 * k} width={26 * k} height={40 * k} rx={6} fill="#CFE4E8" opacity={0.7} />
          </g>
        ) : null}
      </g>
    );
  },
  // a privacy curtain on a ceiling rail
  curtain: (c, p, key) => {
    const { R } = c;
    const u = p.u as number;
    const [w0, w1] = p.w ?? [0.04, 0.3];
    const col = p.c ?? '#7AA0A8';
    const n = 8;
    return (
      <g key={key}>
        <polygon points={R.Q([[u, 0.08, w0], [u, 0.08, w1], [u, 0.095, w1], [u, 0.095, w0]])} fill="#8A9298" />
        {Array.from({ length: n }).map((_, i) => {
          const wa = lerp(w0, w1, i / n);
          const wb = lerp(w0, w1, (i + 1) / n);
          return <polygon key={i} points={R.Q([[u, 0.1, wa], [u, 0.1, wb], [u, 0.9, wb], [u, 0.9, wa]])} fill={i % 2 ? col : '#000'} opacity={i % 2 ? 0.95 : 0.12} />;
        })}
        <polygon points={R.Q([[u, 0.1, w0], [u, 0.1, w1], [u, 0.9, w1], [u, 0.9, w0]])} fill={col} opacity={0.55} />
      </g>
    );
  },
  // a supermarket aisle (gondola) running from the back toward the camera
  aisle: (c, p, key) => {
    const { R, seed } = c;
    const [a, b] = p.u;
    const [w0, w1] = p.w ?? [0.06, 0.4];
    const top = p.top ?? 0.4;
    const L = (a + b) / 2 < 0.5;
    const face = L ? b : a;
    const out: React.ReactNode[] = [<Box key="b" r={R} u={[a, b]} v={[top, 1]} w={[w0, w1]} front="#C9CFCF" side="#8A9298" top="#B9C0C4" />];
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      const vb = top + ((1 - top) * (r + 1)) / rows - 0.02;
      out.push(<polygon key={`s${r}`} points={R.Q([[face, vb, w0], [face, vb, w1], [face, vb + 0.014, w1], [face, vb + 0.014, w0]])} fill="#E6EAEA" />);
      const n = 18;
      for (let i = 0; i < n; i++) {
        const wa = lerp(w0, w1, i / n) + 0.003;
        const wb = lerp(w0, w1, (i + 1) / n) - 0.003;
        const ht = ((1 - top) / rows) * (0.45 + 0.4 * rnd(seed + r, i));
        out.push(<polygon key={`i${r}-${i}`} points={R.Q([[face, vb - ht, wa], [face, vb - ht, wb], [face, vb, wb], [face, vb, wa]])} fill={GOODS[Math.floor(rnd(seed + r * 3, i + a * 50) * GOODS.length)]} />);
        if (i % 6 === 2) out.push(<polygon key={`p${r}-${i}`} points={R.Q([[face, vb + 0.002, wa], [face, vb + 0.002, wb + 0.01], [face, vb + 0.013, wb + 0.01], [face, vb + 0.013, wa]])} fill="#F2D96A" />);
      }
    }
    const qs = R.P((a + b) / 2, top - 0.1, (w0 + w1) / 2);
    const ks = ksc(R, (w0 + w1) / 2);
    if (p.sign && !fitSign(c.view, { x0: qs.x - 70 * ks, y0: qs.y - 22 * ks, x1: qs.x + 70 * ks, y1: qs.y + 18 * ks })[1]) {
      const q = qs;
      const k = ks;
      out.push(
        <g key="sg" data-wi="sign">
          <path d={`M ${q.x} ${R.P((a + b) / 2, 0, (w0 + w1) / 2).y} L ${q.x} ${q.y - 20 * k}`} stroke="#8A9298" strokeWidth={3} />
          <rect x={q.x - 70 * k} y={q.y - 22 * k} width={140 * k} height={40 * k} rx={4} fill="#D9534F" />
          <text x={q.x} y={q.y + 8 * k} textAnchor="middle" fontFamily={FONT.title} fontWeight={800} fontSize={24 * k} fill="#FFFFFF">{p.sign}</text>
        </g>,
      );
    }
    return <g key={key}>{out}</g>;
  },
  // a glass-door fridge run on the back wall (shops), lit from inside
  chiller: (c, p, key) => {
    const { R, seed } = c;
    const [a, b] = p.u;
    const out: React.ReactNode[] = [<Box key="b" r={R} u={[a, b]} v={[0.22, 1]} w={[0, 0.07]} front="#2A3038" side="#20242A" top="#3A4048" />];
    const n = Math.max(2, Math.round((b - a) / 0.1));
    for (let i = 0; i < n; i++) {
      const u0 = lerp(a, b, i / n) + 0.006;
      const u1 = lerp(a, b, (i + 1) / n) - 0.006;
      const g0 = R.P(u0, 0.26, 0.07);
      const g1 = R.P(u1, 0.96, 0.07);
      out.push(<rect key={`g${i}`} x={g0.x} y={g0.y} width={g1.x - g0.x} height={g1.y - g0.y} fill="#DCEEF0" opacity={0.55} />);
      for (let r = 0; r < 4; r++) {
        const y = lerp(g0.y, g1.y, (r + 1) / 4) - 4;
        out.push(<rect key={`s${i}-${r}`} x={g0.x} y={y} width={g1.x - g0.x} height={4} fill="#8A9298" />);
        for (let j = 0; j < 5; j++) {
          const bw = (g1.x - g0.x) / 5;
          const h = (g1.y - g0.y) / 4 * (0.5 + 0.35 * rnd(seed + i, r * 5 + j));
          out.push(<rect key={`b${i}-${r}-${j}`} x={g0.x + j * bw + 3} y={y - h} width={bw - 6} height={h} rx={3} fill={GOODS[Math.floor(rnd(seed + 40 + i, r * 5 + j) * GOODS.length)]} opacity={0.9} />);
        }
      }
      out.push(<rect key={`h${i}`} x={g1.x - 10} y={lerp(g0.y, g1.y, 0.4)} width={5} height={60} rx={2} fill="#E6EAEA" />);
      out.push(<path key={`r${i}`} d={`M ${g0.x + 8} ${g1.y - 20} L ${g0.x + (g1.x - g0.x) * 0.6} ${g0.y + 10}`} stroke="#FFFFFF" strokeWidth={10} opacity={0.15} />);
      c.lights.push([(g0.x + g1.x) / 2, (g0.y + g1.y) / 2, (g1.x - g0.x) * 1.1]);
    }
    const q0 = R.P(a, 0.22, 0.07);
    out.push(<rect key="hd" x={q0.x} y={q0.y} width={R.P(b, 0.22, 0.07).x - q0.x} height={26} fill={p.c ?? '#3A6AA0'} />);
    out.push(<Glow key="gl" x={(R.P(a, 0.5, 0.07).x + R.P(b, 0.5, 0.07).x) / 2} y={R.P(a, 0.6, 0.07).y} r={(R.P(b, 0.5, 0.07).x - R.P(a, 0.5, 0.07).x) * 0.6} kind="cool" o={0.35} />);
    return <g key={key}>{out}</g>;
  },
  cart: (c, p, key) => {
    const { R } = c;
    const q = R.P(p.u, 1, p.w);
    const k = ksc(R, p.w) * 0.9;
    return (
      <g key={key}>
        <ellipse cx={q.x} cy={q.y} rx={60 * k} ry={10 * k} fill="#000" opacity={0.3} />
        <path d={`M ${q.x - 50 * k} ${q.y - 120 * k} L ${q.x + 46 * k} ${q.y - 120 * k} L ${q.x + 36 * k} ${q.y - 50 * k} L ${q.x - 42 * k} ${q.y - 50 * k} Z`} fill="none" stroke="#B9C0C4" strokeWidth={5 * k} />
        {[-30, -10, 10, 30].map((dx) => <path key={dx} d={`M ${q.x + dx * k} ${q.y - 120 * k} L ${q.x + dx * 0.85 * k} ${q.y - 50 * k}`} stroke="#B9C0C4" strokeWidth={2.5 * k} />)}
        <rect x={q.x - 36 * k} y={q.y - 140 * k} width={30 * k} height={30 * k} fill="#E9C46A" />
        <rect x={q.x - 2 * k} y={q.y - 134 * k} width={24 * k} height={22 * k} fill="#4A9A7A" />
        <path d={`M ${q.x - 42 * k} ${q.y - 50 * k} L ${q.x - 36 * k} ${q.y - 10 * k} M ${q.x + 36 * k} ${q.y - 50 * k} L ${q.x + 30 * k} ${q.y - 10 * k} M ${q.x + 46 * k} ${q.y - 120 * k} L ${q.x + 66 * k} ${q.y - 136 * k}`} stroke="#B9C0C4" strokeWidth={5 * k} />
        <circle cx={q.x - 36 * k} cy={q.y - 6 * k} r={7 * k} fill="#2A2A32" />
        <circle cx={q.x + 30 * k} cy={q.y - 6 * k} r={7 * k} fill="#2A2A32" />
      </g>
    );
  },
  treadmill: (c, p, key) => {
    const { R, t } = c;
    const u = p.u as number;
    const w = p.w as number;
    const k = ksc(R, w);
    const out: React.ReactNode[] = [
      <FloorShadow key="sh" r={R} u={[u - 0.045, u + 0.045]} w={[w - 0.1, w + 0.02]} o={0.4} />,
      <Box key="dk" r={R} u={[u - 0.04, u + 0.04]} v={[0.95, 1]} w={[w - 0.1, w + 0.02]} front="#2A2A32" side="#1E1E24" top="#3A3A44" />,
    ];
    for (let i = 0; i < 6; i++) {
      const ww = w - 0.1 + ((i / 6 + (t * 0.02) % (1 / 6)) % 1) * 0.12;
      const a = R.P(u - 0.035, 0.95, ww);
      const b = R.P(u + 0.035, 0.95, ww);
      out.push(<path key={`b${i}`} d={`M ${a.x} ${a.y} L ${b.x} ${b.y}`} stroke="#4A4A56" strokeWidth={2} />);
    }
    const c0 = R.P(u, 0.62, w - 0.1);
    [-1, 1].forEach((s) => {
      const f = R.P(u + s * 0.04, 0.95, w - 0.09);
      const h = R.P(u + s * 0.04, 0.68, w - 0.09);
      const h2 = R.P(u + s * 0.04, 0.68, w - 0.04);
      out.push(<path key={`u${s}`} d={`M ${f.x} ${f.y} L ${h.x} ${h.y} L ${h2.x} ${h2.y}`} stroke="#6A6E78" strokeWidth={6 * k} fill="none" strokeLinecap="round" />);
    });
    out.push(<rect key="cn" x={c0.x - 40 * k} y={c0.y - 26 * k} width={80 * k} height={30 * k} rx={5} fill="#1E1E24" />);
    out.push(<rect key="cs" x={c0.x - 30 * k} y={c0.y - 20 * k} width={60 * k} height={16 * k} fill="#E06A4A" opacity={0.85} />);
    return <g key={key}>{out}</g>;
  },
  weightbench: (c, p, key) => {
    const { R } = c;
    const u = p.u as number;
    const w = p.w as number;
    const k = ksc(R, w);
    const r0 = R.P(u - 0.07, 0.62, w - 0.03);
    const r1 = R.P(u + 0.07, 0.62, w - 0.03);
    return (
      <g key={key}>
        <FloorShadow r={R} u={[u - 0.03, u + 0.03]} w={[w - 0.04, w + 0.06]} o={0.4} />
        <Box r={R} u={[u - 0.02, u + 0.02]} v={[0.86, 0.9]} w={[w - 0.03, w + 0.06]} front="#2A2A32" top="#A83A3A" side="#1E1E24" />
        {[u - 0.05, u + 0.05].map((uu, i) => {
          const f = R.P(uu, 1, w - 0.03);
          const tp = R.P(uu, 0.6, w - 0.03);
          return <path key={i} d={`M ${f.x} ${f.y} L ${tp.x} ${tp.y}`} stroke="#6A6E78" strokeWidth={7 * k} />;
        })}
        <path d={`M ${r0.x - 30 * k} ${r0.y} L ${r1.x + 30 * k} ${r1.y}`} stroke="#B9C0C4" strokeWidth={6 * k} />
        {[r0.x - 18 * k, r1.x + 18 * k].map((x, i) => (
          <g key={`p${i}`}>
            <ellipse cx={x} cy={r0.y} rx={10 * k} ry={34 * k} fill="#1E2028" stroke="#3A3E48" strokeWidth={2} />
            <ellipse cx={x + (i ? 10 : -10) * k} cy={r0.y} rx={8 * k} ry={26 * k} fill="#1E2028" stroke="#3A3E48" strokeWidth={2} />
          </g>
        ))}
      </g>
    );
  },
  mat: (c, p, key) => <polygon key={key} points={c.R.Q([[p.u[0], 1, p.w[0]], [p.u[1], 1, p.w[0]], [p.u[1], 1, p.w[1]], [p.u[0], 1, p.w[1]]])} fill={p.c ?? '#3A6A8A'} opacity={0.9} />,
  // posts and a sagging rope (banks, cinemas)
  rope: (c, p, key) => {
    const { R } = c;
    const [a, b] = p.u;
    const w = p.w as number;
    const n = p.n ?? 3;
    const out: React.ReactNode[] = [];
    const posts = Array.from({ length: n }).map((_, i) => lerp(a, b, i / (n - 1)));
    const k = ksc(R, w);
    posts.forEach((u, i) => {
      const f = R.P(u, 1, w);
      const tp = R.P(u, 0.8, w);
      if (i < n - 1) {
        const t2 = R.P(posts[i + 1], 0.8, w);
        out.push(<path key={`r${i}`} d={`M ${tp.x} ${tp.y} Q ${(tp.x + t2.x) / 2} ${tp.y + 40 * k} ${t2.x} ${t2.y}`} stroke={p.c ?? '#A8323E'} strokeWidth={7 * k} fill="none" />);
      }
      out.push(
        <g key={`p${i}`}>
          <ellipse cx={f.x} cy={f.y} rx={20 * k} ry={6 * k} fill="#C9B48A" />
          <path d={`M ${f.x} ${f.y} L ${tp.x} ${tp.y}`} stroke="#C9B48A" strokeWidth={6 * k} />
          <circle cx={tp.x} cy={tp.y} r={7 * k} fill="#E6D4A0" />
        </g>,
      );
    });
    return <g key={key}>{out}</g>;
  },
  // a row of joined waiting-room chairs against the back wall
  seats: (c, p, key) => {
    const { R } = c;
    const [a, b] = p.u;
    const w = p.w ?? 0.03;
    const n = p.n ?? 5;
    const col = p.c ?? '#3A6A8A';
    const out: React.ReactNode[] = [<Box key="rail" r={R} u={[a, b]} v={[0.86, 0.88]} w={[w, w + 0.06]} front="#6A7078" side="#4A4E56" />];
    for (let i = 0; i < n; i++) {
      const u0 = lerp(a, b, i / n) + 0.004;
      const u1 = lerp(a, b, (i + 1) / n) - 0.004;
      out.push(<Box key={`bk${i}`} r={R} u={[u0, u1]} v={[0.66, 0.82]} w={[w, w + 0.012]} front={col} side="#2A4A6A" />);
      out.push(<Box key={`st${i}`} r={R} u={[u0, u1]} v={[0.82, 0.85]} w={[w + 0.012, w + 0.06]} front="#2A4A6A" top={col} side="#2A4A6A" />);
    }
    [a + 0.01, b - 0.01].forEach((u, i) => {
      const f = R.P(u, 1, w + 0.05);
      const tp = R.P(u, 0.88, w + 0.05);
      out.push(<path key={`l${i}`} d={`M ${f.x} ${f.y} L ${tp.x} ${tp.y}`} stroke="#4A4E56" strokeWidth={6} />);
    });
    return <g key={key}>{out}</g>;
  },
  cooler: (c, p, key) => {
    const { R } = c;
    const q = R.P(p.u, 1, p.w);
    const k = ksc(R, p.w) * 0.9;
    return (
      <g key={key}>
        <ellipse cx={q.x} cy={q.y} rx={40 * k} ry={8 * k} fill="#000" opacity={0.3} />
        <rect x={q.x - 30 * k} y={q.y - 150 * k} width={60 * k} height={150 * k} rx={4} fill="#D9DEDE" />
        <rect x={q.x - 30 * k} y={q.y - 150 * k} width={14 * k} height={150 * k} fill="#000" opacity={0.1} />
        <rect x={q.x - 8 * k} y={q.y - 110 * k} width={16 * k} height={10 * k} fill="#4A7AA0" />
        <path d={`M ${q.x - 26 * k} ${q.y - 150 * k} L ${q.x - 24 * k} ${q.y - 200 * k} Q ${q.x} ${q.y - 222 * k} ${q.x + 24 * k} ${q.y - 200 * k} L ${q.x + 26 * k} ${q.y - 150 * k} Z`} fill="#7AB8E0" opacity={0.75} />
      </g>
    );
  },
  vending: (c, p, key) => {
    const { R, seed } = c;
    const u = p.u as number;
    const w0 = p.w ?? 0.02;
    const out: React.ReactNode[] = [<Box key="b" r={R} u={[u - 0.05, u + 0.05]} v={[0.3, 1]} w={[w0, w0 + 0.07]} front={p.c ?? '#A8323E'} side="#7A2430" top="#B8424E" />];
    const g0 = R.P(u - 0.042, 0.35, w0 + 0.07);
    const g1 = R.P(u + 0.02, 0.85, w0 + 0.07);
    out.push(<rect key="g" x={g0.x} y={g0.y} width={g1.x - g0.x} height={g1.y - g0.y} fill="#DCEEF0" opacity={0.7} />);
    for (let r = 0; r < 5; r++)
      for (let j = 0; j < 4; j++) {
        const bw = (g1.x - g0.x) / 4;
        const bh = (g1.y - g0.y) / 5;
        out.push(<rect key={`i${r}${j}`} x={g0.x + j * bw + 3} y={g0.y + r * bh + bh * 0.3} width={bw - 6} height={bh * 0.6} rx={2} fill={GOODS[Math.floor(rnd(seed + r, j + 7) * GOODS.length)]} />);
      }
    c.lights.push([(g0.x + g1.x) / 2, (g0.y + g1.y) / 2, 220]);
    out.push(<Glow key="gl" x={(g0.x + g1.x) / 2} y={(g0.y + g1.y) / 2} r={200} kind="cool" o={0.3} />);
    return <g key={key}>{out}</g>;
  },
  popcorn: (c, p, key) => {
    const { R, t } = c;
    const u = p.u as number;
    const w = p.w ?? 0.03;
    const g0 = R.P(u - 0.045, 0.42, w + 0.06);
    const g1 = R.P(u + 0.045, 0.7, w + 0.06);
    c.lights.push([(g0.x + g1.x) / 2, (g0.y + g1.y) / 2, 260]);
    return (
      <g key={key}>
        <Box r={R} u={[u - 0.05, u + 0.05]} v={[0.7, 1]} w={[w, w + 0.06]} front="#A8323E" side="#7A2430" top="#B8424E" />
        <Box r={R} u={[u - 0.05, u + 0.05]} v={[0.36, 0.42]} w={[w, w + 0.06]} front="#A8323E" side="#7A2430" top="#B8424E" />
        <rect x={g0.x} y={g0.y} width={g1.x - g0.x} height={g1.y - g0.y} fill="#FFE2A0" opacity={0.5} />
        {Array.from({ length: 34 }).map((_, i) => (
          <circle key={i} cx={g0.x + 8 + rnd(91, i) * (g1.x - g0.x - 16)} cy={g1.y - 6 - rnd(92, i) * (g1.y - g0.y) * 0.55 - (i % 9 === Math.floor(t / 4) % 9 ? 14 : 0)} r={7} fill="#FFF4D0" />
        ))}
        <Glow x={(g0.x + g1.x) / 2} y={(g0.y + g1.y) / 2} r={220} o={0.5} />
        <text x={(g0.x + g1.x) / 2} y={R.P(u, 0.395, w + 0.06).y + 2} textAnchor="middle" fontFamily={FONT.title} fontWeight={800} fontSize={20} fill="#FFE2A0">POPCORN</text>
      </g>
    );
  },
  hood: (c, p, key) => {
    const { R, t } = c;
    const [a, b] = p.u;
    const g0 = R.P(a + 0.01, 0.3, 0.1);
    const g1 = R.P(b - 0.01, 0.68, 0.1);
    return (
      <g key={key}>
        <Box r={R} u={[a, b]} v={[0.14, 0.3]} w={[0, 0.1]} front="#C9CFCF" side="#8A9298" />
        <Box r={R} u={[a, b]} v={[0.7, 1]} w={[0, 0.1]} front="#B9C0C4" side="#8A9298" />
        <Box r={R} u={[a - 0.005, b + 0.005]} v={[0.68, 0.7]} w={[0, 0.11]} front="#2A2E34" top="#3A3E44" side="#2A2E34" rim />
        <rect x={g0.x} y={g0.y} width={g1.x - g0.x} height={g1.y - g0.y} fill="#BFD8E0" opacity={0.22} />
        <rect x={g0.x} y={g0.y} width={g1.x - g0.x} height={g1.y - g0.y} fill="none" stroke="#8A9298" strokeWidth={6} />
        {[0.3, 0.55, 0.75].map((k, i) => {
          const x = lerp(g0.x, g1.x, k);
          return (
            <g key={i}>
              <path d={`M ${x - 8} ${g1.y - 50} L ${x - 8} ${g1.y - 30} L ${x - 24} ${g1.y} L ${x + 24} ${g1.y} L ${x + 8} ${g1.y - 30} L ${x + 8} ${g1.y - 50} Z`} fill="#CFE4E8" opacity={0.5} />
              <path d={`M ${x - 18} ${g1.y - 12} L ${x + 18} ${g1.y - 12} L ${x + 24} ${g1.y} L ${x - 24} ${g1.y} Z`} fill={['#5AE08A', '#E9A84A', '#B08AE0'][i]} />
              {[0, 1].map((j) => <circle key={j} cx={x - 4 + j * 8} cy={g1.y - 20 - ((t * 1.2 + j * 9 + i * 5) % 30)} r={3} fill="#FFFFFF" opacity={0.5} />)}
            </g>
          );
        })}
      </g>
    );
  },
  plant: (c, p, key) => <FloorPlant key={key} r={c.R} u={p.u} w={p.w} size={p.size ?? 0.9} />,
  floorlamp: (c, p, key) => {
    const { R } = c;
    const f = R.P(p.u, 1, p.w);
    const tp = R.P(p.u, 0.42, p.w);
    const k = ksc(R, p.w);
    c.lights.push([tp.x, tp.y + 10, 320]);
    return (
      <g key={key}>
        <ellipse cx={f.x} cy={f.y} rx={26 * k} ry={6 * k} fill="#1E1A22" />
        <path d={`M ${f.x} ${f.y} L ${tp.x} ${tp.y}`} stroke="#1E1A22" strokeWidth={5 * k} />
        <path d={`M ${tp.x - 30 * k} ${tp.y + 4} L ${tp.x + 30 * k} ${tp.y + 4} L ${tp.x + 20 * k} ${tp.y - 40 * k} L ${tp.x - 20 * k} ${tp.y - 40 * k} Z`} fill="#F2C08A" />
        <Glow x={tp.x} y={tp.y - 10} r={240 * k * 0.6} o={0.6} />
      </g>
    );
  },
  // a background person (see Extra); seated people need a seat or table in front
  extra: (c, p, key) => {
    const { R, t, seed } = c;
    const w = p.w as number;
    let u = p.u as number;
    if (p.pose === 'walk') u = ((u + (t * (p.speed ?? 0.0016)) * (p.dir ?? 1)) % 1.1 + 1.1) % 1.1 - 0.05;
    const st = stand(R, u, w, 0.6);
    const scale = (st.scale * 378) / 462;
    const y = p.pose === 'sit' ? R.P(u, p.seat ?? 0.84, w).y : R.P(u, 1, w).y;
    const look = extraLook(seed, p.i ?? Math.round(u * 100 + w * 10), p.top);
    return <Extra key={key} x={st.x} y={y} s={scale} look={look} pose={p.pose} t={t} ph={u * 20} dir={p.dir ?? 1} prop={p.prop} />;
  },
};

// ---------------------------------------------------------------- near layer: what stands in front of the cast
export const toU = (x: number, w: number) => {
  const R = PL;
  const bxv = (x - R.vp.x) / R.s(w) + R.vp.x;
  return (bxv - R.back.x0) / (R.back.x1 - R.back.x0);
};
export const NEAR_W: [number, number] = [0.5, 0.62];
export const nearTop = (u: number, d = 0.4) => PL.P(u, NEAR_TOP - 0.02, lerp(NEAR_W[0], NEAR_W[1], d));

export const PlaceNear: React.FC<{ kind: string; x?: number; x1?: number; t?: number; items?: string[] }> = ({ kind, x = 960, x1, t = 0, items = [] }) => {
  if (!kind || kind === 'none') return null;
  const R = PL;
  // one piece in front of the whole cast: from the leftmost to the rightmost member, plus a margin
  const ua = toU(x, NEAR_W[1]);
  const ub = toU(x1 ?? x, NEAR_W[1]);
  const hw = kind === 'table' ? 0.13 : 0.2;
  const a = Math.max(0.02, Math.min(ua - hw, 0.58 - hw));
  const b = Math.min(0.98, Math.max(ub + hw, 0.42 + hw));
  const cu = (a + b) / 2;
  const T = kind === 'reception' ? 0.66 : NEAR_TOP;
  const [w0, w1] = NEAR_W;
  const look: Record<string, { front: string; top: string; side: string; edge: string }> = {
    counter: { front: '#5A4038', top: '#B9AE9C', side: '#3A2826', edge: '#8E8474' },
    reception: { front: '#3E4A52', top: '#C9CFCF', side: '#2E3840', edge: '#8A9298' },
    desk: { front: '#4A3430', top: '#7A5747', side: '#33231F', edge: '#5B4038' },
    table: { front: '#5B4038', top: '#7A5747', side: '#3A2826', edge: '#5B4038' },
    labbench: { front: '#3A4048', top: '#20242A', side: '#2A2E34', edge: '#2A2E34' },
    checkout: { front: '#4A5058', top: '#2A2A32', side: '#3A3E46', edge: '#5A6068' },
    cloth: { front: '#C9BFAE', top: '#E2DACA', side: '#A89E8E', edge: '#D2C9B8' },
  };
  const L = look[kind] ?? look.counter;
  const out: React.ReactNode[] = [];
  out.push(<FloorShadow key="sh" r={R} u={[a, b]} w={[w0, w1]} o={0.45} />);
  if (kind === 'table' || kind === 'cloth') {
    const q = R.P(cu, T, w1 - 0.02);
    const f = R.P(cu, 1, (w0 + w1) / 2);
    out.push(<path key="lg" d={`M ${q.x} ${q.y} L ${f.x} ${f.y} M ${f.x - 70} ${f.y} L ${f.x + 70} ${f.y}`} stroke="#1E1A22" strokeWidth={14} strokeLinecap="round" />);
    if (kind === 'cloth') {
      out.push(<Box key="cl" r={R} u={[a, b]} v={[T, 0.88]} w={[w0, w1]} front={L.front} side={L.side} top={L.top} />);
      const fa = R.P(a, T, w1);
      const fb = R.P(b, 0.88, w1);
      out.push(<rect key="cf" x={fa.x} y={fa.y} width={fb.x - fa.x} height={fb.y - fa.y} fill="url(#g3fadeDown)" />);
      for (let i = 1; i < 9; i++) {
        const q0 = R.P(lerp(a, b, i / 9), T + 0.03, w1);
        out.push(<path key={`fold${i}`} d={`M ${q0.x} ${q0.y} Q ${q0.x + 6} ${(q0.y + fb.y) / 2} ${q0.x - 4} ${fb.y}`} stroke="#000" strokeWidth={5} opacity={0.12} fill="none" />);
      }
      out.push(<path key="hem" d={`M ${fa.x} ${fb.y} L ${fb.x} ${fb.y}`} stroke="#8A7E6E" strokeWidth={4} opacity={0.6} />);
    }
  } else {
    out.push(<Box key="b" r={R} u={[a, b]} v={[T, 1]} w={[w0, w1]} front={L.front} side={L.side} />);
    const fa = R.P(a, T, w1);
    const fb = R.P(b, 1, w1);
    out.push(<rect key="fd" x={fa.x} y={fa.y} width={fb.x - fa.x} height={fb.y - fa.y} fill="url(#g3fadeDown)" />);
    if (kind === 'counter' || kind === 'reception')
      [0.25, 0.5, 0.75].forEach((k, i) => {
        const p0 = R.P(lerp(a, b, k), T + 0.04, w1);
        const p1 = R.P(lerp(a, b, k), 0.97, w1);
        out.push(<path key={`ln${i}`} d={`M ${p0.x} ${p0.y} L ${p1.x} ${p1.y}`} stroke="#000" strokeWidth={4} opacity={0.18} />);
      });
  }
  out.push(<Box key="tp" r={R} u={[a - 0.008, b + 0.008]} v={[T - 0.025, T]} w={[w0 - 0.02, w1 + 0.01]} front={L.edge} top={L.top} side={L.edge} rim />);
  if (kind === 'checkout') {
    for (let i = 0; i < 8; i++) {
      const ww = w0 + (((i / 8 + t * 0.004) % 1) * (w1 - w0));
      const p0 = R.P(a + 0.02, T - 0.025, ww);
      const p1 = R.P(cu - 0.02, T - 0.025, ww);
      out.push(<path key={`belt${i}`} d={`M ${p0.x} ${p0.y} L ${p1.x} ${p1.y}`} stroke="#3A3A44" strokeWidth={3} />);
    }
  }
  items.forEach((it, i) => {
    const u = lerp(a + 0.04, b - 0.04, items.length === 1 ? 0.75 : i / Math.max(1, items.length - 1));
    const q = R.P(u, T - 0.025, (w0 + w1) / 2);
    const k = ksc(R, (w0 + w1) / 2) / 1.5;
    if (it === 'register' || it === 'scanner') {
      out.push(
        <g key={`i${i}`}>
          <rect x={q.x - 40 * k} y={q.y - 100 * k} width={80 * k} height={54 * k} rx={5} fill="#1E1E24" />
          <rect x={q.x - 34 * k} y={q.y - 94 * k} width={68 * k} height={40 * k} fill={it === 'scanner' ? '#E06A4A' : '#5AC8A8'} opacity={0.8} />
          <rect x={q.x - 6 * k} y={q.y - 46 * k} width={12 * k} height={46 * k} fill="#2A2A32" />
        </g>,
      );
    } else if (it === 'cup' || it === 'mug') {
      out.push(<g key={`i${i}`}><rect x={q.x - 16 * k} y={q.y - 34 * k} width={32 * k} height={34 * k} rx={5} fill="#E6E0D4" /><path d={`M ${q.x + 16 * k} ${q.y - 26 * k} q ${14 * k} ${8 * k} 0 ${18 * k}`} stroke="#E6E0D4" strokeWidth={5 * k} fill="none" /></g>);
    } else if (it === 'plate') {
      out.push(<g key={`i${i}`}><ellipse cx={q.x} cy={q.y - 4} rx={50 * k} ry={12 * k} fill="#F2EEE6" /><ellipse cx={q.x} cy={q.y - 8} rx={26 * k} ry={7 * k} fill="#C98E58" /></g>);
    } else if (it === 'candle') {
      out.push(<g key={`i${i}`}><rect x={q.x - 6 * k} y={q.y - 40 * k} width={12 * k} height={40 * k} fill="#F2E8D0" /><ellipse cx={q.x} cy={q.y - 48 * k} rx={6 * k} ry={10 * k} fill="#FFD27A" /><Glow x={q.x} y={q.y - 48 * k} r={110 * k} o={0.6} /></g>);
    } else if (it === 'laptop') {
      out.push(<g key={`i${i}`}><polygon points={pts([{ x: q.x - 70 * k, y: q.y }, { x: q.x + 70 * k, y: q.y }, { x: q.x + 60 * k, y: q.y - 12 * k }, { x: q.x - 60 * k, y: q.y - 12 * k }])} fill="#8A8EA6" /><rect x={q.x - 62 * k} y={q.y - 96 * k} width={124 * k} height={84 * k} rx={4} fill="#6E7290" /><circle cx={q.x} cy={q.y - 56 * k} r={7 * k} fill="#E6E0D4" opacity={0.6} /></g>);
    } else if (it === 'papers') {
      out.push(<g key={`i${i}`}>{[0, 1, 2].map((j) => <rect key={j} x={q.x - 50 * k + j * 4} y={q.y - (6 + j * 5) * k} width={100 * k} height={6 * k} fill="#EDE6D6" transform={`rotate(${-4 + j * 3} ${q.x} ${q.y})`} />)}</g>);
    } else if (it === 'books') {
      out.push(<g key={`i${i}`}>{[0, 1, 2, 3].map((j) => <rect key={j} x={q.x - 50 * k + j * 3} y={q.y - (14 + j * 14) * k} width={100 * k - j * 8} height={14 * k} fill={BOOK[j * 2]} />)}</g>);
    } else if (it === 'lamp') {
      out.push(<g key={`i${i}`}><path d={`M ${q.x} ${q.y} L ${q.x} ${q.y - 70 * k}`} stroke="#C9B48A" strokeWidth={6 * k} /><path d={`M ${q.x - 40 * k} ${q.y - 70 * k} L ${q.x + 40 * k} ${q.y - 70 * k} L ${q.x + 26 * k} ${q.y - 100 * k} L ${q.x - 26 * k} ${q.y - 100 * k} Z`} fill="#2E6A4A" /><Glow x={q.x} y={q.y - 64 * k} r={170 * k} o={0.55} /></g>);
    } else if (it === 'flasks') {
      out.push(
        <g key={`i${i}`}>
          {[-50, 0, 46].map((dx, j) => (
            <g key={j}>
              <path d={`M ${q.x + dx * k - 9 * k} ${q.y - 70 * k} L ${q.x + dx * k - 9 * k} ${q.y - 40 * k} L ${q.x + dx * k - 30 * k} ${q.y} L ${q.x + dx * k + 30 * k} ${q.y} L ${q.x + dx * k + 9 * k} ${q.y - 40 * k} L ${q.x + dx * k + 9 * k} ${q.y - 70 * k} Z`} fill="#CFE4E8" opacity={0.5} />
              <path d={`M ${q.x + dx * k - 20 * k} ${q.y - 20 * k} L ${q.x + dx * k + 20 * k} ${q.y - 20 * k} L ${q.x + dx * k + 30 * k} ${q.y} L ${q.x + dx * k - 30 * k} ${q.y} Z`} fill={['#5AE08A', '#E9A84A', '#B08AE0'][j]} />
              <Glow x={q.x + dx * k} y={q.y - 12 * k} r={60 * k} kind={j === 1 ? 'warm' : 'cool'} o={0.5} />
              {[0, 1, 2].map((m) => <circle key={m} cx={q.x + dx * k - 6 * k + m * 6 * k} cy={q.y - 26 * k - ((t * 1.1 + m * 7 + j * 4) % 40) * k} r={3.5 * k} fill="#FFFFFF" opacity={0.55} />)}
            </g>
          ))}
        </g>,
      );
    } else if (it === 'bell') {
      out.push(<path key={`i${i}`} d={`M ${q.x - 22 * k} ${q.y} L ${q.x + 22 * k} ${q.y} Q ${q.x + 20 * k} ${q.y - 28 * k} ${q.x} ${q.y - 28 * k} Q ${q.x - 20 * k} ${q.y - 28 * k} ${q.x - 22 * k} ${q.y} Z`} fill="#C9B48A" />);
    } else if (it === 'groceries') {
      out.push(<g key={`i${i}`}>{[0, 1, 2].map((j) => <rect key={j} x={q.x - 70 * k + j * 46 * k} y={q.y - (30 + j * 10) * k} width={36 * k} height={(30 + j * 10) * k} rx={3} fill={GOODS[j * 2 + 1]} />)}</g>);
    }
  });
  return <g>{out}</g>;
};

// ---------------------------------------------------------------- the generator
const mirrorItem = (it: Item): Item => {
  const o: Item = { ...it };
  if (Array.isArray(o.u)) o.u = [1 - o.u[1], 1 - o.u[0]];
  else if (typeof o.u === 'number') o.u = 1 - o.u;
  if (o.side) o.side = o.side === 'R' ? 'L' : 'R';
  if (Array.isArray(o.us)) o.us = o.us.map((u: number) => 1 - u);
  if (Array.isArray(o.at)) o.at = o.at.map(([u, v, w]: number[]) => [1 - u, v, w]);
  if (o.dir) o.dir = -o.dir;
  if (o.sunU !== undefined) o.sunU = 1 - o.sunU;
  return o;
};
/** The recipe's items for this seed: optional ones kept or dropped, alternatives picked, maybe mirrored. */
export const expand = (rc: Recipe, seed: number, crowd = 1): Item[] => {
  const mirror = rnd(seed, 991) > 0.5;
  const out: Item[] = [];
  rc.items.forEach((it0, i) => {
    let it = it0;
    if (it.alt) it = it.alt[Math.floor(rnd(seed, i + 300) * it.alt.length)];
    if (it.p !== undefined && rnd(seed, i + 200) > it.p) return;
    if (it.k === 'extra' && (crowd <= 0 || (crowd < 1 && rnd(seed, i + 400) > crowd))) return;
    out.push({ ...(mirror && !it0.fixed ? mirrorItem(it) : it), i });
  });
  return out;
};

export const PlaceSet: React.FC<{ rc: Recipe; t: number; id: string; seed?: number; night?: boolean; sign?: string; crowd?: number; veil?: number; view?: View }> = ({ rc, t, id, seed = 1, night: nightOpt = false, sign, crowd = 1, veil, view }) => {
  const night = nightOpt || !!rc.night; // a recipe can be dark outside always (a spaceship: stars in the window)
  const R = PL;
  const [wall, side] = rc.walls[Math.floor(rnd(seed, 17) * rc.walls.length)];
  const ctx: Ctx = { R, t, seed, id, night, lights: [], accent: S3.warm, view };
  const items = expand(rc, seed, crowd);
  if (sign) {
    const has = items.findIndex((it) => it.k === 'sign');
    if (has >= 0) items[has] = { ...items[has], text: sign };
    else items.push({ k: 'sign', u: 0.5, v: 0.075, text: sign, size: 38 });
  }
  // draw order: wall pieces first, then everything by depth (a back counter sorts at half its depth, so people
  // standing behind it at w 0 are drawn first)
  const key = (it: Item) => (it.z !== undefined ? it.z : it.k === 'counter' ? (it.d ?? 0.12) * 0.5 : it.w === undefined || it.k.startsWith('side') ? -1 : Array.isArray(it.w) ? it.w[0] : it.w);
  const ordered = items.filter((it) => !(it.k === 'sign' && !it.text)).map((it, i) => ({ it, i })).sort((a, b) => key(a.it) - key(b.it) || a.i - b.i).map((x) => x.it);
  const drawn = ordered.map((it, i) => (P_[it.k] ? P_[it.k](ctx, it, `${it.k}${i}`) : null));
  return (
    <g>
      <RoomShell r={R} id={id} floor={rc.floor} wall={wall} side={side} floorC={rc.floorC} lines={rc.lines} ceiling={rc.ceiling} />
      {drawn}
      <LightVeil id={`${id}veil`} lights={[...ctx.lights, [960, 920, 460]]} o={(veil ?? rc.veil) * (night ? 1.25 : 1)} />
      {ctx.lights.slice(0, 6).map(([x, y, r], i) => <Glow key={`lg${i}`} x={x} y={y} r={r * 0.35} o={0.12} />)}
      <Dust t={t} seed={seed + 40} x0={560} y0={300} w={800} h={420} n={22} o={0.4} />
    </g>
  );
};
