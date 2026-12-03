import React from 'react';
import { AbsoluteFill, Audio, getInputProps, staticFile, useCurrentFrame } from 'remotion';
import { TextProbe } from './textprobe';
import { clamp, lerp } from './anim';
import { KitDefs } from './kit';
import { SetDefs } from './light';
import { FrameCtx, frameOf, useFrame } from './frame';
import { Trans, TRANS_LEN, TransitionView } from './transition';

// The episode engine. An episode is a set of shots plus a timeline (written by scripts/plan.py from the voice's word
// timings). Each shot is a pure function of its own clock t, so the edit can cut back to a shot, hold it, or play it
// backwards: a segment just says which stretch of the shot's clock it shows.

export type Seg = {
  shot: string; // shot id (S1, S2...)
  a: number; // first global frame
  b: number; // first frame after it
  t0: number; // the shot's clock at a
  t1: number; // the shot's clock at b (smaller than t0 when the segment plays backwards)
  look?: string; // a named power look (rewind, freeze...) the episode defines: grade + overlay while it runs
  line?: string; // the words spoken over it (for the storyboard)
};
export type ShotInfo = { id: string; size: string; key: number; len: number; first: number; line?: string; note?: string };
export type Fx = { f: number; kind: 'flash' | 'shake'; color?: string; o?: number; len?: number; amp?: number };
export type Timeline = {
  slug: string;
  title: string;
  fps: number;
  total: number;
  segments: Seg[];
  shots: ShotInfo[];
  fx: Fx[];
  audio: { voice?: string; sfx?: string; music?: string; voiceVol?: number; sfxVol?: number; musicVol?: number };
};

/** What every shot receives: its own clock t, how long its clock runs (len), and the global frame f. */
export type ShotProps = { t: number; len: number; f: number };
export type ShotMap = Record<string, React.FC<ShotProps>>;

/** A power look: a CSS grade on the picture and an overlay on top while segments with this look run. */
export type LookDef = {
  grade?: (lv: number) => string;
  jitter?: number; // sideways picture jitter in px at full strength
  Overlay?: React.FC<{ f: number; lv: number; p: number; n: number }>; // p: progress through this run, n: which run (0, 1, 2...)
};

const segAt = (tl: Timeline, f: number) => tl.segments.find((s) => f >= s.a && f < s.b) ?? tl.segments[tl.segments.length - 1];
const clockAt = (s: Seg, f: number) => (s.t1 - s.t0 === s.b - s.a ? s.t0 + (f - s.a) : lerp(s.t0, s.t1, (f - s.a) / (s.b - s.a)));

/** Runs of neighbouring segments sharing a look, so a look spanning two shots doesn't blink at the cut. */
const lookRuns = (tl: Timeline) => {
  const runs: { look: string; a: number; b: number; n: number }[] = [];
  const count: Record<string, number> = {};
  for (const s of tl.segments) {
    if (!s.look) continue;
    const last = runs[runs.length - 1];
    if (last && last.look === s.look && last.b === s.a) last.b = s.b;
    else {
      runs.push({ look: s.look, a: s.a, b: s.b, n: count[s.look] ?? 0 });
      count[s.look] = (count[s.look] ?? 0) + 1;
    }
  }
  return runs;
};

const fxAt = (tl: Timeline, f: number) => {
  let flash: { color: string; o: number } | null = null;
  let x = 0;
  let y = 0;
  for (const e of tl.fx) {
    if (e.kind === 'flash') {
      if (f === e.f) flash = { color: e.color ?? '#FFFFFF', o: e.o ?? 0.85 };
      else if (f === e.f + 1) flash = { color: e.color ?? '#FFFFFF', o: (e.o ?? 0.85) * 0.35 };
    } else if (e.kind === 'shake') {
      const len = e.len ?? 8;
      const amp = e.amp ?? 12;
      if (f >= e.f && f < e.f + len) {
        const k = amp * (1 - (f - e.f) / len);
        x += Math.sin(f * 2.9) * k;
        y += Math.cos(f * 3.7) * k * 0.7;
      }
    }
  }
  return { flash, x, y };
};

/** The transition running at frame f, if any: its window is centred on the cut, so the cut stays on its word. */
const transAt = (tl: Timeline, tr: Record<string, Trans> | undefined, f: number) => {
  if (!tr) return null;
  for (let i = 1; i < tl.segments.length; i++) {
    const next = tl.segments[i];
    const t = tr[next.shot];
    if (!t) continue;
    const n = t.len ?? TRANS_LEN[t.kind] ?? 10;
    const a = next.a - Math.floor(n / 2);
    if (f >= a && f < a + n) return { tr: t, prev: tl.segments[i - 1], next, p: (f - a + 1) / (n + 1) };
  }
  return null;
};

