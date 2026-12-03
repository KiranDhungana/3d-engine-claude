"""Long-form mode: the shot ledger. Turns episode.json "shots" (one line per shot, see references/ledger.md) into
the edit, checks every entry against what the engine can draw, and resolves every word cue to a frame.

python <skill>/scripts/ledger.py <slug> edit      writes episode.json "edit" from the shots' "at" cues (before plan.py)
python <skill>/scripts/ledger.py <slug>           after plan.py: writes src/episodes/<slug>/ledger.json (+ index.tsx,
                                                  + the registry entry) with every cue as a frame of the shot's clock
Cue forms inside a shot: "word", "word#2" (2nd time inside the shot), "word+4" / "word-3" (frames), "+12" (frames
after the cut), "s:1.5" (seconds after the cut), "end-10" (frames before the shot ends), or a number (frames).
"""
import json, re, sys

from wi import STUDIO, ep_dir, load_episode, load_json, norm, save_json

SETS = ['place', 'scene', 'stage', 'kitchen', 'study', 'classroom', 'bedroom', 'stairwell', 'rooftop', 'schematic', 'city', 'chapter']
CAST = ['pip', 'pipHood', 'pipInk', 'mo', 'sis', 'mom', 'suit']
ACTS = ['point', 'wave', 'cheer', 'shrug', 'think', 'facepalm', 'shock', 'sad', 'talk', 'hold', 'phone', 'sleep', 'walk', 'run', 'jump', 'idle', 'look', 'cool', 'dizzy', 'float']
FACES = ['neutral', 'happy', 'smug', 'shock', 'worried', 'oops', 'cool', 'dizzy', 'tired']
PROPS = ['mug', 'cookie', 'cookies', 'plate', 'paper', 'papers', 'clock', 'calendar', 'book', 'books', 'laptop', 'phone', 'paperball', 'pizza', 'pizzabox', 'cat', 'coin', 'cash', 'box', 'sign', 'bulb', 'heart', 'trophy', 'question', 'exclaim']
UIS = ['label', 'title', 'tag', 'gauge', 'dial', 'count', 'float', 'toast', 'chip', 'bars', 'versus', 'list', 'icon', 'arrow', 'text', 'rings', 'stars', 'sparkle']
CAMS = ['wide', 'medium', 'close', 'xclose']
FX = ['speedlines', 'shock', 'flash', 'rain', 'sparkles', 'none']
TRANS = ['whip', 'push', 'zoom', 'wipe', 'match']
MOVES = ['push', 'pull', 'pan-l', 'pan-r', 'still', 'zoom-in', 'zoom-out', 'tilt-down', 'tilt-up', 'track', 'crash', 'whip']
PRESETS = ['freeze', 'tape', 'cool', 'warm', 'red', 'glitch']

slug = sys.argv[1]
mode = sys.argv[2] if len(sys.argv) > 2 else 'resolve'
ep = load_episode(slug)
shots = ep.get('shots', [])
if not shots:
    raise SystemExit('episode.json has no "shots": write the ledger first (references/ledger.md).')
errors = []


def bad(sid, msg):
    errors.append(f'{sid}: {msg}')


# ---------------------------------------------------------------- check the entries (both modes)
ids = set()
for i, s in enumerate(shots):
    sid = s.get('id') or f'#{i + 1}'
    if sid in ids:
        bad(sid, 'duplicate id')
    ids.add(sid)
    if s.get('set') not in SETS:
        bad(sid, f'set "{s.get("set")}" is not one of {SETS}')
    if s.get('set') == 'place' and not (s.get('opts') or {}).get('kind'):
        bad(sid, 'set "place" needs opts.kind (a recipe in src/engine/sets/places.json, or any name: the generic room with that name on a sign)')
    if s.get('set') == 'place' and (s.get('opts') or {}).get('near') not in (None, False, 'none', 'counter', 'desk', 'table', 'cloth', 'labbench', 'checkout', 'reception'):
        bad(sid, f'opts.near "{s["opts"]["near"]}" is not one of none, counter, desk, table, cloth, labbench, checkout, reception')
    cam = s.get('cam', 'wide')
    if isinstance(cam, str) and cam not in CAMS:
        bad(sid, f'cam "{cam}" is not one of {CAMS} or {{"x","y","z"}}')
    if s.get('move', 'push') not in MOVES:
        bad(sid, f'move "{s.get("move")}" is not one of {MOVES}')
    for e in s.get('fx', []):
        if e.get('kind') not in FX:
            bad(sid, f'fx "{e.get("kind")}" is not one of {FX}')
    tr = s.get('trans')
    if tr is not None and (tr if isinstance(tr, str) else tr.get('kind')) not in TRANS:
        bad(sid, f'trans "{tr}" is not one of {TRANS}')
    for c in s.get('cast', []):
        if c.get('who') not in CAST:
            bad(sid, f'cast "{c.get("who")}" is not one of {CAST}')
        if c.get('act', 'idle') not in ACTS:
            bad(sid, f'act "{c.get("act")}" is not one of {ACTS}')
        if c.get('face') and c['face'] not in FACES:
            bad(sid, f'face "{c["face"]}" is not one of {FACES}')
    for p in s.get('props', []):
        if p.get('kind') not in PROPS:
            bad(sid, f'prop "{p.get("kind")}" is not one of {PROPS}')
    for u in s.get('ui', []):
        if u.get('kind') not in UIS:
            bad(sid, f'ui "{u.get("kind")}" is not one of {UIS}')
    if i > 0 and 'at' not in s:
        bad(sid, 'no "at": the word its cut lands on')
