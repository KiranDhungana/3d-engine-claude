import React from 'react';
import {
  Hero, Pose, basePose, poseAt, faceAt, kf, clamp, easeOut, easeIn, rnd, camT, LOOKS, LEG_LEN, HEAD, joints, toWorld,
  Kitchen, KitchenIsland, KITCHEN, islandTop, stand, Study, Desk, Classroom, SchoolDesk, Kid, Rooftop, Schematic, SCH, SchLabel, DrawOn,
  PizzaSlice, PizzaBox, PaperBall, Foreground, TitleCard, Glow, Sparkle, FONT, ShotProps,
} from '../../engine';

// "What if you could pause everyone but you?" Twelve shots on four sets (kitchen, classroom, study, rooftop) and the
// schematic. The power: the world freezes (the pause look grades it cold and blinks a PAUSED chip) and only Pip
// moves. Each shot is a pure function of its own clock t.

const PIP = LOOKS.pipHood;
const MO = LOOKS.mo;
const FROST = '#CFE3FF';

/** The centre of a character's head in world units. */
const headOf = (p: Pose) => toWorld(p, { x: HEAD.x, y: HEAD.y });
/** Where a hand is in world units. */
const handOf = (p: Pose, side: 'armL' | 'armR') => toWorld(p, joints(p)[side].end);

// ---------- the kitchen two-shot: Pip on the left, Mo on the right, the pizza box between them ----------
const K_PIP = stand(KITCHEN, 0.36, 0.4);
const K_MO = stand(KITCHEN, 0.66, 0.4);
const K_BOX = islandTop(0.5, 0.55);
const moReach = (t: number, frozen: boolean): Pose =>
  poseAt(frozen ? 99 : t, [
    { f: 0, p: { ...basePose, x: K_MO.x, y: K_MO.y, scale: K_MO.scale, yaw: -0.5, look: -0.7, armL: { a: 30, b: 10 }, armR: { a: 12, b: -8 }, tilt: 0 } },
    { f: 14, p: { armL: { a: 78, b: 14 }, tilt: -10, headTilt: -6 }, ease: easeOut },
    { f: 20, p: { armL: { a: 74, b: 12 }, tilt: -8 } },
  ]);

const KitchenPizza: React.FC<{ slice: boolean }> = ({ slice }) => (
  <g>
    <PizzaBox x={K_BOX.x} y={K_BOX.y} w={190} lid={false} />
    {slice ? (
      <g transform={`translate(${K_BOX.x - 6} ${K_BOX.y - 30}) scale(1 0.42)`}>
        <PizzaSlice x={-60} y={0} len={120} rot={-8} shadow={0.6} />
      </g>
    ) : null}
  </g>
);

// S1: medium two-shot. Mo reaches across the island for the last slice.
export const S1: React.FC<ShotProps> = ({ t, len }) => {
  const mo = moReach(t, false);
  const pip = poseAt(t, [
    { f: 0, p: { ...basePose, x: K_PIP.x, y: K_PIP.y, scale: K_PIP.scale, yaw: 0.45, look: 0.8, armL: { a: 12, b: -8 }, armR: { a: 18, b: 12 } } },
    { f: 10, p: { look: 0.3, headTilt: 5 } },
  ]);
  return (
    <g transform={camT(kf(t, [[0, 975], [len, 985]]), 610, kf(t, [[0, 1.7], [len, 1.8]]))}>
      <Kitchen t={t + 40} id="pk1" />
      <Hero look={PIP} pose={{ ...pip, ...faceAt(t, [[0, 'neutral'], [8, 'worried']]) }} rimId="rimR" shadow={0} />
      <Hero look={MO} pose={{ ...mo, ...faceAt(t, [[0, 'happy']]) }} rimId="rimL" shadow={0} />
      <KitchenIsland />
      <KitchenPizza slice />
    </g>
  );
};