/** Vignette and a fine grain that changes on twos, to take the vector edge off (the genre's finish). */
const Grade: React.FC<{ f: number; grain: boolean; vignette: boolean }> = ({ f, grain, vignette }) => {
  const F = useFrame();
  return (
  <svg width={F.w} height={F.h} viewBox={`0 0 ${F.w} ${F.h}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
    <defs>
      <radialGradient id="epVig" cx="50%" cy="50%" r="75%">
        <stop offset="55%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#000" stopOpacity={0.55} />
      </radialGradient>
      <filter id="epGrain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={Math.floor(f / 2) % 97} />
        <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.06 0" />
      </filter>
    </defs>
    {vignette ? <rect width={F.w} height={F.h} fill="url(#epVig)" /> : null}
    {grain ? <rect width={F.w} height={F.h} filter="url(#epGrain)" /> : null}
  </svg>
  );
};

/** One shot drawn in the shared defs (filters, gradients): the 1920 x 1080 world, or a portrait window onto it (frame.tsx). */
export const ShotFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const F = useFrame();
  return (
    <svg width={F.w} height={F.h} viewBox={`0 0 ${F.w} ${F.h}`}>
      <KitDefs />
      <SetDefs />
      {children}
    </svg>
  );
};

export type EpisodeProps = { timeline: Timeline; shots: ShotMap; looks?: Record<string, LookDef>; grain?: boolean; vignette?: boolean; bg?: string; overlay?: React.FC<{ f: number }>; format?: 'landscape' | 'portrait'; transitions?: Record<string, Trans> };

// scripts/textcheck.mjs renders with inputProps {textProbe: true}: every frame then reports its text problems
const PROBE = !!(getInputProps() as { textProbe?: boolean }).textProbe;

export const Episode: React.FC<EpisodeProps> = ({ timeline: tl, shots, looks = {}, grain = true, vignette = true, bg = '#0E0C1E', overlay: Over, format, transitions }) => {
  const f = useCurrentFrame();
  const F = frameOf(format);
  const seg = segAt(tl, f);
  const Shot = shots[seg.shot];
  const info = tl.shots.find((s) => s.id === seg.shot);
  const run = lookRuns(tl).find((r) => f >= r.a && f < r.b);
  const def = run ? looks[run.look] : undefined;
  const lv = run ? Math.min(clamp((f - run.a + 1) / 2), clamp((run.b - f) / 2)) : 0;
  const jitter = def?.jitter && lv > 0 ? Math.sin(f * 13.7) * def.jitter * lv : 0;
  const { flash, x, y } = fxAt(tl, f);
  const A = tl.audio;
  const tr = transAt(tl, transitions, f);
  // a shot on its own clock: the outgoing one runs on past its end, the incoming one waits at its first frame
  const draw = (s: Seg) => {
    const Sh = shots[s.shot];
    const inf = tl.shots.find((q) => q.id === s.shot);
    return <ShotFrame>{Sh ? <Sh t={Math.max(0, clockAt(s, f))} len={inf?.len ?? s.b - s.a} f={f} /> : null}</ShotFrame>;
  };
  return (
    <FrameCtx.Provider value={F}>
    <AbsoluteFill style={{ backgroundColor: bg }}>
      <AbsoluteFill style={{ transform: `translate(${x + jitter}px, ${y}px) scale(${x || y ? 1.02 : 1})`, filter: def?.grade && lv > 0 ? def.grade(lv) : undefined }}>
        {tr ? (
          <TransitionView tr={tr.tr} p={tr.p} id={tr.next.shot} out={draw(tr.prev)} into={draw(tr.next)} />
        ) : (
          <ShotFrame>{Shot ? <Shot t={clockAt(seg, f)} len={info?.len ?? seg.b - seg.a} f={f} /> : null}</ShotFrame>
        )}
      </AbsoluteFill>
      <Grade f={f} grain={grain} vignette={vignette} />
      {Over ? (
        <svg width={F.w} height={F.h} viewBox={`0 0 ${F.w} ${F.h}`} style={{ position: 'absolute', inset: 0 }}>
          <Over f={f} />
        </svg>
      ) : null}
      {def?.Overlay && run ? (
        <svg width={F.w} height={F.h} viewBox={`0 0 ${F.w} ${F.h}`} style={{ position: 'absolute', inset: 0, opacity: lv }}>
          <def.Overlay f={f} lv={lv} p={clamp((f - run.a) / (run.b - run.a))} n={run.n} />
        </svg>
      ) : null}
      {flash ? <AbsoluteFill style={{ backgroundColor: flash.color, opacity: flash.o }} /> : null}
      {PROBE ? <TextProbe f={f} /> : null}
      {A.voice ? <Audio src={staticFile(A.voice)} volume={A.voiceVol ?? 1} /> : null}
      {A.sfx ? <Audio src={staticFile(A.sfx)} volume={A.sfxVol ?? 1} /> : null}
      {A.music ? <Audio src={staticFile(A.music)} volume={A.musicVol ?? 1} /> : null}
    </AbsoluteFill>
    </FrameCtx.Provider>
  );
};

/** The storyboard: frame i is shot i at its key frame, no audio, no look. Render it with scripts/stills.mjs. */
export const Board: React.FC<{ timeline: Timeline; shots: ShotMap; grain?: boolean; vignette?: boolean; bg?: string; format?: 'landscape' | 'portrait' }> = ({ timeline: tl, shots, grain = true, vignette = true, bg = '#0E0C1E', format }) => {
  const f = useCurrentFrame();
  const info = tl.shots[Math.min(f, tl.shots.length - 1)];
  const Shot = shots[info.id];
  return (
    <FrameCtx.Provider value={frameOf(format)}>
      <AbsoluteFill style={{ backgroundColor: bg }}>
        <ShotFrame>{Shot ? <Shot t={info.key} len={info.len} f={info.first + info.key} /> : null}</ShotFrame>
        <Grade f={info.key} grain={grain} vignette={vignette} />
      </AbsoluteFill>
    </FrameCtx.Provider>
  );
};

/** Bundle an episode for the registry: the main composition and its storyboard. */
export const defineEpisode = (id: string, p: EpisodeProps) => ({
  id,
  total: p.timeline.total,
  shotCount: p.timeline.shots.length,
  width: frameOf(p.format).w,
  height: frameOf(p.format).h,
  Main: () => <Episode {...p} />,
  Board: () => <Board timeline={p.timeline} shots={p.shots} grain={p.grain} vignette={p.vignette} bg={p.bg} format={p.format} />,
});
export type EpisodeDef = ReturnType<typeof defineEpisode>;
