"""Recorded sound effects for sound.py, from folders already on this PC (never downloaded, never copied into a reel).
sounds.json lists them: {"sfx": ["D:/.../sfx-lib"]}. Licence notes are in each folder's SOURCES.txt.
A folder of sounds is one name (impact/, page-turn/ -> page_turn); its files are used in turn. No folder: sound.py's own sounds play as before."""
import json, os, glob, zlib
import numpy as np, soundfile as sf
from scipy import signal
SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
CONF = next((json.load(open(p, encoding='utf8')) for p in (os.path.join(HERE, 'sounds.json'),) if os.path.exists(p)), {})
LIB = {}
for d in CONF.get('sfx', []):
    for f in sorted(x for e in ('*.wav', '*.mp3', '*.ogg', '*.flac') for x in glob.glob(os.path.join(d, '*', e))): LIB.setdefault(os.path.basename(os.path.dirname(f)).replace('-', '_'), []).append(f)
_cache, _turn = {}, {}


def clip(f):      # one effect: mono, quiet start and end cut off, all at about the same loudness
    if f not in _cache:
        x, sr = sf.read(f, always_2d=True); x = x.mean(1)
        if sr != SR: x = signal.resample_poly(x, SR, sr)
        a = np.abs(x); x = x[max(0, np.argmax(a > 0.04 * a.max()) - int(.004 * SR)):]
        w = int(.05 * SR); rms = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, 'same')); tail = len(x) - np.argmax(rms[::-1] > 0.012 * rms.max()); x = x[:tail + w]
        _cache[f] = np.tanh(x / (np.sqrt(np.mean(np.sort(rms ** 2)[-int(.15 * SR):])) + 1e-9) * .33)
    return _cache[f]


def fade(x, a=.004, b=.06):
    x = x.copy(); n = len(x); i, j = min(n, int(a * SR)), min(n, int(b * SR))
    if i: x[:i] *= np.linspace(0, 1, i)
    if j: x[n - j:] *= np.linspace(1, 0, j)
    return x


def take(name, *only):      # the next file of a folder (only: parts of file names)
    fs = [f for f in LIB.get(name, []) if not only or any(o in os.path.basename(f) for o in only)]
    if not fs: raise KeyError(name)
    k = (name, only); i = _turn.get(k, 0); _turn[k] = i + 1
    return clip(fs[i % len(fs)])


def around(x, dur, at=.5):      # a window of dur seconds with the loudest moment at `at` of it
    n = int(dur * SR); w = int(.03 * SR); p = int(np.argmax(np.convolve(x ** 2, np.ones(w), 'same'))); i = p - int(n * at); y = np.zeros(n); a, b = max(0, i), min(len(x), i + n)
    if b > a: y[a - i:b - i] = x[a:b]
    return fade(y, min(.08, dur * at * .4), min(.12, dur * (1 - at) * .8))


def first(x, dur): return fade(x[:int(dur * SR)], .002, min(.15, dur * .35))
def mix(x, y, g): o = np.zeros(max(len(x), len(y))); o[:len(x)] += x; o[:len(y)] += y * g; return o


def build(synth):      # the names sound.py plays from a recording; where none exists its own sound stays
    def swish(dur=.5): return wind(dur) if dur > .95 else around(take('swish', '1469', '2161'), max(dur, .35), .45)
    def thud(f0=70, dur=.35, g=1): return mix(first(take('thud', '2498', '757') if f0 < 80 else take('impact', '2182'), max(dur, .5)) * .8, synth['thud'](f0, dur, .7), .8) * g
    def noise_hit(dur=.6):
        if dur > .75: raise KeyError('a long noise bed stays as it was')
        return around(take('impact', '2150', '1143'), max(dur, .8), .06)
    new = {
        'whoosh': lambda dur=.35, up=True: around(take('whoosh'), max(dur, .45), .5), 'swish': swish, 'thud': thud, 'noise_hit': noise_hit,
        'heartbeat': lambda: mix(first(take('heartbeat', '490'), 1.0), synth['heartbeat'](), .35), 'tick': lambda: first(take('tick', '1061'), .12),
        'pop': lambda f=600: first(take('pop', '2364', '2358'), .25), 'boing': lambda f=220, dur=.5: first(take('boing', '736', '2894'), max(dur, .7)),
        'riser': lambda dur=2.8: around(take('riser', '790'), dur, .97), 'scribble': lambda dur=.18: first(take('scribble'), max(dur, .4)),
        'cheer': lambda dur=2.2: first(take('applause', '518'), dur), 'sparkle_sfx': lambda: first(take('magic', '871'), 1.1),
        'knock': lambda f=900: first(take('impact', '2182'), .3) * .5,
    }
    S = {}
    for name, fn in new.items():
        def play(*a, _f=fn, _old=synth[name], **k):
            try: return _f(*a, **k)
            except KeyError: return _old(*a, **k)
        S[name] = play
    for name in LIB:
        if name not in synth: S[name] = lambda dur=2.0, only=None, _n=name: first(take(_n, *([only] if only else [])), dur)
    if 'surprise' in LIB: S['gasp'] = lambda who='-male-': first(take('surprise', who), 1.0)
    if 'clock' in LIB: S['clock_ticking'] = lambda dur=2.0: first(take('clock', '1063'), dur)
    S.update(wind=wind, fire=fire, metal=metal)
    # ambience beds (landscape documentaries): looped and faded to any length; the code-made waves and wind give way to recordings
    for name in BEDS:
        if name in LIB: S[name] = lambda dur=6.0, only=None, _n=name: bed(_n, dur, only)
    if 'sea' in LIB: S['waves'] = lambda dur=6.0: bed('sea', dur)
    if 'wind_bed' in LIB: S['wind'] = lambda dur=2.0, g=1.0: bed('wind_bed', dur) * g if dur > 1.5 else wind(dur, g)
    return S


