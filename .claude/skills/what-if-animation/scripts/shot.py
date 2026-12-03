"""Edit the shot ledger one small change at a time (no reading or rewriting episode.json: tiny tool calls).

python <skill>/scripts/shot.py <slug> --list [A]           one compact line per shot (only chapter A's shots with "A")
python <skill>/scripts/shot.py <slug> A3 --show             that shot as one JSON line
python <skill>/scripts/shot.py <slug> A3 cam=close move=push cast.0.act=shock cast.0.at=sells props-=0
python <skill>/scripts/shot.py <slug> A3,A4,B1 opts.night=true        the same change on several shots
python <skill>/scripts/shot.py <slug> A3 cast+=who:mo,pos:right,act:wave   ui+=kind:label,text:$5,at:five
python <skill>/scripts/shot.py <slug> --add-after A3 id=A3b at=but set=place opts.kind=cafe cast+=who:pip,act:shrug
python <skill>/scripts/shot.py <slug> --delete A3b
python <skill>/scripts/shot.py <slug> --ok A1,A2  (or --ok all)     mark shots reviewed (drops "draft")

key=value     a field (set, cam, move, on, at, look, dim, note, line ...); dotted paths reach inside: opts.kind,
              cast.0.act, props.1.at, ui.0.text. key= (empty) removes the field.
list+=a:1,b:2 appends an item to cast / props / ui / faces; list-=N removes item N.
Values: numbers, true/false/null and [..]/{..} JSON are parsed; anything else is text (cues like "word#2" stay text).
Every change is checked with ledger.py (same rules as the build): a change it rejects is not saved. Saves episode.json with
one line per shot, so a person (or Claude) can read a shot without reading the file.
"""
import json, re, subprocess, sys

from wi import SKILL_DIR, STUDIO, ep_dir, load_episode, save_json

args = sys.argv[1:]
if len(args) < 2:
    raise SystemExit(__doc__)
slug, rest = args[0], args[1:]
ep = load_episode(slug)
shots = ep.setdefault('shots', [])
idx = lambda sid: next((i for i, s in enumerate(shots) if s.get('id') == sid), None)


def val(v):
    if v == '':
        return None
    if re.fullmatch(r'-?\d+(\.\d+)?', v) or v in ('true', 'false', 'null') or v[:1] in '[{':
        try:
            return json.loads(v)
        except ValueError:
            pass
    return v


def item(spec):  # "who:mo,pos:right,act:wave" -> {...}; a JSON object also works
    if spec.startswith('{'):
        return json.loads(spec)
    out = {}
    for part in re.split(r',(?=[\w.]+:)', spec):
        k, _, v = part.partition(':')
        out[k.strip()] = val(v.strip())
    return out


def line(s):
    cast = ' '.join(f"{c.get('who')}:{c.get('act', 'idle')}" + (f"@{c['at']}" if 'at' in c else '') for c in s.get('cast', []))
    extra = ' '.join([p.get('kind', '') for p in s.get('props', [])] + [u.get('kind', '') + (f"={u['text']}" if u.get('text') else '') for u in s.get('ui', [])])
    o = s.get('opts') or {}
    st = s.get('set', '') + (f":{o['kind']}" if o.get('kind') else '')
    cam = s.get('cam', 'wide') if isinstance(s.get('cam', 'wide'), str) else 'custom'
    return f"{s.get('id', '?'):5s} {('@' + str(s['at'])) if 'at' in s else '':12s} {st:16s} {cam:7s} {s.get('move', ''):6s} {cast:30s} {extra}{'  [draft]' if s.get('draft') else ''}"


def apply(s, kv):
    k, op, v = re.match(r'^([\w.]+?)(\+=|-=|=)(.*)$', kv).groups()
    path = k.split('.')
    tgt = s
    for p in path[:-1]:
        tgt = tgt[int(p)] if isinstance(tgt, list) else tgt.setdefault(p, {})
    last = path[-1]
    if op == '+=':
        (tgt.setdefault(last, []) if isinstance(tgt, dict) else tgt[int(last)]).append(item(v))
    elif op == '-=':
        lst = tgt[last] if isinstance(tgt, dict) else tgt[int(last)]
        lst.pop(int(v))
        if not lst and isinstance(tgt, dict):
            tgt.pop(last)
    elif isinstance(tgt, list):
        tgt[int(last)] = val(v)
    elif val(v) is None and v == '':
        tgt.pop(last, None)
    else:
        tgt[last] = val(v)