// S2: wide, paused. Mo is stuck mid-reach; Pip steps in and lifts the slice out from under his hand.
export const S2: React.FC<ShotProps> = ({ t, len }) => {
  const mo = moReach(t, true);
  const pip = poseAt(t, [
    { f: 0, p: { ...basePose, x: K_PIP.x, y: K_PIP.y, scale: K_PIP.scale, yaw: 0.5, look: 0.6, armL: { a: 12, b: -8 }, armR: { a: 20, b: 10 } } },
    { f: 5, p: { x: K_PIP.x + 40, armR: { a: 70, b: 20 }, tilt: 6 }, ease: easeOut },
    { f: 10, p: { x: K_PIP.x + 30, armR: { a: 120, b: 40 }, tilt: -2, headTilt: 6 }, ease: easeOut },
    { f: 14, p: { armR: { a: 112, b: 46 } } },
  ]);
  const lifted = t >= 6;
  const h = handOf(pip, 'armR');
  return (
    <g transform={camT(960, kf(t, [[0, 600], [len, 590]]), kf(t, [[0, 1.12], [len, 1.18]]))}>
      <Kitchen t={40} id="pk2" veil={0.36} />
      <Hero look={MO} pose={{ ...mo, ...faceAt(0, [[0, 'happy']]) }} rimId="rimL" shadow={0} />
      <Hero look={PIP} pose={{ ...pip, ...faceAt(t, [[0, 'neutral'], [9, 'smug']]) }} rimId="rimR" shadow={0} />
      <KitchenIsland />
      <KitchenPizza slice={!lifted} />
      {lifted ? (
        <g transform={`translate(${h.x} ${h.y - 4}) scale(1 0.6)`}>
          <PizzaSlice x={-10} y={0} len={70} rot={-100} shadow={0} />
        </g>
      ) : null}
    </g>
  );
};

// S3: close-up. "Mine." Pip, smug, takes a bite: the slice comes up to his mouth in his mitten, from below frame.
export const S3: React.FC<ShotProps> = ({ t, len }) => {
  const pose = poseAt(t, [
    { f: 0, p: { ...basePose, x: K_PIP.x + 30, y: K_PIP.y, scale: K_PIP.scale, yaw: 0.25, look: 0.5, armL: { a: 12, b: -8 }, armR: { a: 14, b: -6 } } },
    { f: 4, p: { headTilt: 6, look: 0.2 }, ease: easeOut },
  ]);
  const head = headOf(pose);
  const up = easeOut(clamp(t / 5));
  const m = { x: head.x - 4, y: head.y + 22 + 40 * (1 - up) }; // the mouth's corner, where the tip goes
  const bite = t >= 6 ? 1 : 0;
  return (
    <g transform={camT(head.x + 10, head.y + 20, kf(t, [[0, 3.3], [len, 3.5]]))}>
      <Kitchen t={t + 70} id="pk3" />
      <Hero look={PIP} pose={{ ...pose, ...faceAt(t, [[0, 'smug'], [7, 'happy']]) }} rimId="rimR" shadow={0} />
      <g transform={`translate(${m.x} ${m.y}) scale(${K_PIP.scale})`}>
        <PizzaSlice x={0} y={0} len={70} rot={28} bite={bite * 0.55} drip={bite} shadow={0} />
        {/* the mitten under the crust, its sleeve running out of frame */}
        <path d="M 66 46 Q 80 90 96 140" stroke={PIP.line} strokeWidth={24} fill="none" strokeLinecap="round" />
        <path d="M 66 46 Q 80 90 96 140" stroke={PIP.limb} strokeWidth={19} fill="none" strokeLinecap="round" />
        <ellipse cx={62} cy={40} rx={13} ry={11} fill={PIP.hand} stroke={PIP.line} strokeWidth={2.4} />
      </g>
    </g>
  );
};

