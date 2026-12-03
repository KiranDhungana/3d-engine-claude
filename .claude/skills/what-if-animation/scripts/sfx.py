"""Step 7: sound. Picks the episode's sound effects and music bed from LOCAL sound files (no generation, no cost),
lines each hit up on its frame, mixes the effects and music stems, and sets their levels against the voice.

python <skill>/scripts/sfx.py <slug> [--dry]
python <skill>/scripts/sfx.py --list [word]     every sound file available (or only those whose path contains word)
Reads  src/episodes/<slug>/episode.json "sound", timeline.json and words.json
Writes public/<slug>/sfx.wav and music.wav, sets their volumes in timeline.json.
--dry shows which file each clip resolves to, without mixing.

Where sounds come from (in this order): studio/library/sfx/ (the skill's starter clips), then every folder listed in
studio/library/sources.json (here: D:/stickman-studio/templates/sfx-lib and .../music). Add your own files to
library/sfx/ or to a listed folder.

"sound": {
  "clips":   {"name": "search", ...}                  a file found by searching sound paths for that text, e.g.
                                                        "whoosh", "sfx-lib/boing", "pop-99ba", "upbeat-jazz";
                                                        "search#2" takes the 2nd match; a full path also works.
             {"name": ["search", seconds], ...}        the same, cut to that many seconds (with a short fade)
             (a name that already exists in library/sfx/, e.g. "title_boom", needs only "title_boom")
  "events":  [[cue, clip, gain, align, until], ...]   align "onset" (default: the attack lands on the cue) or "peak"
                                                        (the loudest moment does, for whooshes and booms); until = a cue
                                                        where the clip is cut with a short fade
  "repeats": [{"at": cue, "clip": name, "n": 15, "every": 2, "gain": [lo, hi], "pitch": [lo, hi]}]
                                                        one clip many times, each pitched a little differently
  "music":   {"clip": name, "until": cue, "reverse_looks": ["rewind"], "from": cue}
                                                        the bed starts at "from" (default 0), cut at "until"; during a look
                                                        listed in reverse_looks it plays what just played, backwards
  "levels":  {"sfx_lu": 1.5, "music_lu": -9.5}         integrated loudness of each stem against the voice's
}
Cues are the same as in plan.py: "S3+2", "f:46", "s:1.5", "paste+3".
"""
import pathlib, sys

import numpy as np

from wi import SR, LIB, all_sounds, clip_path, decode, ep_dir, load_episode, load_json, loudness, pub_dir, resolve, save_json, stem, write_wav

if sys.argv[1] == '--list':
    q = sys.argv[2].lower() if len(sys.argv) > 2 else ''
    n = 0
    for d, p in all_sounds():
        rel = f'{d.name}/{p.relative_to(d).as_posix()}'
        if q in rel.lower():
            print(rel)
            n += 1
    print(f'{n} sound files')
    sys.exit(0)

slug = sys.argv[1]
dry = '--dry' in sys.argv
ep = load_episode(slug)
S = ep.get('sound') or load_json(ep_dir(slug) / 'sound.json')
if not S:
    raise SystemExit('episode.json has no "sound" section')
tl = load_json(ep_dir(slug) / 'timeline.json')
if not tl:
    raise SystemExit('No timeline.json: run plan.py first')
words = load_json(ep_dir(slug) / 'words.json', [])
FPS = tl['fps']
ids = [s['id'] for s in tl['shots']]
cue = lambda c: resolve(c, words, FPS, tl['segments'], ids)
DUR = tl['total'] / FPS + 0.4
SOUNDS = all_sounds()


def find(name, spec, secs):
    """A clip spec to a local file, or None."""
    if secs is not None:  # an old ElevenLabs-style ["prompt", seconds] that was generated before: its cached file
        p = clip_path(name, spec, secs)
        if p.exists():
            return p
    p = pathlib.Path(spec)
    if p.is_absolute() and p.exists():
        return p
    q, nth = (spec.rsplit('#', 1) + ['1'])[:2] if '#' in spec else (spec, '1')
    q = q.lower().replace('\\', '/')
    hits = [p for d, p in SOUNDS if q in f'{d.name}/{p.relative_to(d).as_posix()}'.lower()]
    if hits:
        return hits[min(len(hits), int(nth)) - 1]
    named = sorted(LIB.glob(f'{name}-*.*'))  # a starter clip with the same name
    return named[0] if named else None


need, missing = {}, []
for name, spec in S['clips'].items():
    secs = None
    if isinstance(spec, (list, tuple)):
        spec, secs = spec[0], (spec[1] if len(spec) > 1 else None)
    p = find(name, str(spec), secs)
    if p is None:
        missing.append(f'{name} ("{spec}")')
    need[name] = (p, secs)
print(f'{len(need)} clips, {len(need) - len(missing)} found locally')
for n, (p, s) in need.items():
    if p:
        if dry or missing or '--verbose' in sys.argv:
            print(f'  {n:16s} <- {p.parent.name}/{p.name}' + (f' (first {s} s)' if s else ''))
if missing:
    raise SystemExit('Not found: ' + ', '.join(missing) + '\nRun  python <skill>/scripts/sfx.py --list <word>  to see what exists, then change those clips in episode.json.')
if dry:
    sys.exit(0)

