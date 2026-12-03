// A camera operator: the camera follows its framing like a real person holding a real camera. It trails a moving subject
// a little, catches up, and settles with a small overshoot when the subject stops, instead of being locked dead-on.
//   follow(c, t, tt => moves.dolly(tt, {...}), { rig: 'handheld' })
//   follow(c, t, tt => ({ pos: [x(tt) + 1.2, 1.4, 4], look: [x(tt), 1.1, 0] }), { rig: 'steadicam' })
// The framing function must work out the shot from its time argument alone (the same formula that moves the subject,
// e.g. x(tt) = -2 + tt * 1.45), because the operator replays the recent past to know where the camera has been.
// rigs: tripod (heads pan smoothly, barely lag), steadicam (floaty, more lag), handheld (quick, nervous, small overshoot),
//       heavy (a big dolly or crane: slow to start, slow to stop). Or set lagPos / lagLook (seconds) and bounce (0..0.5).
import { place } from './anim.js';

const RIGS = {
  tripod:    { lagPos: 0.05, lagLook: 0.10, bounce: 0.05 },
  steadicam: { lagPos: 0.30, lagLook: 0.16, bounce: 0.12 },
  handheld:  { lagPos: 0.16, lagLook: 0.09, bounce: 0.22 },
  heavy:     { lagPos: 0.45, lagLook: 0.24, bounce: 0.06 },
};
const DT = 1 / 120;

// one damped spring per coordinate, run from before the shot starts up to t (the same answer every time for the same t)
function spring(fn, t, lag, bounce, preroll) {
  const w = 2.2 / Math.max(lag, 0.01), z = 1 - bounce;               // stiffness from the lag, damping from the bounce
  const at = tt => { if (tt >= 0) return fn(tt); const a = fn(0), b = fn(0.05); return a.map((v, i) => v + (v - b[i]) / 0.05 * -tt); };   // before the shot: carry on as it was moving
  let x = at(-preroll), v = x.map(() => 0);
  { const a = at(-preroll), b = at(-preroll + 0.05); v = a.map((q, i) => (b[i] - q) / 0.05); }       // already moving with it
  const n = Math.max(1, Math.round((t + preroll) / DT)), h = (t + preroll) / n;
  for (let k = 1; k <= n; k++) {
    const target = at(-preroll + k * h);
    for (let i = 0; i < x.length; i++) { const acc = w * w * (target[i] - x[i]) - 2 * z * w * v[i]; v[i] += acc * h; x[i] += v[i] * h; }
  }
  return x;
}

export function follow(c, t, framing, { rig = 'tripod', lagPos, lagLook, bounce, roll = 0, preroll = 1.0 } = {}) {
  const R = { ...RIGS[rig] || RIGS.tripod, ...(lagPos != null && { lagPos }), ...(lagLook != null && { lagLook }), ...(bounce != null && { bounce }) };
  const now = framing(t);
  const pos = spring(tt => framing(tt).pos, t, R.lagPos, R.bounce, preroll);
  const look = spring(tt => framing(tt).look, t, R.lagLook, R.bounce, preroll);
  if (now.fov) c.fov = now.fov;
  place(c, pos, look, roll);
  return now;
}