// ---------- the classroom: a paper ball flies at Pip ----------
const C_PIP = { x: 1260, y: 760 };
const ballPath = (t: number) => {
  // from a classmate at the back left to just short of Pip's head, on a shallow arc
  const p = clamp(t / 30);
  return { x: 520 + (C_PIP.x - 60 - 520) * p, y: 430 - 120 * Math.sin(Math.PI * p) + (500 - 430) * p, rot: t * 24 };
};

// S4: over the shoulder. A classmate across the room lobs a paper ball at Pip's head.
export const S4: React.FC<ShotProps> = ({ t, len }) => {
  const pose = poseAt(t, [
    { f: 0, p: { ...basePose, x: C_PIP.x, y: C_PIP.y, yaw: -0.35, look: -0.5, armL: { a: 10, b: -8 }, armR: { a: 14, b: -6 } } },
    { f: 18, p: { headTilt: -4, look: -0.9 } },
  ]);
  const b = ballPath(t + 8);
  return (
    <g transform={camT(kf(t, [[0, 1000], [len, 1020]]), 540, kf(t, [[0, 1.6], [len, 1.7]]))}>
      <Classroom t={t + 240} id="pc4" />
      <Hero look={PIP} pose={{ ...pose, ...faceAt(t, [[0, 'neutral'], [16, 'shock']]) }} shadow={0} rimId="rimL" />
      <SchoolDesk x={C_PIP.x} />
      {/* the motion streak behind the ball */}
      <path d={`M ${b.x - 90} ${b.y + 6} L ${b.x - 20} ${b.y}`} stroke="#EFE6D2" strokeWidth={10} strokeLinecap="round" opacity={0.35} />
      <PaperBall x={b.x} y={b.y} r={22} rot={b.rot} />
      <Foreground blur={16}>
        <Kid x={620} y={1040} s={2.8} look={{ hair: 'curly', hairC: '#120E18', top: '#1E1A28' }} t={t} />
      </Foreground>
    </g>
  );
};

// S5: close-up from the side, paused. The ball hangs in the air an inch from his face; he leans out of its way.
export const S5: React.FC<ShotProps> = ({ t, len }) => {
  const sc = 4.1;
  const lean = easeOut(clamp((t - 6) / 10));
  const head = { x: 1060 + 170 * lean, y: 600 + 30 * lean };
  const pose: Pose = {
    ...basePose, x: head.x, y: head.y - HEAD.y * sc, scale: sc, yaw: -0.55, look: -0.8 + 0.4 * lean, tilt: 12 * lean, headTilt: 10 * lean,
    armL: { a: 14, b: -6 }, armR: { a: 14, b: -6 }, ...faceAt(t, [[0, 'shock'], [12, 'cool']]),
  };
  return (
    <g>
      <g filter="url(#blur16)">
        <g transform="translate(-560 -430) scale(2.1)">
          <Classroom t={240} id="pc5" />
        </g>
      </g>
      <rect x={0} y={0} width={1920} height={1080} fill="#07040C" opacity={0.25} />
      <Hero look={PIP} pose={pose} shadow={0} rimId="rimL" />
      {/* the ball, frozen, with its streak frozen behind it */}
      <path d="M 380 560 L 700 545" stroke="#EFE6D2" strokeWidth={34} strokeLinecap="round" opacity={0.25} />
      <PaperBall x={790} y={540} r={88} rot={38} />
      <Sparkle x={860} y={440} t={t - 14} s={1.4} />
    </g>
  );
};

// ---------- the study: Mo's sneeze ----------
const ST_MO = { x: 820, y: 712 };
const DROPS = Array.from({ length: 70 }).map((_, i) => ({
  // a cone of spray out of Mo's face to the right, denser near him
  d: 30 + 330 * Math.sqrt(rnd(i, 1)),
  a: -0.5 + 1.0 * rnd(i, 2),
  r: 2.5 + 6 * rnd(i, 3) ** 2,
}));
const Spray: React.FC<{ x: number; y: number; k: number; s?: number }> = ({ x, y, k, s = 1 }) => (
  <g>
    {DROPS.map((d, i) => {
      const dist = d.d * k * s;
      return (
        <g key={i}>
          <circle cx={x + Math.cos(d.a * 0.6) * dist} cy={y + Math.sin(d.a * 0.6) * dist + 20 * k} r={d.r * s} fill="#DDF0FF" opacity={0.85} />
          <circle cx={x + Math.cos(d.a * 0.6) * dist - d.r * s * 0.3} cy={y + Math.sin(d.a * 0.6) * dist + 20 * k - d.r * s * 0.3} r={d.r * s * 0.35} fill="#FFFFFF" />
        </g>
      );
    })}
  </g>
);

