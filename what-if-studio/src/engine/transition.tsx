import React from 'react';
import { AbsoluteFill } from 'remotion';
import { clamp, easeInOut, easeOut } from './anim';
import { useFrame } from './frame';

// Transitions between two shots: both are drawn at once for a few frames, centred on the cut, so the cut stays on its
// word and the video keeps its length (the outgoing shot simply runs on its clock a little longer). Ledger shots ask
// for one with "trans": "whip" or {"kind": "whip", "len": 10, "dir": "left", "shape": "star"}. data-blur tells the
// text check these frames are in motion, not to be read.

export type Trans = { kind: string; len?: number; dir?: 'left' | 'right' | 'up' | 'down'; shape?: 'circle' | 'diagonal' | 'star' };
export const TRANS_LEN: Record<string, number> = { whip: 10, push: 12, zoom: 14, wipe: 14, match: 6 };

const Layer: React.FC<{ style?: React.CSSProperties; children: React.ReactNode }> = ({ style, children }) => (
  <AbsoluteFill data-blur={1} style={{ overflow: 'hidden', ...style }}>{children}</AbsoluteFill>
);

/** A polygon star of radius r (px) around the middle of a w x h frame, as a CSS clip-path. */
const star = (w: number, h: number, r: number) => {
  const pts = Array.from({ length: 10 }).map((_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.45 : r;
    return `${w / 2 + Math.cos(a) * q}px ${h / 2 + Math.sin(a) * q}px`;
  });
  return `polygon(${pts.join(', ')})`;
};

/** p: 0 (all outgoing) to 1 (all incoming). */
export const TransitionView: React.FC<{ tr: Trans; p: number; id: string; out: React.ReactNode; into: React.ReactNode }> = ({ tr, p, id, out, into }) => {
  const F = useFrame();
  const dir = tr.dir ?? 'left';
  const vertical = dir === 'up' || dir === 'down';
  const sign = dir === 'left' || dir === 'up' ? -1 : 1; // the way the picture travels
  const span = vertical ? F.h : F.w;
  const move = (v: number) => (vertical ? `translateY(${v}px)` : `translateX(${v}px)`);
  const mid = Math.sin(p * Math.PI); // 0 at both ends, 1 in the middle

  if (tr.kind === 'whip' || tr.kind === 'push') {
    const e = tr.kind === 'whip' ? easeInOut(p) : easeOut(p);
    const b = tr.kind === 'whip' ? mid * 70 : 0;
    const filter = b > 1 ? `url(#tb${id})` : undefined;
    return (
      <>
        {b > 1 ? (
          <svg width={0} height={0} style={{ position: 'absolute' }}>
            <filter id={`tb${id}`} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
              <feGaussianBlur stdDeviation={vertical ? `0 ${b}` : `${b} 0`} />
            </filter>
          </svg>
        ) : null}
        <Layer style={{ transform: move(sign * e * span), filter }}>{out}</Layer>
        <Layer style={{ transform: move(-sign * (1 - e) * span), filter }}>{into}</Layer>
      </>
    );
  }
  if (tr.kind === 'zoom') {
    // through the old shot and out of the new one: it rushes past while the new shot arrives from far away
    const fade = clamp((p - 0.4) / 0.35);
    return (
      <>
        <Layer style={{ transform: `scale(${0.6 + 0.4 * easeOut(p)})`, filter: `blur(${mid * 8}px)` }}>{into}</Layer>
        <Layer style={{ transform: `scale(${1 + 3 * p * p})`, opacity: 1 - fade, filter: `blur(${mid * 10}px)` }}>{out}</Layer>
        <AbsoluteFill style={{ backgroundColor: '#FFF4DC', opacity: mid * 0.16 }} />
      </>
    );
  }
  if (tr.kind === 'wipe') {
    const e = easeInOut(p);
    const shape = tr.shape ?? 'circle';
    const far = Math.hypot(F.w, F.h) / 2;
    const clip =
      shape === 'star' ? star(F.w, F.h, e * far * 2.4)
      : shape === 'diagonal' ? `polygon(${-F.h + e * (F.w + 2 * F.h)}px 0px, ${-F.h - F.h + e * (F.w + 2 * F.h)}px ${F.h}px, ${-F.h - F.h}px ${F.h}px, ${-F.h}px 0px)`
      : `circle(${e * far}px at 50% 50%)`;
    return (
      <>
        <Layer>{out}</Layer>
        <Layer style={{ clipPath: clip }}>{into}</Layer>
        {shape === 'circle' ? (
          <svg width={F.w} height={F.h} style={{ position: 'absolute', inset: 0 }}>
            <circle cx={F.w / 2} cy={F.h / 2} r={e * far} fill="none" stroke="#FFF4DC" strokeWidth={10} opacity={mid * 0.8} />
          </svg>
        ) : null}
      </>
    );
  }
  // match: a very short dissolve; the shots themselves line up (same camera and cast position in both)
  return (
    <>
      <Layer>{out}</Layer>
      <Layer style={{ opacity: easeInOut(p) }}>{into}</Layer>
    </>
  );
};
