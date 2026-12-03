"""Long-form mode: the sound plan, written automatically from the ledger (like stickman-studio's autosfx).

python <skill>/scripts/autosfx.py <slug>        after ledger.py; writes episode.json "sound", then run sfx.py
Writes src/episodes/<slug>/sound.json. Ambience per set (cut where the set changes), a soft whoosh on set changes, a sound for each action and pop-in,
a boom on chapter cards and titles, the counter on counts, the power look's sound, and the music bed looped under
everything. Add your own events in episode.json "sound_extra": [[cue, clip, gain], ...] and they are kept.
Every clip is a local file (library/sfx/ starter clips); writes out/<slug>/sfx-plan.txt (summary first line).
"""
import json, sys

from wi import STUDIO, ep_dir, load_episode, load_json, out_dir, save_json

slug = sys.argv[1]
ep = load_episode(slug)
tl = load_json(ep_dir(slug) / 'timeline.json')
led = load_json(ep_dir(slug) / 'ledger.json')
if not tl or not led:
    raise SystemExit('Run plan.py and ledger.py first.')
FPS = tl['fps']
C = lambda n: f'sfx/{n}-'
CLIPS = ['room_tone', 'class_murmur', 'roof_wind', 'fall_whoosh', 'pop', 'sparkle', 'gasp', 'land', 'step', 'dizzy', 'shades', 'ding',
         'title_boom', 'counter_tick', 'select_draw', 'switch_off', 'rewind_start', 'glitch', 'drone_hit', 'paper_land', 'clink', 'music']
AMB = {'kitchen': ('room_tone', 0.1), 'study': ('room_tone', 0.1), 'bedroom': ('room_tone', 0.08), 'stairwell': ('room_tone', 0.08),
       'classroom': ('class_murmur', 0.1), 'rooftop': ('roof_wind', 0.12), 'city': ('roof_wind', 0.12)}
ACT = {'cheer': ('sparkle', 0.22, 8), 'shock': ('gasp', 0.14, 3), 'jump': ('land', 0.3, 11), 'dizzy': ('dizzy', 0.2, 2), 'cool': ('shades', 0.3, 4),
       'point': ('select_draw', 0.12, 4), 'phone': ('ding', 0.15, 6), 'wave': ('pop', 0.1, 5)}
UIQ = {'label': ('pop', 0.22), 'tag': ('pop', 0.22), 'toast': ('pop', 0.2), 'float': ('pop', 0.16), 'title': ('title_boom', 0.28), 'count': ('counter_tick', 0.07),
       'bars': ('select_draw', 0.18), 'list': ('pop', 0.16), 'versus': ('title_boom', 0.2), 'sparkle': ('sparkle', 0.18), 'rings': ('sparkle', 0.15)}
LOOK = {'freeze': 'switch_off', 'tape': 'rewind_start', 'glitch': 'glitch', 'red': 'drone_hit'}

PLACES = json.loads((STUDIO / 'src' / 'engine' / 'sets' / 'places.json').read_text(encoding='utf-8'))
for k, v in PLACES.items():  # generated places: each recipe names its ambience; a place change counts as a set change
    if not k.startswith('_'):
        AMB[f'place:{k}'] = (v.get('amb', 'room_tone') if v.get('amb') in CLIPS else 'room_tone', 0.08 if v.get('amb') == 'class_murmur' else 0.1)
SCENES = json.loads((STUDIO / 'src' / 'engine' / 'sets' / 'scenes.json').read_text(encoding='utf-8'))
for k, v in SCENES.items():  # outdoor scenes, the same way
    if not k.startswith('_'):
        AMB[f'scene:{k}'] = (v.get('amb', 'roof_wind') if v.get('amb') in CLIPS else 'roof_wind', 0.08 if v.get('amb') == 'class_murmur' else 0.12)


def set_key(spec):
    st = spec.get('set')
    if st == 'place':
        kind = (spec.get('opts') or {}).get('kind', 'generic')
        return f'place:{kind if kind in PLACES else "generic"}'
    if st == 'scene':
        kind = (spec.get('opts') or {}).get('kind', 'outdoor')
        return f'scene:{kind if kind in SCENES else "outdoor"}'
    return st


segs = tl['segments']
first = {}
for s in segs:
    first.setdefault(s['shot'], s)
events, plan = [], []


def ev(f, clip, gain, align='onset', until=None, why=''):
    e = [f'f:{int(f)}', clip, round(gain, 3), align] + ([f'f:{int(until)}'] if until is not None else [])
    events.append(e)
    plan.append(f'{f / FPS:7.2f}s  {clip:13s} {why}')