for name, lk in ep.get('looks', {}).items():
    if lk.get('preset') not in PRESETS:
        bad(name, f'look preset "{lk.get("preset")}" is not one of {PRESETS}')
if errors:
    raise SystemExit('Fix these ledger entries:\n  ' + '\n  '.join(errors))

# ---------------------------------------------------------------- mode "edit": the cuts from the shots
if mode == 'edit':
    edit = []
    for i, s in enumerate(shots):
        e = {'shot': s['id'], 'at': s.get('at', 'f:0') if i else 'f:0'}
        if s.get('look'):
            e['look'] = s['look']
        edit.append(e)
    save_json(ep_dir(slug) / 'edit.json', edit)  # kept out of episode.json, so the file Claude edits stays small
    if 'edit' in ep or 'tail' not in ep:
        ep.pop('edit', None)
        ep.setdefault('tail', 1.2)
        save_json(ep_dir(slug) / 'episode.json', ep)
    print(f'edit: {len(edit)} cuts from the ledger')
    sys.exit(0)

# ---------------------------------------------------------------- mode "resolve": every cue to a shot frame
tl = load_json(ep_dir(slug) / 'timeline.json')
words = load_json(ep_dir(slug) / 'words.json', [])
if not tl or not words:
    raise SystemExit('Run voice.py and plan.py first.')
FPS = tl['fps']
first = {}
for seg in tl['segments']:
    first.setdefault(seg['shot'], seg)
CUE = re.compile(r'^(?P<w>[^+\-#]+?)(?:#(?P<n>\d+))?(?P<off>[+-]\d+)?$')
TOKEN = re.compile(r"[\w'’]+")  # the same word split as voice.py


def cue(sid, c, length):
    if c is None:
        return None
    if isinstance(c, (int, float)):
        return int(c)
    c = str(c).strip()
    if c.startswith('+'):
        return int(c[1:])
    if c.startswith('s:'):
        return round(float(c[2:]) * FPS)
    if c.startswith('end'):
        return length + int(c[3:] or 0)
    m = CUE.match(c)
    if not m:
        bad(sid, f'bad cue "{c}"')
        return 0
    a = first[sid]['a']
    target, nth, off = norm(m['w']), int(m['n'] or 1), int(m['off'] or 0)
    seen = 0
    for w in words:
        if round(w['s'] * FPS) < a - 3:
            continue
        if norm(w['w']) == target:
            seen += 1
            if seen == nth:
                local = round(w['s'] * FPS) - a + off
                if local > length + 2:
                    bad(sid, f'cue "{c}" is spoken after the shot ends (frame {local} of {length}): cue it in the shot it belongs to')
                return max(0, local)
    bad(sid, f'cue word "{m["w"]}" (#{nth}) is not spoken during or after this shot')
    return 0


lens = {s['id']: s['len'] for s in tl['shots']}
out = {}
transitions = {}
for s in shots:
    sid = s['id']
    if sid not in first:
        continue
    L = lens[sid]
    spec = {k: v for k, v in s.items() if k not in ('id', 'at', 'look', 'note', 'line', 'draft', 'trans')}
    if s.get('trans'):
        transitions[sid] = {'kind': s['trans']} if isinstance(s['trans'], str) else s['trans']
    for c in spec.get('cast', []):
        for k in ('at', 'until'):
            if k in c:
                c[k] = cue(sid, c[k], L)
        if isinstance(c.get('to'), str) and c['to'] not in ('left', 'right', 'center'):
            c['to'] = None
        if c.get('faces'):
            c['faces'] = [[cue(sid, f, L), e] for f, e in c['faces']]
    for p in spec.get('props', []):
        if 'at' in p:
            p['at'] = cue(sid, p['at'], L)
    for u in spec.get('ui', []):
        if 'at' in u:
            u['at'] = cue(sid, u['at'], L)
    if 'moveAt' in spec:
        spec['moveAt'] = cue(sid, spec['moveAt'], L)
    for e in spec.get('fx', []):
        if 'at' in e:
            e['at'] = cue(sid, e['at'], L)
    if ep.get('looks', {}).get(s.get('look'), {}).get('preset') == 'red':
        spec['rim'] = 'red'
    out[sid] = spec