# the long sounds that sit under a scene (a folder name each); bed() loops them with a crossfade and fades them in and out
BEDS = ('sea', 'harbor', 'stormy_sea', 'ship_creak', 'rowing', 'rain', 'jungle_rain', 'jungle', 'jungle_night', 'river', 'wind_bed', 'forest',
        'birds_morning', 'desert', 'underwater', 'crowd_murmur', 'office_ambience', 'whisper_crowd', 'angry_crowd', 'room_tone', 'clock_old',
        'campfire', 'projector', 'tension_bed', 'data_hum', 'city_day', 'city_night', 'march', 'steam_train', 'old_plane', 'reporters')
_rawc = {}
def _raw(f):      # a whole recording, mono, levelled by its average loudness (not cut at quiet parts like an effect)
    if f not in _rawc:
        x, sr = sf.read(f, always_2d=True); x = x.mean(1)
        if sr != SR: x = signal.resample_poly(x, SR, sr)
        _rawc[f] = x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * .12
    return _rawc[f]
def bed(name, dur, only=None):
    fs = [f for f in LIB.get(name, []) if not only or only in os.path.basename(f)]
    if not fs: raise KeyError(name)
    k = (name, 'bed'); i = _turn.get(k, 0); _turn[k] = i + 1; x = _raw(fs[i % len(fs)])
    n = int(dur * SR); xf = int(min(1.5, len(x) / SR * .2) * SR)
    start = (zlib.crc32(f'{name}{i}'.encode()) % max(1, len(x) - xf)) if len(x) > n + xf else 0
    def xfade(a, b, m): m = min(m, len(a), len(b)); return np.concatenate([a[:len(a) - m], a[len(a) - m:] * np.linspace(1, 0, m) + b[:m] * np.linspace(0, 1, m), b[m:]])
    out = x[start:]
    while len(out) < n: out = xfade(out, x, xf)      # when the file ends, cross-fade into its start again
    out = out[:n]
    return fade(out, min(.8, dur * .2), min(1.0, dur * .25))


# made in code, where the library has no recording
_r = np.random.default_rng(11)
def _lp(x, f, o=2): b, a = signal.butter(o, f / (SR / 2)); return signal.lfilter(b, a, x)
def _slow(n, f): m = max(4, int(n / SR * f) + 4); return np.interp(np.linspace(0, m - 2, n), np.arange(m), _r.random(m))
def wind(dur=2.0, g=1.0):      # gusts: noise through resonances that come and go, over a low bed
    n = int(dur * SR); x = _r.standard_normal(n); out = _lp(x, 260) * .9; gust = .35 + .65 * _slow(n, 1.1)
    for f in (320, 520, 900): b, a = signal.iirpeak(f, 4, SR); out += signal.lfilter(b, a, x) * _slow(n, 1.7) * (500 / f) ** .5 * 1.4
    return fade(out * gust * 1.1 * g, min(.5, dur * .25), min(.6, dur * .3))
def fire(dur=2.0, g=1.0): n = int(dur * SR); x = _lp(_r.standard_normal(n), 400) * .12; k = (_r.random(n) > .99985) * _r.uniform(.3, 1, n); b, a = signal.butter(2, [900 / (SR / 2), 5000 / (SR / 2)], 'band'); return fade((x + signal.lfilter(b, a, k) * 3) * g, .3, .4)
def metal(f=2100, dur=.7):      # steel tools, coins, keys: many thin rings that die away quickly
    n = int(dur * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for k, r in enumerate([1, 1.34, 1.87, 2.31, 2.9, 3.63, 4.1, 5.2, 6.4]):
        if f * r < 18000: x += np.sin(2 * np.pi * f * r * t + k * 2.1) * np.exp(-t * (7 + 4 * k)) / (1 + .5 * k)
    k = int(.004 * SR); x[:k] += _r.standard_normal(k) * np.linspace(1, 0, k) * .8; return x * .32
def pan_of(name, at, o):      # effects spread a little left and right; hits and low sounds stay in the middle
    if 'pan' in o: return o['pan']
    return 0 if name in ('thud', 'noise_hit', 'heartbeat', 'rumble', 'riser', 'impact', 'war_drum') else ((zlib.crc32(f'{name}{at:.2f}'.encode()) % 1000) / 1000 - .5) * .6