// S6: medium. Mo's head goes back for a huge sneeze.
export const S6: React.FC<ShotProps> = ({ t, len }) => {
  const pose = poseAt(t, [
    { f: 0, p: { ...basePose, ...ST_MO, yaw: 0.4, look: 0.3, armL: { a: 12, b: -8 }, armR: { a: 20, b: 20 } } },
    { f: 10, p: { tilt: -12, headTilt: -14, armR: { a: 60, b: 90 } }, ease: easeOut },
    { f: 26, p: { tilt: -16, headTilt: -18 } },
  ]);
  return (
    <g transform={camT(kf(t, [[0, 900], [len, 880]]), 560, kf(t, [[0, 1.9], [len, 2.05]]))}>
      <Study t={t + 120} id="ps6" />
      <Hero look={MO} pose={{ ...pose, ...faceAt(t, [[0, 'neutral'], [6, 'shock']]), blink: t > 8 ? 0.7 : 0 }} rimId="rimR" shadow={0} />
      <Desk x0={1040} x1={1560} y={700} lamp />
    </g>
  );
};

// S7: medium, paused. The sneeze hangs in the air as a cloud of droplets; Pip walks in and peers into it.
export const S7: React.FC<ShotProps> = ({ t, len }) => {
  const mo: Pose = { ...basePose, ...ST_MO, yaw: 0.45, tilt: 16, headTilt: 14, armL: { a: 12, b: -8 }, armR: { a: 30, b: 60 }, expr: 'shock', blink: 1 };
  const mh = headOf(mo);
  const pip = poseAt(t, [
    { f: 0, p: { ...basePose, x: 1330, y: 712, yaw: -0.5, look: -0.6, armL: { a: 12, b: -8 }, armR: { a: 12, b: -8 } } },
    { f: 8, p: { x: 1250, tilt: -10, headTilt: -8 }, ease: easeOut },
    { f: 12, p: { tilt: -8 } },
  ]);
  return (
    <g transform={camT(kf(t, [[0, 1040], [len, 1050]]), 560, kf(t, [[0, 1.75], [len, 1.82]]))}>
      <Study t={120} id="ps7" />
      <Hero look={MO} pose={mo} rimId="rimR" shadow={0} />
      <Spray x={mh.x + 40} y={mh.y + 20} k={1} />
      <Hero look={PIP} pose={{ ...pip, ...faceAt(t, [[0, 'neutral'], [9, 'worried']]) }} rimId="rimL" shadow={0} />
    </g>
  );
};

// S8: close-up, paused. "Gross." Pip, droplets hanging in front of his face.
export const S8: React.FC<ShotProps> = ({ t, len }) => {
  const sc = 4.6;
  const head = { x: 1120, y: 600 };
  const pose: Pose = {
    ...basePose, x: head.x, y: head.y - HEAD.y * sc, scale: sc, yaw: -0.3, look: -0.4, headTilt: kf(t, [[0, 0], [8, 8]]),
    armL: { a: 14, b: -6 }, armR: { a: 14, b: -6 }, ...faceAt(t, [[0, 'worried'], [5, 'oops']]),
  };
  return (
    <g>
      <g filter="url(#blur16)">
        <g transform="translate(-900 -560) scale(2.1)">
          <Study t={120} id="ps8" />
        </g>
      </g>
      <rect x={0} y={0} width={1920} height={1080} fill="#07040C" opacity={0.2} />
      <Hero look={PIP} pose={pose} shadow={0} rimId="rimL" />
      <g transform={`translate(0 0)`}>
        <Spray x={-120} y={420} k={1} s={3.4} />
      </g>
    </g>
  );
};

