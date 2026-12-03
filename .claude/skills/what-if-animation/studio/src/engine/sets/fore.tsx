import React from 'react';
import { rnd } from '../anim';

// The foreground layer: dark, blurred shapes right in front of the lens at the bottom corners of the frame (grass and
// a bush outdoors; a plant and a chair back indoors). They slide faster than everything else when the camera moves,
// which is most of what makes a move read as depth. LedgerShot draws it on moving shots; opts.fore true/false forces it.

type View = { x0: number; y0: number; x1: number; y1: number };

const Grass: React.FC<{ x: number; y: number; h: number; seed: number; dir: number }> = ({ x, y, h, seed, dir }) => (
  <g>
    {Array.from({ length: 11 }).map((_, i) => {
      const bx = x + dir * i * h * 0.07;
      const bh = h * (0.5 + rnd(seed, i) * 0.5) * (1 - i * 0.045);
      const lean = dir * (rnd(seed + 1, i) - 0.3) * h * 0.35;
      return <path key={i} d={`M ${bx - h * 0.045} ${y} Q ${bx + lean * 0.3} ${y - bh * 0.55} ${bx + lean} ${y - bh} Q ${bx + lean * 0.5 + h * 0.02} ${y - bh * 0.5} ${bx + h * 0.045} ${y} Z`} />;
    })}
  </g>
);

const Bush: React.FC<{ x: number; y: number; h: number }> = ({ x, y, h }) => (
  <g>
    {[[-0.3, -0.35, 0.36], [0.15, -0.5, 0.42], [0.45, -0.3, 0.34], [0, -0.15, 0.4]].map(([dx, dy, r], i) => (
      <circle key={i} cx={x + dx * h} cy={y + dy * h} r={r * h} />
    ))}
  </g>
);

const Plant: React.FC<{ x: number; y: number; h: number; dir: number }> = ({ x, y, h, dir }) => (
  <g>
    {[-60, -35, -12, 10, 32].map((a, i) => {
      const r = (a * Math.PI) / 180;
      const L = h * (0.75 + (i % 2) * 0.2);
      const tx = x + dir * Math.sin(r) * L;
      const ty = y - Math.cos(r) * L;
      return <path key={i} d={`M ${x} ${y} Q ${(x + tx) / 2 + dir * h * 0.12} ${(y + ty) / 2} ${tx} ${ty} Q ${(x + tx) / 2 - dir * h * 0.05} ${(y + ty) / 2 + h * 0.08} ${x} ${y} Z`} />;
    })}
  </g>
);

const ChairBack: React.FC<{ x: number; y: number; h: number; dir: number }> = ({ x, y, h, dir }) => (
  <g>
    <rect x={x - h * 0.32} y={y - h * 0.62} width={h * 0.64} height={h * 0.7} rx={h * 0.12} />
    <rect x={x + dir * h * 0.2 - h * 0.04} y={y - h * 0.1} width={h * 0.08} height={h * 0.4} />
  </g>
);

/** Corner shapes for the view the shot starts on; dx, dy is how far the camera has moved since (they move more). */
export const ForeLayer: React.FC<{ view: View; outdoor: boolean; dx: number; dy: number; seed: number }> = ({ view, outdoor, dx, dy, seed }) => {
  const vw = view.x1 - view.x0;
  const vh = view.y1 - view.y0;
  const h = Math.min(vw, vh) * 0.42;
  const y = view.y1 + h * 0.08;
  const left = view.x0 + vw * 0.02;
  const right = view.x1 - vw * 0.02;
  return (
    <g transform={`translate(${-dx * 0.8} ${-dy * 0.35})`} filter="url(#blur6)" fill={outdoor ? '#16261A' : '#120C16'} opacity={0.9} data-wi="fore">
      {outdoor ? (
        <g>
          <Grass x={left - h * 0.1} y={y} h={h} seed={seed} dir={1} />
          {seed % 2 ? <Bush x={right - h * 0.1} y={y} h={h * 0.9} /> : <Grass x={right + h * 0.1} y={y} h={h * 0.85} seed={seed + 5} dir={-1} />}
        </g>
      ) : (
        <g>
          {seed % 2 ? <Plant x={left + h * 0.05} y={y} h={h} dir={1} /> : <ChairBack x={left + h * 0.1} y={y} h={h * 0.9} dir={1} />}
          {seed % 3 === 0 ? <Plant x={right - h * 0.05} y={y} h={h * 0.8} dir={-1} /> : null}
        </g>
      )}
    </g>
  );
};
