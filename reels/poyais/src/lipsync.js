// Mouth shapes of speech. words.js carries WORDS.vis = [[time, shape, strength, stress], ...] (made from the recording by visemes.py).
//   mouthAt(words, T) -> { a, sh, stress } : a 0..1 how much the mouth is talking, sh the shape weights, stress 0..1 a pulse on stressed syllables; null without WORDS.vis
const P = {
  _: {},                                                                                          // rest
  A: { jawOpen: 0.6, mouthLowerDown: 0.34, mouthUpperUp: 0.2, mouthStretch: 0.1 },                // father, cut, cat
  E: { jawOpen: 0.4, mouthStretch: 0.3, mouthUpperUp: 0.24, mouthLowerDown: 0.36, mouthSmile: 0.18 },   // bed, day
  I: { jawOpen: 0.17, mouthStretch: 0.42, mouthSmile: 0.36, mouthLowerDown: 0.38, mouthUpperUp: 0.2 },  // see, sit
  O: { jawOpen: 0.46, mouthFunnel: 0.72, mouthPucker: 0.16 },                                     // go, law
  U: { jawOpen: 0.18, mouthPucker: 0.85, mouthFunnel: 0.28 },                                     // you, w
  R: { jawOpen: 0.22, mouthFunnel: 0.42, mouthPucker: 0.28, mouthLowerDown: 0.1 },                // r, her
  x: { jawOpen: 0.26, mouthLowerDown: 0.18, mouthUpperUp: 0.06 },                                 // about
  M: { mouthPress: 0.75, mouthShrugLower: 0.1 },                                                  // m b p: lips shut
  F: { jawOpen: 0.07, mouthUpperUp: 0.34, mouthShrugLower: 0.62, mouthPress: 0.12 },              // f v: lip to teeth
  T: { jawOpen: 0.17, mouthUpperUp: 0.16, mouthLowerDown: 0.3 },                                  // th
  S: { jawOpen: 0.06, mouthStretch: 0.26, mouthLowerDown: 0.46, mouthUpperUp: 0.3, mouthSmile: 0.1 },   // s z: teeth together
  C: { jawOpen: 0.1, mouthFunnel: 0.66, mouthPucker: 0.3, mouthUpperUp: 0.16, mouthLowerDown: 0.2 },    // sh ch j
  L: { jawOpen: 0.22, mouthLowerDown: 0.26, mouthUpperUp: 0.12 },                                 // t d n l
  K: { jawOpen: 0.25, mouthLowerDown: 0.16, mouthUpperUp: 0.06 },                                 // k g h
};
const SHUT = { M: 1, F: 1 };      // these sounds must be reached fully, and held a moment
// how much of the mood's own mouth is left while talking
export const KEEP = { jawOpen: 0.06, mouthFunnel: 0.15, mouthPucker: 0.15, mouthPress: 0.2, mouthSmile: 0.6, mouthFrown: 0.7, mouthStretch: 0.4, mouthUpperUp: 0.35, mouthLowerDown: 0.3, mouthShrugLower: 0.4, mouthDimple: 0.7 };
const ss = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
export function mouthAt(words, T) {
  const K = words && words.vis; if (!K || !K.length) return null;
  let lo = 0, hi = K.length - 1; if (T <= K[0][0] || T >= K[hi][0] + 0.12) return { a: 0, sh: {}, stress: 0 };
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (K[m][0] <= T) lo = m; else hi = m - 1; }
  const A = K[lo], B = K[lo + 1] || [A[0] + 0.12, '_', 1, 0], len = B[0] - A[0]; let k = (T - A[0]) / Math.max(0.001, len);
  const h0 = SHUT[A[1]] ? Math.min(0.35, 0.026 / len) : 0.06, h1 = SHUT[B[1]] ? Math.min(0.4, 0.02 / len) : 0;      // lips stay shut for a moment
  k = ss((k - h0) / Math.max(0.15, 1 - h0 - h1));
  const sh = {}, add = (p, g) => { const q = P[p] || P.x; for (const n in q) sh[n] = (sh[n] || 0) + q[n] * g; };
  add(A[1], A[2] * (1 - k)); add(B[1], B[2] * k);
  // a little of the sound after next: lips round early for an o or a w
  const C = K[lo + 2]; if (C && (C[1] === 'U' || C[1] === 'O') && C[0] - T < 0.2 && !SHUT[B[1]] && !SHUT[A[1]]) { const g = 0.35 * (1 - (C[0] - T) / 0.2); sh.mouthPucker = (sh.mouthPucker || 0) + (P[C[1]].mouthPucker || 0) * g; sh.mouthFunnel = (sh.mouthFunnel || 0) + (P[C[1]].mouthFunnel || 0) * g * 0.6; }
  let stress = 0; for (let i = Math.max(0, lo - 4); i <= Math.min(K.length - 1, lo + 1); i++) if (K[i][3]) { const u = T - K[i][0] + 0.06; if (u > 0) stress = Math.max(stress, K[i][3] * K[i][2] * (u < 0.1 ? ss(u / 0.1) : Math.exp(-(u - 0.1) * 7))); }
  const a = (A[1] === '_' && B[1] === '_') ? 0 : A[1] === '_' ? k : B[1] === '_' ? 1 - k : 1;
  return { a, sh, stress, open: Math.min(1, (sh.jawOpen || 0) / 0.6) };
}
