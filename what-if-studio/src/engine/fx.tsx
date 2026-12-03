import React from 'react';
import { clamp, easeOut, rnd } from './anim';
import { useFrame } from './frame';

// Impact effects, drawn over a ledger shot in screen space: "fx": [{"kind": "rain", "what": "cash", "at": "word"}, ...].
// speedlines (radial lines that burst and fade), shock (a ring from a head), flash (a quick white frame), rain (cash,
// bills or confetti falling from the top), sparkles (twinkles around a head or a point). A crash zoom gets speedlines
// and a shock on its own. Each is a pure function of the shot's clock.

export type FxSpec = { kind: string; at?: number; dur?: number; what?: string; on?: number; pos?: [number, number]; w?: number; h?: number; n?: number; color?: string };
type Pt = { x: number; y: number };

const Speedlines: React.FC<{ tt: number; c: Pt }> = ({ tt, c }) => {
  const F = useFrame();
  const len = 16;
  if (tt >= len) return null;
  const far = Math.hypot(F.w, F.h);
  const s = Math.floor(tt / 2);
  return (
    <g opacity={0.75 * (1 - tt / len)}>
      {Array.from({ length: 44 }).map((_, i) => {
        const a = (i / 44) * Math.PI * 2 + rnd(s + 3, i) * 0.12;
        const r0 = (0.3 + rnd(s + 5, i) * 0.16) * Math.min(F.w, F.h) * (1 + (tt / len) * 0.5);
        const w = 0.004 + rnd(s + 7, i) * 0.007;
        const p = (r: number, d: number) => `${c.x + Math.cos(a + d) * r} ${c.y + Math.sin(a + d) * r}`;
        return <path key={i} d={`M ${p(r0, 0)} L ${p(far, w)} L ${p(far, -w)} Z`} fill="#FFFFFF" />;
      })}
    </g>
  );
};

const Shock: React.FC<{ tt: number; c: Pt; color: string }> = ({ tt, c, color }) => {
  const F = useFrame();
  const p = clamp(tt / 14);
  if (p >= 1) return null;
  return <circle cx={c.x} cy={c.y} r={easeOut(p) * F.w * 0.85} fill="none" stroke={color} strokeWidth={(1 - p) * 34} opacity={(1 - p) * 0.8} />;
};

const Bit: React.FC<{ what: string; i: number }> = ({ what, i }) => {
  if (what === 'bills')
    return (
      <g>
        <rect x={-42} y={-58} width={84} height={116} rx={4} fill="#F4F0E6" />
        <rect x={-30} y={-46} width={60} height={14} fill="#D9443E" />
        {[-20, -4, 12, 28].map((y) => <rect key={y} x={-30} y={y} width={60} height={6} fill="#B8B4AC" />)}
      </g>
    );
  if (what === 'confetti') return <rect x={-16} y={-10} width={32} height={20} fill={['#FFD84A', '#E2443E', '#4AB0D8', '#4AC07A', '#F07A8A'][i % 5]} />;
  return (
    <g>
      <rect x={-64} y={-30} width={128} height={60} rx={5} fill="#5AA868" stroke="#2E6A3E" strokeWidth={4} />
      <circle r={19} fill="#8AD09A" />
      <rect x={-52} y={-20} width={16} height={40} fill="#8AD09A" opacity={0.6} />
      <rect x={36} y={-20} width={16} height={40} fill="#8AD09A" opacity={0.6} />
    </g>
  );
};

const Rain: React.FC<{ tt: number; what: string; n: number; dur: number }> = ({ tt, what, n, dur }) => {
  const F = useFrame();
  return (
    <g>
      {Array.from({ length: n }).map((_, i) => {
        const age = tt - rnd(11, i) * dur * 0.6;
        if (age < 0) return null;
        const speed = (F.h / 34) * (0.8 + rnd(12, i) * 0.6);
        const y = -120 + age * speed;
        if (y > F.h + 120) return null;
        const x = rnd(13, i) * F.w + Math.sin(age / 9 + i) * 46;
        const near = 0.75 + rnd(14, i) * 0.6;
        return (
          <g key={i} transform={`translate(${x} ${y}) rotate(${age * (4 + i % 5) + i * 40}) scale(${near * Math.max(0.2, Math.abs(Math.cos(age / 6 + i)))} ${near})`}>
            <Bit what={what} i={i} />
          </g>
        );
      })}
    </g>
  );
};

const Sparkles: React.FC<{ tt: number; c: Pt; w: number; h: number; n: number; dur: number }> = ({ tt, c, w, h, n, dur }) => (
  <g>
    {Array.from({ length: n }).map((_, i) => {
      const k = Math.max(0, Math.sin((tt + rnd(21, i) * 30) / 5)) * clamp((dur - tt) / 8);
      if (k <= 0) return null;
      const x = c.x + (rnd(22, i) - 0.5) * w;
      const y = c.y + (rnd(23, i) - 0.5) * h;
      const r = (24 + rnd(24, i) * 34) * k;
      return <path key={i} d={`M ${x} ${y - r} Q ${x} ${y} ${x + r} ${y} Q ${x} ${y} ${x} ${y + r} Q ${x} ${y} ${x - r} ${y} Q ${x} ${y} ${x} ${y - r} Z`} fill="#FFF4C8" />;
    })}
  </g>
);

export const FxView: React.FC<{ fx: FxSpec; t: number; heads: Pt[] }> = ({ fx, t, heads }) => {
  const F = useFrame();
  const tt = t - (fx.at ?? 0);
  if (tt < 0) return null;
  const c: Pt = fx.pos ? { x: fx.pos[0], y: fx.pos[1] } : heads[fx.on ?? 0] ?? { x: F.w / 2, y: F.h / 2 };
  const node = (() => {
    switch (fx.kind) {
      case 'speedlines': return <Speedlines tt={tt} c={c} />;
      case 'shock': return <Shock tt={tt} c={c} color={fx.color ?? '#FFF4DC'} />;
      case 'flash': return tt < 4 ? <rect x={0} y={0} width={F.w} height={F.h} fill={fx.color ?? '#FFFFFF'} opacity={(1 - tt / 4) * 0.7} /> : null;
      case 'rain': return <Rain tt={tt} what={fx.what ?? 'cash'} n={fx.n ?? 34} dur={fx.dur ?? 70} />;
      case 'sparkles': return <Sparkles tt={tt} c={c} w={fx.w ?? 420} h={fx.h ?? 260} n={fx.n ?? 9} dur={fx.dur ?? 60} />;
      default: return null;
    }
  })();
  return <g data-blur={1}>{node}</g>;
};