// ---------- the rooftop ----------
const ROOF_FEET = 840;

// S9: the title, wide on the roof at dusk; Pip alone, arms out.
export const S9: React.FC<ShotProps> = ({ t, len }) => {
  const pose = poseAt(t, [
    { f: 0, p: { ...basePose, x: 960, y: ROOF_FEET - LEG_LEN * 0.62, scale: 0.62, yaw: 0, armL: { a: 20, b: 6 }, armR: { a: 20, b: 6 } } },
    { f: 18, p: {} },
    { f: 26, p: { armL: { a: 120, b: 10 }, armR: { a: 120, b: 10 } }, ease: easeOut },
  ]);
  return (
    <g transform={camT(960, kf(t, [[0, 560], [len, 540]]), kf(t, [[0, 1.0], [len, 1.06]]))}>
      <Rooftop t={t + 60} sunX={1240} sunY={600} />
      <Hero look={PIP} pose={{ ...pose, ...faceAt(t, [[0, 'happy']]) }} rimId="rimR" shadow={0.6} />
      <TitleCard t={t} lines={['WHAT IF YOU COULD', 'PAUSE EVERYONE BUT YOU?']} accent="EVERYONE" accentT={34} size={86} y={170} />
    </g>
  );
};

// S10: close-up. "One catch: light pauses too." His smile drops as the glow on him stops and starts to fade.
export const S10: React.FC<ShotProps> = ({ t, len }) => {
  const sc = 6.4 * (1 + 0.04 * clamp(t / len));
  const head = { x: 960, y: 720 };
  const dim = 0.45 * easeIn(clamp((t - 14) / 40));
  const pose: Pose = { ...basePose, x: head.x, y: head.y - HEAD.y * sc, scale: sc, yaw: 0.12, look: kf(t, [[0, 0.1], [20, 0.7]]), armL: { a: 14, b: -6 }, armR: { a: 14, b: -6 }, ...faceAt(t, [[0, 'happy'], [10, 'neutral'], [26, 'worried']]) };
  return (
    <g>
      <g filter="url(#blur16)">
        <g transform="translate(-600 -560) scale(2)">
          <Rooftop t={200} sunX={980} sunY={600} low={180} />
        </g>
      </g>
      <rect x={0} y={0} width={1920} height={1080} fill="#07040C" opacity={0.22 + dim} />
      <Hero look={PIP} pose={pose} rimId="rimR" shadow={0} />
      <rect x={0} y={0} width={1920} height={1080} fill="#05030A" opacity={dim * 0.6} />
    </g>
  );
};

