"""zach-d-films sound engine: every sound is made in code, placed from a short cue list.
Run from the reel folder:  python <skill>/engine/sound.py            (reads audio/cues.json, audio/vo.wav)
cues.json = {"dur": 31.4, "levels": {"music": 0.18, "sfx": 0.38},
  "sfx":   [[at, "name", [args], gain, n, every, {"g2": end gain, "cycle": [[args]...], "jitter": s, "seed": k}], ...],
  "music": [ same form ]}
n/every repeat a cue (drum hits, knocks); g2 ramps the gain across the repeats; cycle steps the args per repeat;
jitter spreads repeats randomly (explosions). Only the first four fields are required.
SFX: whoosh(dur) thud(f0,dur,g) clang(f0,dur) pluck(f,dur) chime(f,dur) sparkle_sfx() tick() pop(f) boing(f,dur) tweet()
  scribble(dur) riser(dur) waves(dur) heartbeat() war_drum(g) roar(dur) scream(f0,dur) fuse(dur) swish(dur) knock(f)
  cheer(dur) rumble(dur) noise_hit(dur)
  With recordings on the PC (sounds.json, realsound.py) most of these play a recording, and each folder is a name too, args [dur, part of a file name]:
  impact page_turn clock clock_ticking(dur) bell camera cash coin click crumple typing laugh surprise gasp('-male-' | 'female') applause drumroll glitch
  magic success fail question sad_horn swoosh_down; made in code: wind(dur) fire(dur) metal(f,dur). {"pan": -1..1} places an effect left or right.
  Documentary library (library/sfx-doc, landscape videos; docsound.py places most of them): beds [dur] sea harbor stormy_sea ship_creak rowing
  rain jungle_rain jungle jungle_night river wind_bed forest crowd_murmur room_tone clock_old campfire projector tension_bed data_hum city_day ...;
  moments [dur]: thunder cough door_creak knock footsteps floor_creak paper signing shutter typewriter cinematic_hit boom swell whoosh_doc ui_click
  ui_zoom horse_trot church_bell clock_gong glass_clink war_drums explosion distant_explosions steam_train siren_old (library/sfx-doc/SOURCES.txt).
MUSIC (midi notes, 62 = D4): strings([notes],dur,g) pizz(m,dur,g) glock(m,dur,g) reed(m,dur,g)
"""
import sys
import numpy as np, soundfile as sf, json
from scipy import signal
SR = 44100
import json as _j, os as _os
WARP = _j.load(open('audio/warp.json')) if _os.path.exists('audio/warp.json') else None
def toNew(x):
    if not WARP: return x
    A = WARP['anchors']
    if x <= A[0][0]: return x - A[0][0] + A[0][1]
    for i in range(len(A) - 1):
        if x <= A[i + 1][0]: k = (x - A[i][0]) / (A[i + 1][0] - A[i][0]); return A[i][1] + k * (A[i + 1][1] - A[i][1])
    return x - A[-1][0] + A[-1][1]
rng = np.random.default_rng(3)  # fixed seed: the same cues give the same sound
def T(n): return np.arange(n) / SR
def env(n, a=.005, d=.2, curve=4):
    t = T(n); e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) * curve / max(d, 1e-4)); return e
def place(buf, x, at, g=1.0):
    i = int(toNew(at) * SR); j = min(len(buf), i + len(x))
    if i < 0 or i >= len(buf): return
    buf[i:j] += x[:j - i] * g
def bp(x, lo, hi, order=2):
    b, a = signal.butter(order, [lo / (SR / 2), min(hi / (SR / 2), .99)], 'band'); return signal.lfilter(b, a, x)
def lp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), 'low'); return signal.lfilter(b, a, x)
def hp(x, f, order=2):
    b, a = signal.butter(order, f / (SR / 2), 'high'); return signal.lfilter(b, a, x)

# ---------------- SFX ----------------
def whoosh(dur=.35, up=True):
    n = int(dur * SR); x = rng.standard_normal(n); t = T(n)
    lo, hi = bp(x, 250, 1200), bp(x, 1500, 6000); k = np.linspace(0, 1, n) if up else np.linspace(1, 0, n)
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    return (lo * (1 - k) + hi * k) * e * 1.6
def thud(f0=70, dur=.35, g=1):
    n = int(dur * SR); t = T(n); f = f0 * (1 + 1.5 * np.exp(-t * 30))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 12)
    x += lp(rng.standard_normal(n), 900) * np.exp(-t * 40) * .6
    return x * g
def clang(f0=520, dur=1.0):
    n = int(dur * SR); t = T(n); x = np.zeros(n)
    for k, (r, a, d) in enumerate([(1, 1, 5), (2.76, .6, 7), (5.4, .4, 10), (8.9, .25, 14), (1.5, .5, 6)]):
        x += a * np.sin(2 * np.pi * f0 * r * t + k) * np.exp(-t * d)
    x += hp(rng.standard_normal(n), 2000) * np.exp(-t * 60) * .8
    return x * .5 + thud(90, dur, .7)[:n]