# ambience runs per set, and a whoosh where the set changes
run_set, run_a = None, 0
for i, s in enumerate(segs + [{'shot': None, 'a': tl['total']}]):
    st = set_key(led['shots'].get(s['shot'], {})) if s['shot'] else None
    if st != run_set:
        if run_set in AMB:
            clip, g = AMB[run_set]
            ev(run_a, clip, g, 'onset', s['a'], f'ambience {run_set}')
        if s['shot'] and i > 0 and st != 'chapter':
            ev(s['a'], 'fall_whoosh', 0.2 if s['shot'] in led.get('transitions', {}) else 0.12, 'peak', None, f'set change to {st}')
        run_set, run_a = st, s['a']
    elif s['shot'] and i > 0 and s['shot'] in led.get('transitions', {}):
        ev(s['a'], 'fall_whoosh', 0.2, 'peak', None, f'transition into {s["shot"]}')

for sid, spec in led['shots'].items():
    if sid not in first:
        continue
    a = first[sid]['a']
    if spec.get('move') == 'crash':
        ev(a + (spec.get('moveAt') or 0), 'title_boom', 0.2, 'peak', None, f'{sid} crash zoom')
    booms = set()  # a flash and a shock on the same frame share one hit
    for e in spec.get('fx', []):
        if e.get('kind') in ('rain', 'sparkles'):
            ev(a + (e.get('at') or 0), 'sparkle', 0.16, 'onset', None, f'{sid} {e["kind"]}')
        elif e.get('kind') in ('shock', 'flash') and (e.get('at') or 0) not in booms:
            booms.add(e.get('at') or 0)
            ev(a + (e.get('at') or 0), 'title_boom', 0.18, 'peak', None, f'{sid} {e["kind"]}')
    if spec.get('set') == 'chapter':
        ev(a, 'title_boom', 0.3, 'peak', None, f'chapter card {sid}')
        continue
    for c in spec.get('cast', []):
        act = c.get('act', 'idle')
        if act in ACT:
            clip, g, d = ACT[act]
            ev(a + (c.get('at') or 0) + d, clip, g, 'onset', None, f'{sid} {c["who"]} {act}')
        if act in ('walk', 'run'):
            n = max(1, ((c.get('until') or (c.get('at') or 0) + 40) - (c.get('at') or 0)) // (8 if act == 'walk' else 5))
            for k in range(min(n, 12)):
                ev(a + (c.get('at') or 0) + k * (8 if act == 'walk' else 5), 'step', 0.08, 'onset', None, f'{sid} step')
    for p in spec.get('props', []):
        if p.get('at') is not None or p.get('pop'):
            ev(a + (p.get('at') or 0), 'pop', 0.2, 'onset', None, f'{sid} {p["kind"]} pops in')
    for u in spec.get('ui', []):
        if u['kind'] in UIQ:
            clip, g = UIQ[u['kind']]
            ev(a + (u.get('at') or 0), clip, g, 'peak' if clip == 'title_boom' else 'onset', None, f'{sid} {u["kind"]}')
looks = led.get('looks', {})
prev_look = None
for s in segs:
    lk = s.get('look')
    if lk and lk != prev_look and looks.get(lk, {}).get('preset') in LOOK:
        ev(s['a'], LOOK[looks[lk]['preset']], 0.35, 'onset', None, f'look {lk} starts')
    prev_look = lk

for e in ep.get('sound_extra', []):
    events.append(e)
    plan.append(f'  extra  {e}')

events.sort(key=lambda e: int(str(e[0])[2:]) if str(e[0]).startswith('f:') else 0)
save_json(ep_dir(slug) / 'sound.json', {
    'clips': {n: C(n) for n in CLIPS},
    'events': events,
    'music': {'clip': 'music', 'loop': True},
    'levels': {'sfx_lu': -4.0, 'music_lu': -12.0, **ep.get('levels', {})},  # episode.json "levels" overrides (a busy mix: lower sfx_lu)
})  # its own file: hundreds of events would otherwise bloat episode.json
if 'sound' in ep:
    ep.pop('sound')
    save_json(ep_dir(slug) / 'episode.json', ep)
n_act = sum(1 for p in plan if 'ambience' not in p and 'set change' not in p)
lines = [f'sfx plan: {len(events)} events ({n_act} actions/pop-ins), ambience per set, music bed looped for {tl["total"] / FPS:.0f} s'] + sorted(plan)
(out_dir(slug) / 'sfx-plan.txt').write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(lines[0])
