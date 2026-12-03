"""Mouth shapes for the voice: the sounds of every word (eSpeak NG if installed, else spelling rules), placed on the recording itself.
make(words, 'audio/vo.wav') -> [[time, shape, strength 0..1, stress 0/1], ...]; shapes: _ A E I O U R x M F T S C L K (lipsync.js has the pictures)."""
import os, re, shutil, subprocess
import numpy as np
ESP = shutil.which('espeak-ng') or r'C:\Program Files\eSpeak NG\espeak-ng.exe'
V2 = {'aɪ': 'AI', 'aʊ': 'AU', 'ɔɪ': 'OI', 'oʊ': 'OU', 'əʊ': 'OU', 'eɪ': 'EI'}
V1 = {'ɑ': 'A', 'æ': 'A', 'a': 'A', 'ʌ': 'A', 'ɐ': 'x', 'ɒ': 'O', 'ɛ': 'E', 'e': 'E', 'i': 'I', 'ɪ': 'I', 'ɔ': 'O', 'o': 'O', 'u': 'U', 'ʊ': 'U', 'ɜ': 'R', 'ɚ': 'R', 'ə': 'x', 'ᵻ': 'I', 'y': 'U'}
C1 = {'m': 'M', 'b': 'M', 'p': 'M', 'f': 'F', 'v': 'F', 'θ': 'T', 'ð': 'T', 's': 'S', 'z': 'S', 'ʃ': 'C', 'ʒ': 'C', 't': 'L', 'd': 'L', 'n': 'L', 'l': 'L', 'ɾ': 'L', 'ɹ': 'R', 'r': 'R', 'w': 'U', 'k': 'K', 'ɡ': 'K', 'g': 'K', 'ŋ': 'K', 'h': 'K', 'j': 'I', 'ʔ': 'K', 'x': 'K'}
VOW = set('AEIOURx')
DUR = {'A': 1.25, 'E': 1.15, 'I': 1.0, 'O': 1.2, 'U': 1.0, 'R': .9, 'x': .6, 'M': .75, 'F': .85, 'T': .7, 'S': 1.0, 'C': .95, 'L': .55, 'K': .6}


def spell(w):      # rough letter rules, only when eSpeak is missing
    w = re.sub(r'[^a-z]', '', w.lower()); w = re.sub(r'e$', '', w) if len(w) > 3 else w; out = []; i = 0
    P = {'th': ['T'], 'sh': ['C'], 'ch': ['C'], 'ph': ['F'], 'oo': ['U'], 'ee': ['I'], 'ea': ['I'], 'ou': ['A', 'U'], 'ow': ['O', 'U'], 'ai': ['E', 'I'], 'ay': ['E', 'I'], 'ck': ['K'], 'ng': ['K'], 'er': ['R'], 'wh': ['U'], 'qu': ['K', 'U']}
    L = dict(a='A', e='E', i='I', o='O', u='A', y='I', b='M', m='M', p='M', f='F', v='F', s='S', z='S', c='K', k='K', g='K', q='K', x='K', h='K', t='L', d='L', n='L', l='L', j='C', r='R', w='U')
    while i < len(w):
        if w[i:i + 2] in P: out += [(p, 0) for p in P[w[i:i + 2]]]; i += 2
        else: out.append((L.get(w[i], 'x'), 0)); i += 1
    for k, (p, _) in enumerate(out):
        if p in VOW: out[k] = (p, 1); break
    return out or [('x', 0)]


_mem = {}
def sounds(word):      # -> [(shape, stress)]
    w = re.sub(r"[^\w'.,%$-]", '', word).strip('.,-')
    m = re.fullmatch(r'(1[1-9]|20)(\d\d)', w)
    if m and m[2] != '00': w = f'{m[1]} {m[2]}'
    if w.lower() == 'a': return [('x', 0)]
    if w in _mem: return _mem[w]
    ipa = ''
    if w and os.path.exists(ESP):
        try: ipa = subprocess.run([ESP, '-q', '--ipa', '-v', 'en-us', w], capture_output=True, timeout=10).stdout.decode('utf8', 'ignore')
        except Exception: ipa = ''
    if not ipa.strip(): _mem[w] = spell(w); return _mem[w]
    out, st, i = [], 0, 0; ipa = ipa.replace('\n', ' ').replace('ː', '').replace('͡', '')
    while i < len(ipa):
        c = ipa[i]
        if c in 'ˈˌ': st = 1 if c == 'ˈ' else 0.5; i += 1; continue
        if ipa[i:i + 2] in ('tʃ', 'dʒ'): out.append(('C', 0)); i += 2; continue
        if ipa[i:i + 2] in V2: d = V2[ipa[i:i + 2]]; out += [(d[0], st), (d[1], 0)]; st = 0; i += 2; continue
        if c in V1: out.append((V1[c], st)); st = 0
        elif c in C1: out.append((C1[c], 0))
        i += 1
    _mem[w] = out or [('x', 0)]; return _mem[w]


def envelope(wav, hop=.01):
    import soundfile as sf; from scipy import signal
    x, sr = sf.read(wav, always_2d=True); x = x.mean(1); b, a = signal.butter(2, [250 / (sr / 2), 3500 / (sr / 2)], 'band'); y = signal.lfilter(b, a, x); n = int(sr * hop); k = len(y) // n
    e = np.sqrt((y[:k * n].reshape(k, n) ** 2).mean(1)); e = np.convolve(e, np.hanning(5) / np.hanning(5).sum(), 'same'); return np.clip(e / np.percentile(e[e > e.max() * .02], 92), 0, 1.4)


def make(words, wav='audio/vo.wav', lead=.03):
    e = envelope(wav); hop = .01; at = lambda t: e[min(len(e) - 1, max(0, int(t / hop)))]; keys = []
    for q, w in enumerate(words):
        s, t1 = w['s'], w['e']
        if q + 1 < len(words) and words[q + 1]['s'] - t1 < .12: t1 = words[q + 1]['s']
        while t1 - s > .1 and at(t1) < .06: t1 -= hop                          # the recording is silent at the word's edge: the mouth is too
        while t1 - s > .1 and at(s) < .04: s += hop
        P = sounds(w['w']); d = np.array([DUR[p] * (1.25 if k else 1) for p, k in P]); c = np.cumsum(d) - d / 2; T = s + (t1 - s) * c / d.sum(); half = (t1 - s) * d / d.sum() / 2
        for (p, k), t, h in zip(P, T, half):
            r = min(.07, max(.02, h * 1.1)); span = np.arange(t - r, t + r + 1e-6, hop); v = np.array([at(x) for x in span]); near = 1 - .35 * np.abs(span - t) / r
            if p in VOW: t = span[int(np.argmax(v * near))]                    # vowels sit on the loud moments, closed lips on the quiet ones
            elif p == 'M': t = span[int(np.argmin(v + .3 * np.abs(span - t) / r))]
            t = max(t, keys[-1][0] + .028) if keys else t
            g = .55 + .45 * min(1, at(t) / .8) if p in VOW else 1.0
            keys.append([t, p, g, k])
        gap = (words[q + 1]['s'] if q + 1 < len(words) else t1 + 1) - t1
        if gap > .14: keys += [[max(t1 + .03, keys[-1][0] + .04), '_', 1, 0]] + ([[words[q + 1]['s'] - .07, '_', 1, 0]] if q + 1 < len(words) and gap > .3 else [])
    if keys: keys.insert(0, [max(0, keys[0][0] - .12), '_', 1, 0])
    return [[round(max(0, t - lead), 3), p, round(float(g), 2), k] for t, p, g, k in keys]