def pluck(f, dur=.5, bright=.5):
    n = int(dur * SR); p = int(SR / f); buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for i in range(n):
        out[i] = buf[i % p]; buf[i % p] = bright * buf[i % p] + (1 - bright) * .5 * (buf[i % p] + buf[(i + 1) % p]) * .996 if False else .5 * (buf[i % p] + buf[(i + 1) % p]) * .995
    return out
def chime(f=1760, dur=.8):
    n = int(dur * SR); t = T(n)
    return (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.01 * t) + .3 * np.sin(2 * np.pi * f * 3 * t)) * np.exp(-t * 6) * np.minimum(1, t / .003) * .5
def sparkle_sfx():
    out = np.zeros(int(.7 * SR))
    for i, f in enumerate([2093, 2637, 3136, 4186]): place(out, chime(f, .5) * .5, i * .05)
    return out
def tick(): n = int(.04 * SR); t = T(n); return hp(rng.standard_normal(n), 3000) * np.exp(-t * 200) * .8 + np.sin(2 * np.pi * 2400 * t) * np.exp(-t * 150) * .4
def pop(f=600):
    n = int(.12 * SR); t = T(n); fr = f * (1 + 2 * t * 10); return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 40)
def boing(f=220, dur=.5):
    n = int(dur * SR); t = T(n); fr = f * (1 + .35 * np.sin(2 * np.pi * 9 * t) * np.exp(-t * 3)) * (1 + t)
    return np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t * 5) * .6
def tweet():
    out = np.zeros(int(1.2 * SR))
    for i in range(4):
        n = int(.1 * SR); t = T(n); fr = 3200 + 900 * np.sin(2 * np.pi * 30 * t)
        place(out, np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.sin(np.pi * t / .1) * .25, i * .25)
    return out
def scribble(dur=.18):
    n = int(dur * SR); t = T(n); return bp(rng.standard_normal(n), 1500, 6000) * (0.5 + .5 * np.sin(2 * np.pi * 30 * t)) * np.sin(np.pi * t / dur) * .5
def riser(dur=2.8):
    n = int(dur * SR); t = T(n); f = 200 * (2 ** (t / dur * 2.5))
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * .3 + bp(rng.standard_normal(n), 800, 5000) * .3 * (t / dur)
    return x * (t / dur) ** 2
def waves(dur):
    n = int(dur * SR); t = T(n); x = lp(rng.standard_normal(n), 700, 2)
    return x * (0.5 + .5 * np.sin(2 * np.pi * t / 4.5) ** 2) * .5
def heartbeat():
    out = np.zeros(int(.8 * SR)); place(out, thud(55, .3, .8), 0); place(out, thud(50, .3, .6), .22); return out

def war_drum(g=1.0):
    return thud(58, .5, 1.0) * g + lp(rng.standard_normal(int(.5 * SR)), 300) * np.exp(-T(int(.5 * SR)) * 18) * .4 * g
def roar(dur=2.2):
    n = int(dur * SR); t = T(n)
    return lp(rng.standard_normal(n), 900) * np.minimum(1, t / .05) * np.exp(-t * 1.2) * 1.4
def scream(f0, dur=1.6):
    """one rocket whistle: a high tone that wavers and falls away"""
    n = int(dur * SR); t = T(n); f = f0 * (1 - .35 * t / dur) * (1 + .02 * np.sin(2 * np.pi * 23 * t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / .03) * np.exp(-t * 1.6) * .35
def fuse(dur=1.4):
    n = int(dur * SR); t = T(n); x = hp(rng.standard_normal(n), 2500) * .5
    crackle = (rng.random(n) > .9985).astype(float) * rng.uniform(.5, 1.5, n)
    return (x + crackle) * np.minimum(1, t / .05)
def swish(dur=.5):
    n = int(dur * SR); t = T(n); return bp(rng.standard_normal(n), 400, 3000) * np.sin(np.pi * t / dur) ** 2 * 1.2
def knock(f=900):
    n = int(.06 * SR); t = T(n); return (np.sin(2 * np.pi * f * t) * .6 + bp(rng.standard_normal(n), 800, 3000) * .5) * np.exp(-t * 90)
def cheer(dur=2.2):
    n = int(dur * SR); t = T(n); out = np.zeros(n)
    for f in (500, 720, 950, 1300):
        out += bp(rng.standard_normal(n), f * .85, f * 1.15) * (1 + .3 * np.sin(2 * np.pi * (3 + f / 400) * t))
    return out * np.minimum(1, t / .3) * np.minimum(1, (dur - t) / .6) * .6

def midi(m): return 440 * 2 ** ((m - 69) / 12)
plk_cache = {}
def plk(m, dur):
    k = (m, round(dur, 2))
    if k not in plk_cache: plk_cache[k] = pluck(midi(m), dur)
    return plk_cache[k]
BEAT = 60 / 104
def pizz(m, dur=.45, g=1.0):
    k = ('pz', m, round(dur, 2))
    if k not in plk_cache:
        x = pluck(midi(m), dur); n = len(x); t = T(n)
        x = bp(x, 180, 3500) * np.exp(-t * 7) + bp(rng.standard_normal(n), 1500, 5000) * np.exp(-t * 300) * .15
        plk_cache[k] = x / (np.max(np.abs(x)) + 1e-9)
    return plk_cache[k] * g
def glock(m, dur=1.2, g=1.0):
    n = int(dur * SR); t = T(n); f = midi(m)
    x = (np.sin(2 * np.pi * f * t) + .35 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 6) + .15 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 12))
    return x * np.exp(-t * 3.5) * np.minimum(1, t / .002) * .5 * g