def check():
    r = subprocess.run([sys.executable, str(SKILL_DIR / 'scripts' / 'ledger.py'), slug, 'edit'], cwd=STUDIO, capture_output=True, text=True)
    if r.returncode:
        print((r.stdout + r.stderr).strip()[-1500:])
        return False
    return True


before = json.dumps(shots)
EP = ep_dir(slug) / 'episode.json'
original = EP.read_text(encoding='utf-8')


def undo():
    EP.write_text(original, encoding='utf-8')  # a change the build would reject is not kept
    check()
if rest[0] == '--list':
    pre = rest[1] if len(rest) > 1 else ''
    card = f'CH{ord(pre[0].upper()) - 64}' if pre else ''
    for s in shots:
        sid = s.get('id', '')
        if not pre or sid == card or (sid.startswith(pre) and sid[len(pre):][:1].isdigit()):
            print(line(s))
    sys.exit(0)
if rest[0] == '--ok':
    ids = [s['id'] for s in shots] if rest[1] == 'all' else rest[1].split(',')
    for sid in ids:
        if idx(sid) is not None:
            shots[idx(sid)].pop('draft', None)
    save_json(ep_dir(slug) / 'episode.json', ep)
    print(f'reviewed: {len(ids)} shots; {sum(1 for s in shots if s.get("draft"))} still drafts')
    sys.exit(0)
if rest[0] == '--delete':
    for sid in rest[1].split(','):
        if idx(sid) is None:
            raise SystemExit(f'no shot {sid}')
        shots.pop(idx(sid))
    save_json(EP, ep)
    if not check():
        undo()
        raise SystemExit(f'not deleted: the problems above (a later cue may need {rest[1]})')
    print(f'deleted {rest[1]}')
    sys.exit(0)
if rest[0] == '--add-after':
    i = idx(rest[1])
    if i is None:
        raise SystemExit(f'no shot {rest[1]}')
    new = {}
    for kv in rest[2:]:
        apply(new, kv)
    if 'id' not in new or idx(new['id']) is not None:
        raise SystemExit('give the new shot a new id=...')
    new.setdefault('set', shots[i].get('set'))
    if 'opts' not in new and shots[i].get('opts') and new['set'] == shots[i].get('set'):
        new['opts'] = dict(shots[i]['opts'])  # same place, same seed: continuity
    shots.insert(i + 1, {'id': new.pop('id'), **new})
    targets = [new_id := shots[i + 1]['id']]
else:
    targets = rest[0].split(',')
    for sid in targets:
        if idx(sid) is None:
            raise SystemExit(f'no shot {sid} (shot.py {slug} --list shows the ids)')
    for sid in targets:
        s = shots[idx(sid)]
        if rest[1:] == ['--show']:
            print(json.dumps(s, ensure_ascii=False))
            continue
        for kv in rest[1:]:
            try:
                apply(s, kv)
            except (AttributeError, IndexError, KeyError, ValueError) as e:
                raise SystemExit(f'{sid}: could not apply "{kv}" ({e.__class__.__name__}: {e})')
    if rest[1:] == ['--show']:
        sys.exit(0)
if json.dumps(shots) == before:
    sys.exit(0)
save_json(EP, ep)
if not check():
    undo()
    raise SystemExit('not saved: fix the value and run it again')
# a word cue must be a word of the script (ledger.py can only check its timing after the voice exists)
spoken = {re.sub(r"[^\w']", '', w).lower() for b in ep.get('script', []) for w in b['text'].replace('’', "'").split()}
for sid in targets:
    s = shots[idx(sid)]
    cues = [s.get('at')] + [x.get(k) for lst in ('cast', 'props', 'ui') for x in s.get(lst, []) for k in ('at', 'until')]
    for c in cues:
        if isinstance(c, str) and not re.match(r'^([+-]?\d+|s:|end|f:)', c):
            w = re.sub(r'(#\d+)?([+-]\d+)?$', '', c).lower().replace('’', "'")
            if spoken and re.sub(r"[^\w']", '', w) not in spoken:
                print(f'{sid}: cue "{c}" is not a word of the script (check the spelling)')
    print(line(s))