// S11: schematic. SPEED OF LIGHT: 299,792 km/s counting down to 0; a beam of light stops short of an eye.
const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
export const S11: React.FC<ShotProps> = ({ t, len }) => {
  const p = easeIn(clamp((t - 22) / 48));
  const speed = 299792 * (1 - p);
  const beamEnd = 640 + 520 * clamp((t - 6) / 14); // the beam travels out from the bulb...
  const stuck = Math.min(beamEnd, 640 + 520 * clamp((t - 6) / 14) * (1 - 0.0 * p));
  const eye = { x: 1500, y: 470 };
  return (
    <g transform={`translate(960 540) scale(${kf(t, [[0, 1], [len, 1.05]])}) translate(-960 -540)`}>
      <Schematic t={t} id="psch" />
      {/* a bulb on the left */}
      <circle cx={460} cy={470} r={90} fill="none" stroke={SCH.line} strokeWidth={6} />
      <path d="M 425 555 L 495 555 L 485 600 L 435 600 Z" fill="none" stroke={SCH.line} strokeWidth={6} />
      <Glow x={460} y={470} r={260} o={0.5 * (1 - p)} />
      {/* the beam, and the pulses travelling along it, slowing to a stop */}
      <line x1={560} y1={470} x2={stuck} y2={470} stroke={SCH.glow} strokeWidth={10} strokeLinecap="round" opacity={0.9} />
      {[0, 1, 2, 3].map((i) => {
        const along = (t * 18 * (1 - p) + i * 130) % 520;
        return along < stuck - 600 ? <circle key={i} cx={600 + along} cy={470} r={16} fill={SCH.live} /> : null;
      })}
      {/* the eye on the right, waiting */}
      <path d={`M ${eye.x - 120} ${eye.y} Q ${eye.x} ${eye.y - 100} ${eye.x + 120} ${eye.y} Q ${eye.x} ${eye.y + 100} ${eye.x - 120} ${eye.y} Z`} fill="none" stroke={SCH.line} strokeWidth={6} />
      <circle cx={eye.x - 10} cy={eye.y} r={40} fill="none" stroke={SCH.line} strokeWidth={6} />
      <circle cx={eye.x - 10} cy={eye.y} r={16} fill={SCH.line} />
      {/* the gap the light never crosses */}
      <SchLabel x={(stuck + eye.x - 120) / 2} y={400} t={t - 60} text="?" size={90} color={SCH.live} />
      <SchLabel x={960} y={200} t={t - 2} text="SPEED OF LIGHT" size={56} />
      <text x={960} y={800} textAnchor="middle" fontFamily={FONT.ui} fontSize={124} fill={speed < 1 ? SCH.live : SCH.line} style={{ filter: speed < 1 ? `drop-shadow(0 0 16px ${SCH.glow})` : undefined }}>
        {fmt(speed)}
      </text>
      <SchLabel x={960} y={880} t={t - 6} text="KILOMETRES PER SECOND" size={38} color={SCH.dim} />
    </g>
  );
};

// S12: wide, low angle. The world goes dark around Pip until only his eyes are left.
export const S12: React.FC<ShotProps> = ({ t, len }) => {
  const dark = easeIn(clamp((t - 4) / 34));
  const pose = poseAt(t, [
    { f: 0, p: { ...basePose, x: 960, y: 905 - LEG_LEN * 1.1, scale: 1.1, yaw: -0.1, look: -0.6, armL: { a: 30, b: 50 }, armR: { a: 30, b: 50 } } },
    { f: 20, p: { look: 0.5, headTilt: 4 } },
    { f: 40, p: { look: -0.1, headTilt: 0 } },
  ]);
  const head = headOf(pose);
  const eyes = 0.95 * clamp((t - 30) / 6);
  return (
    <g transform={camT(960, kf(t, [[0, 520], [len, 500]]), kf(t, [[0, 1.0], [len, 1.16]]))}>
      <Rooftop t={230} sunX={1180} sunY={600} blackout={clamp(t / 30)} lightsOut={clamp((t - 6) / 16)} low={40} cityLit={2.4} />
      <Hero look={PIP} pose={{ ...pose, ...faceAt(t, [[0, 'worried'], [22, 'shock']]) }} rimId="rimR" shadow={0} />
      <rect x={-500} y={-500} width={2920} height={2080} fill="#020106" opacity={0.97 * dark} />
      {/* only the whites of his eyes, catching nothing */}
      <g opacity={eyes}>
        <ellipse cx={head.x - 22} cy={head.y - 6} rx={13} ry={17} fill="#F6EFE3" />
        <ellipse cx={head.x + 22} cy={head.y - 6} rx={13} ry={17} fill="#F6EFE3" />
        <circle cx={head.x - 22 + 5 * Math.sin(t / 5)} cy={head.y - 4} r={5} fill="#020106" />
        <circle cx={head.x + 22 + 5 * Math.sin(t / 5)} cy={head.y - 4} r={5} fill="#020106" />
      </g>
    </g>
  );
};