# chapters: [{"title": "...", "at": "word"}] -> frames on the whole episode
chapters = []
for i, ch in enumerate(ep.get('chapters', [])):
    at = ch.get('at')
    if 'beat' in ch and at is None:  # from fromscript.py: the chapter starts on the first word of that beat
        k = sum(len(TOKEN.findall(b['text'])) for b in ep['script'][:ch['beat']])
        if k >= len(words):
            raise SystemExit(f'chapter {i + 1} "{ch.get("title")}": beat {ch["beat"]} is past the end of the voice')
        a = max(0, round(words[k]['s'] * FPS) - 4)
    elif isinstance(at, str) and at in first:  # a shot id: the chapter starts with that shot
        a = first[at]['a']
    else:
        target = norm(str(at))
        start = chapters[-1]['a'] + 1 if chapters else 0
        hit = next((w for w in words if round(w['s'] * FPS) >= start and norm(w['w']) == target), None)
        if not hit:
            raise SystemExit(f'chapter {i + 1} "{ch.get("title")}": cue "{at}" not found after the previous chapter')
        a = max(0, round(hit['s'] * FPS) - 4)
    chapters.append({'title': ch['title'], 'a': a})
for i, ch in enumerate(chapters):
    ch['b'] = chapters[i + 1]['a'] if i + 1 < len(chapters) else tl['total']
    ch['n'], ch['of'] = i + 1, len(chapters)

if errors:
    raise SystemExit('Fix these cues:\n  ' + '\n  '.join(errors))


def captions():
    """On-screen captions from the script's own words (as written: "$14", "$50,000."), timed by words.json: 1-3 words
    at a time, a new caption after a sentence or a clause ends. [[frame on, frame off, [[word, frame it is said], ...]], ...]"""
    shown = []  # (written word, first token index, last token index)
    k = 0
    for b in ep['script']:
        for w in b['text'].split():
            n = len(TOKEN.findall(w))
            if n == 0:  # an emoji or a dash rides with the word before it
                if shown:
                    shown[-1] = (shown[-1][0] + ' ' + w, shown[-1][1], shown[-1][2])
                continue
            shown.append((w, k, k + n - 1))
            k += n
    if k != len(words):
        print(f'captions: the script has {k} words, the voice {len(words)}; captions skipped')
        return []
    groups, cur = [], []
    for item in shown:
        cur.append(item)
        if len(cur) == 3 or re.search(r'[.!?…,:;]["\')”]*$', item[0]) or sum(len(x[0]) for x in cur) > 16:
            groups.append(cur)
            cur = []
    if cur:
        groups.append(cur)
    out_c = []
    for i, g in enumerate(groups):
        a = round(words[g[0][1]]['s'] * FPS)
        end = round(words[g[-1][2]]['e'] * FPS) + 8
        nxt = round(words[groups[i + 1][0][1]]['s'] * FPS) if i + 1 < len(groups) else end + 10
        out_c.append([a, min(end + 12, nxt), [[w, round(words[s]['s'] * FPS)] for w, s, _ in g]])
    return out_c


caps = captions() if ep.get('captions', ep.get('format') == 'portrait') else []
save_json(ep_dir(slug) / 'ledger.json', {'shots': out, 'looks': ep.get('looks', {}), 'chapters': chapters, 'format': ep.get('format', 'landscape'), 'captions': caps, 'transitions': transitions})

# ---------------------------------------------------------------- the episode's index.tsx and the registry
pid = ep['id']
var = re.sub(r'[^A-Za-z0-9]', '', pid)
var = var[0].lower() + var[1:]
idx = ep_dir(slug) / 'index.tsx'
idx.write_text(
    "import { defineLedgerEpisode, Timeline, Ledger } from '../../engine';\n"
    "import timeline from './timeline.json';\n"
    "import ledger from './ledger.json';\n\n"
    f"// A ledger episode: drawn from data only (episode.json -> ledger.json). Rebuild with make.py.\n"
    f"export const {var} = defineLedgerEpisode('{pid}', timeline as Timeline, ledger as unknown as Ledger);\n",
    encoding='utf-8')
reg = STUDIO / 'src' / 'episodes' / 'index.ts'
r = reg.read_text(encoding='utf-8')
if f"from './{slug}'" not in r:
    r = r.replace('\nexport const EPISODES = [', f"\nimport {{ {var} }} from './{slug}';\nexport const EPISODES = [", 1)
    r = re.sub(r'export const EPISODES = \[(.*?)\];', lambda m: f'export const EPISODES = [{m.group(1)}, {var}];', r, count=1, flags=re.S)
    reg.write_text(r, encoding='utf-8')
print(f'ledger: {len(out)} shots resolved, {len(chapters)} chapters' + (': ' + ', '.join(f'{c["n"]} {(c["b"] - c["a"]) / FPS:.0f}s' + (' (!)' if not 12 <= (c['b'] - c['a']) / FPS <= 75 else '') for c in chapters) if chapters else ''))