clips = {}
for n, (p, secs) in need.items():
    x = decode(p)
    if secs:
        x = x[:int(float(secs) * SR)].copy()
        f = min(len(x), int(0.05 * SR))
        if f:
            x[-f:] *= np.linspace(1, 0, f)
    clips[n] = x / max(1e-9, np.abs(x).max())  # every clip at the same peak, so the gains mean something


def onset(x, mode):
    a = np.abs(x)
    win = int(0.01 * SR)
    sm = np.convolve(a, np.ones(win) / win, mode='same')
    return int(np.argmax(sm)) if mode == 'peak' else int(np.argmax(sm > 0.2 * sm.max()))


def put(buf, frame, x, gain, align='onset', cut=None):
    i = int(frame / FPS * SR) - onset(x, align)
    if i < 0:
        x, i = x[-i:], 0
    if cut is not None:
        n = max(0, int(cut / FPS * SR) - i)
        x = x[:n].copy()
        f = min(len(x), int(0.08 * SR))
        if f:
            x[-f:] *= np.linspace(1, 0, f)
    j = min(len(buf), i + len(x))
    if j > i:
        buf[i:j] += x[: j - i] * gain


# ---------------------------------------------------------------- effects
sfx = np.zeros(int(DUR * SR))
for ev in S.get('events', []):
    c, name, gain = ev[0], ev[1], ev[2]
    align = ev[3] if len(ev) > 3 else 'onset'
    until = cue(ev[4]) if len(ev) > 4 and ev[4] else None
    put(sfx, cue(c), clips[name], gain, align, until)
for r in S.get('repeats', []):
    base = clips[r['clip']]
    g0, g1 = r.get('gain', [0.3, 0.3])
    p0, p1 = r.get('pitch', [1, 1])
    start = cue(r['at'])
    for i in range(r['n']):
        k = p0 + (p1 - p0) * ((i * 37) % 11) / 10
        shifted = np.interp(np.arange(0, len(base), k), np.arange(len(base)), base)
        put(sfx, start + r.get('every', 2) * i, shifted, g0 + (g1 - g0) * ((i * 53) % 7) / 6)

# ---------------------------------------------------------------- music
music = np.zeros(int(DUR * SR))
M = S.get('music')
if M:
    m = clips[M['clip']]
    m0 = int(cue(M['from']) / FPS * SR) if M.get('from') else 0
    if M.get('loop') and len(m) < len(music) - m0:  # long-form: repeat the bed with a 1 s crossfade at each join
        xf = min(SR, len(m) // 4)
        bed = m.copy()
        while len(bed) < len(music) - m0:
            ramp = np.linspace(0, 1, xf)
            bed[-xf:] = bed[-xf:] * (1 - ramp) + m[:xf] * ramp
            bed = np.concatenate([bed, m[xf:]])
        m = bed
    n = min(len(music) - m0, len(m))
    music[m0:m0 + n] = m[:n]
    for seg_look in M.get('reverse_looks', []):
        runs = []
        for s in tl['segments']:
            if s.get('look') == seg_look:
                if runs and runs[-1][1] == s['a']:
                    runs[-1][1] = s['b']
                else:
                    runs.append([s['a'], s['b']])
        for a, b in runs:
            i, j = int(a / FPS * SR), int(b / FPS * SR)
            seg = music[max(0, i - 2 * (j - i)): i][::-2][: j - i]  # what just played, backwards at double speed
            music[i: i + len(seg)] = seg * 0.55
    if M.get('until'):
        end = int(cue(M['until']) / FPS * SR)
        f = int(0.03 * SR)
        music[max(0, end - f): end] *= np.linspace(1, 0, min(f, end))
        music[end:] = 0

# ---------------------------------------------------------------- stems and levels against the voice
pub = pub_dir(slug)
write_wav(pub / 'sfx.wav', sfx, 0.98)
if M:
    write_wav(pub / 'music.wav', music, 0.98)
L = {'sfx_lu': 1.5, 'music_lu': -9.5}
L.update(S.get('levels', {}))
v_lufs, _ = loudness(stem(slug, 'voice'))
s_lufs, _ = loudness(pub / 'sfx.wav')
m_lufs, _ = loudness(pub / 'music.wav') if M else (float('-inf'), 0)
gain_db = {'voice': 0.0, 'sfx': v_lufs + L['sfx_lu'] - s_lufs}
if M:
    gain_db['music'] = v_lufs + L['music_lu'] - m_lufs
top = max(gain_db.values())
vols = {k: round(min(1.0, 0.8 * 10 ** ((g - top) / 20)), 4) for k, g in gain_db.items()}  # the loudest stem at 0.8
audio = tl.get('audio', {})
audio.update({'voice': f'{slug}/{stem(slug, "voice").name}', 'sfx': f'{slug}/sfx.wav', 'voiceVol': vols['voice'], 'sfxVol': vols['sfx']})
if M:
    audio.update({'music': f'{slug}/music.wav', 'musicVol': vols['music']})
tl['audio'] = audio
save_json(ep_dir(slug) / 'timeline.json', tl)
print(f'voice {v_lufs:.1f} LUFS, effects stem {s_lufs:.1f}, music stem {m_lufs:.1f}')
print(f'volumes in the mix: {vols} (effects {L["sfx_lu"]:+.1f} LU and music {L["music_lu"]:+.1f} LU against the voice)')