def reed(m, dur=.22, g=1.0):
    n = int(dur * SR); t = T(n); f = midi(m); ph = (f * t) % 1
    x = lp(np.sign(np.sin(2 * np.pi * ph)) * .6 + (2 * ph - 1) * .4, 900)
    return x * np.minimum(1, t / .015) * np.exp(-t * 6) * np.minimum(1, (dur - t) / .03) * .5 * g
def strings(ms, dur, g=1.0):
    n = int(dur * SR); t = T(n); x = np.zeros(n)
    for m in ms:
        for d in (-.004, 0, .005):
            ph = np.cumsum(midi(m) * (1 + d) * (1 + .003 * np.sin(2 * np.pi * 5 * t))) / SR; x += 2 * (ph % 1) - 1
    x = lp(x / (len(ms) * 3), 1100); e = np.minimum(1, t / .5) * np.minimum(1, (dur - t) / .5)
    return x * e * g
def rumble(dur=1.6):
    n = int(dur * SR); return lp(rng.standard_normal(n), 200) * np.linspace(1, 0, n) * .8
def noise_hit(dur=.6):
    return thud(60, dur, 1.0) + roar(dur) * .4

C = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'audio/cues.json'))
DUR = C['dur']; N = int(DUR * SR)
FX = {k: v for k, v in globals().items() if callable(v)}
REAL = False
try:
    import realsound; FX_SFX = {**FX, **realsound.build(FX)}; REAL = bool(realsound.LIB)      # recorded effects where the PC has them; music keeps the sounds above
except ImportError: FX_SFX = FX
def run(buf, cues, FX=FX, pan=False):      # pan: buf is [left, right]
    for cue in cues:
        at, name, args, g = cue[:4]
        if name not in FX: print('no sound called', name, '(skipped)'); continue
        n = cue[4] if len(cue) > 4 else 1; every = cue[5] if len(cue) > 5 else 0; o = cue[6] if len(cue) > 6 else {}
        R = np.random.default_rng(o.get('seed', 12)); g2 = o.get('g2', g); cyc = o.get('cycle')
        for i in range(n):
            a = cyc[i % len(cyc)] if cyc else args
            tt = at + (R.random() * o['jitter'] if 'jitter' in o else i * every)
            x, gg = FX[name](*a), g + (g2 - g) * (i / max(1, n - 1))
            if not pan: place(buf, x, tt, gg); continue
            p = realsound.pan_of(name, tt, o) if REAL else 0; place(buf[0], x, tt, gg * np.sqrt(1 - p)); place(buf[1], x, tt, gg * np.sqrt(1 + p))
sfx = [np.zeros(N), np.zeros(N)]; run(sfx, C.get('sfx', []), FX_SFX, True)
music = np.zeros(N); run(music, C.get('music', [])); music = lp(music, 6000)
# ---------------- VO + mix ----------------
vo, vsr = sf.read('audio/vo.wav')
if vo.ndim > 1: vo = vo.mean(1)
vo = signal.resample_poly(vo, SR, vsr)
vo = hp(vo, 90)
# gentle compression
envv = np.abs(signal.hilbert(vo)); envv = lp(envv, 20)
gain = np.where(envv > .15, (.15 / np.maximum(envv, 1e-6)) ** .4, 1.0); vo = vo * gain
pk = np.max(np.abs(vo)) if len(vo) else 0; vo = vo / pk * .9 if pk > .05 else vo      # a silent or near-silent track (a test) is not blown up into hiss
VO = np.zeros(N); VO[:min(N, len(vo))] = vo[:N]
# duck music under VO
venv = lp(np.abs(VO), 6); vtrack = np.clip(venv / .05, 0, 1)
duck = 1 - .55 * vtrack
mixL, mixR = (VO * 1.0 + music * C['levels'].get('music', .18) * duck + side * C['levels'].get('sfx', .38) * (1 - .62 * vtrack) for side in sfx)  # effects duck under the voice too
out = np.stack([mixL, mixR], 1)
fade = np.ones(N); fl = int(.5 * SR); fade[-fl:] = np.linspace(1, 0, fl); out *= fade[:, None]
pk = np.max(np.abs(out)); out = out / pk * .89
sf.write('audio/mix.wav', out, SR)
print('done', out.shape, 'rms dB', 20 * np.log10(np.sqrt(np.mean(out ** 2))))

