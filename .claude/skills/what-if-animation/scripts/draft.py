"""Long-form mode: the auto-draft. Turns the script into a first-draft shot ledger, one shot per sentence, so Claude
reviews and restages shots instead of typing every line. It never touches the script's words.

python <skill>/scripts/draft.py <slug> [--force]      after make.py new; writes episode.json "shots"

What it fills in: a chapter card at each chapter (the next shot cuts a few words in), the chapter's room from its
keywords (the plain stage when nothing matches), the speaker talking on "[mo]" lines with a listener, everyday
props named in the sentence, a label for a figure and a versus card or chart when a sentence has two or more, a
title card on the "What if ...?" line, and camera sizes and moves varied shot to shot. Every shot keeps the sentence it
covers in "line", and is marked "draft": true until Claude has reviewed it (qa.py lists any left).
"""
import json, re, sys, zlib

from wi import STUDIO, ep_dir, load_episode, out_dir, save_json

slug = sys.argv[1]
ep = load_episode(slug)
if ep.get('shots') and '--force' not in sys.argv:
    raise SystemExit('episode.json already has shots; add --force to replace them with a fresh draft.')
TOKEN = re.compile(r"[\w'’]+")
NUMW = {'zero': 0, 'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
        'eleven': 11, 'twelve': 12, 'thirteen': 13, 'fourteen': 14, 'fifteen': 15, 'sixteen': 16, 'seventeen': 17, 'eighteen': 18,
        'nineteen': 19, 'twenty': 20, 'thirty': 30, 'forty': 40, 'fifty': 50, 'sixty': 60, 'seventy': 70, 'eighty': 80, 'ninety': 90}
SCALE = {'hundred': 100, 'thousand': 1000, 'million': 10 ** 6, 'billion': 10 ** 9}
SETS = [  # same keyword families as fromscript.py's suggestions, minus schematic (numbers are handled per sentence)
    ('kitchen', r'\b(kitchen|cook\w*|food|pizza|cookie\w*|fridge|eat\w*|breakfast|dinner|lunch\w*|snack\w*|coffee|mug|milk|sandwich\w*)\b'),
    ('classroom', r'\b(school|class\w*|teacher\w*|test|exam|quiz|student\w*|homework|grade\w*|lecture\w*|lesson\w*|graduat\w*)\b'),
    ('bedroom', r'\b(sleep\w*|bed|night|dream\w*|alarm|wake|woke|tired|midnight|snooze\w*|morning)\b'),
    ('study', r'\b(desk|laptop|computer|study|work\w*|essay)\b'),
    ('stairwell', r'\b(stairs?|hall\w*|upstairs|downstairs|door\w*)\b'),
    ('rooftop', r'\b(sky|sun\w*|roof|stars?|sunset)\b'),
    ('city', r'\b(city|street|bus|traffic|town|outside)\b'),
]
# the place generator's recipes (what-if-studio/src/engine/sets/places.json): each kind's words become a family "place:<kind>",
# checked before the hand-built rooms, so "office", "cafe", "hospital" ... get their own generated set
PLACES = {k: v for k, v in json.loads((STUDIO / 'src' / 'engine' / 'sets' / 'places.json').read_text(encoding='utf-8')).items() if not k.startswith('_')}
# the outdoor generator's recipes (scenes.json: park, street, beach ...) the same way, as "scene:<kind>", after the rooms
SCENES = {k: v for k, v in json.loads((STUDIO / 'src' / 'engine' / 'sets' / 'scenes.json').read_text(encoding='utf-8')).items() if not k.startswith('_')}
SETS = [(f'{fam}:{k}', r'\b(' + '|'.join(re.escape(w) for w in sorted(v['words'], key=len, reverse=True)) + r')\b') for fam, rc in (('place', PLACES), ('scene', SCENES)) for k, v in rc.items() if v.get('words')] + SETS
# a place no recipe covers ("at the post office"): the generic room with the place's name on a sign, and it is logged
PLACE_HEAD = r'(post office|police station|train station|fire station|petrol station|gas station|bus station|airport|hotel|museum|church|temple|mosque|factory|warehouse|pharmacy|bakery|barber\w*|salon|garage|studio|courtroom|court|prison|jail|zoo|campsite|lake|river|harbour|harbor|golf course|skate park|construction site|aquarium|theatre|stadium|arcade|bar|pub|club|nightclub|laundromat|dmv|embassy|casino|spa|daycare|nursery|vet|clinic|dentist\w*|shop|store|centre|center|hall|office)'
UNKNOWN = re.compile(r'\b(?:at|in|to|into|inside|from)\s+(?:the|a|an|my|our|his|her|their)\s+((?:[a-z]+\s){0,2}?' + PLACE_HEAD + r')\b', re.I)
NIGHT = r'\b(night|midnight|dark|[0-9]\s?am|late at night|evening)\b'
# an unnamed place borrows the closest recipe's furniture and shows its own name on the sign
LIKE = [(r'post office|dmv|embassy|police station|\w+ station|airport|hotel|vet|clinic|dentist\w*|daycare|nursery|courtroom|court', 'waiting'),
        (r'pharmacy|barber\w*|salon|arcade|laundromat|shop|store', 'shop'), (r'bakery', 'cafe'),
        (r'bar|pub|club|nightclub|casino', 'restaurant'), (r'prison|jail|factory|warehouse|garage', 'generic')]
# ... and an unnamed outdoor place borrows the closest outdoor scene
OUT_LIKE = [(r'zoo|golf course|lake|river', 'park'), (r'campsite', 'forest'), (r'stadium|skate park', 'schoolyard'),
            (r'harbour|harbor', 'marina'), (r'construction site', 'parking')]
NEAR_FOR_PROPS = {'living': 'table', 'gym': 'counter', 'hospital': 'reception', 'bank': 'counter', 'waiting': 'table', 'cinema': 'counter', 'generic': 'table'}
WHO = {'friend': 'mo', 'mate': 'mo', 'buddy': 'mo', 'sister': 'sis', 'mum': 'mom', 'mom': 'mom', 'mother': 'mom', 'boss': 'suit',
       'teacher': 'suit', 'manager': 'suit', 'principal': 'suit'}
CAST = ['pip', 'mo', 'sis', 'mom', 'suit']
EXTRA = ['mo', 'mom', 'suit', 'sis']  # who unknown speaker tags become, in order
PROPS = [('cash', r'\b(money|cash|dollars?|salary|paid|pay|rich|broke|\$)'), ('pizza', r'\bpizza'), ('cookies', r'\bcookies?\b'),
         ('mug', r'\b(coffee|tea|mug)\b'), ('phone', r'\b(phone|text\w*|call\w*|messag\w*|chat)\b'), ('books', r'\bbooks?\b'),
         ('laptop', r'\b(laptop|computer|email\w*)\b'), ('paper', r'\b(homework|paper|test|exam|essay|grade)\b'),
         ('clock', r'\b(late|clock|time|minutes?|hours?|alarm)\b'), ('bulb', r'\b(idea|genius|smart|realise|realize)\b'),
         ('heart', r'\b(love|crush|date)\b'), ('trophy', r'\b(win|won|winner|prize|champion)\b'), ('box', r'\b(box|package|parcel)\b'),
         ('question', r'\b(confus\w*|wonder\w*|why)\b')]
ACTS = [('cheer', r'\b(yes|win|won|rich|finally|amazing|best|love it)\b|!'), ('shock', r'\b(what|wait|no way|shock\w*|suddenly)\b'),
        ('sleep', r'\b(sleep\w*|asleep|snooze|nap)\b'), ('phone', r'\b(phone|call\w*|text\w*)\b'), ('facepalm', r'\b(again|forgot|oops|ugh|why)\b'),
        ('shrug', r'\b(maybe|whatever|somehow|nobody knows)\b'), ('think', r'\?|\b(think|idea|wonder)\b'), ('sad', r'\b(sad|broke|alone|lost|fail\w*)\b')]


def num_value(tok_seq):
    """Spelled or written numbers in a sentence, in order: [(text as said, value, is_money)]. "two dollars and twenty
    cents" is one amount (2.2), "twenty cents" is 0.2."""
    raw, cur, words, start = [], None, [], 0
    for i, t in enumerate(tok_seq + ['']):
        lw = t.lower().replace(',', '')
        if re.fullmatch(r'\d+(\.\d+)?', lw):
            raw.append([t, float(lw), i, i])
            continue
        if lw in NUMW:
            if cur is None:
                start = i
            cur = (cur or 0) + NUMW[lw]
            words.append(t)
        elif lw in SCALE and cur is not None:
            cur *= SCALE[lw]
            words.append(t)
        elif lw == 'and' and cur is not None and i + 1 < len(tok_seq) and tok_seq[i + 1].lower() in NUMW:
            words.append(t)
        else:
            if cur is not None:
                raw.append([' '.join(words), cur, start, i - 1])
            cur, words = None, []
    out, low = [], [t.lower() for t in tok_seq] + ['', '', '']
    for n in raw:
        unit = low[n[3] + 1]
        n.append(unit.startswith('dollar') or unit == 'bucks')
        if unit.startswith('cent'):
            n[1] /= 100
            n.append(True)
            n[4] = True
        out.append(n)
    merged = []
    for n in out:  # "2 dollars and 20 cents" -> one amount
        if merged and low[n[3] + 1].startswith('cent') and low[merged[-1][3] + 1].startswith('dollar') and low[merged[-1][3] + 2] == 'and' and merged[-1][3] + 3 == n[2]:
            merged[-1][1] += n[1]
            merged[-1][0] += ' ' + n[0]
            merged[-1][3] = n[3]
            continue
        merged.append(n)
    return [(n[0], n[1], n[4]) for n in merged]


def fmt(v, money):
    s = f'{v:,.0f}' if v == int(v) else f'{v:,.2f}'
    return ('$' + s) if money else s


def is_money(n, text):
    return n[2] or bool(re.search(r'\$|money|cost|price|pay|salary', text, re.I))


def sentences(text):
    return [s.strip() for s in re.findall(r'[^.!?…]+[.!?…]+["\')]*|[^.!?…]+$', text) if s.strip()]


# ---------------------------------------------------------------- the units: one per sentence, merging tiny ones
units = []  # {text, who, beat, chapter}
chap_at = {c['beat']: i + 1 for i, c in enumerate(ep.get('chapters', []))}
chapter = 0
for bi, b in enumerate(ep['script']):
    if bi in chap_at:
        chapter = chap_at[bi]
        units.append({'card': chapter, 'beat': bi})
    who = b.get('who', '')
    for s in sentences(b['text']):
        n = len(TOKEN.findall(s))
        prev = units[-1] if units else None
        if prev and 'card' not in prev and prev['who'] == who and prev['beat'] == bi and n <= 2 and len(TOKEN.findall(prev['text'])) < 14:
            prev['text'] += ' ' + s  # a one- or two-word sentence rides on the shot before it
            continue
        units.append({'text': s, 'who': who, 'beat': bi, 'chapter': chapter})

# ---------------------------------------------------------------- per chapter: its room and who is around
ch_text = {}
for u in units:
    if 'text' in u:
        ch_text.setdefault(u['chapter'], []).append(u['text'])
speaker_map, extra_i = {}, 0
for u in units:
    w = u.get('who')
    if w and w not in speaker_map:
        if w in CAST or w == 'pipHood':
            speaker_map[w] = 'pip' if w == 'pipHood' else w
        else:
            speaker_map[w] = EXTRA[extra_i % len(EXTRA)]
            extra_i += 1


def room_score(texts):
    t = ' '.join(texts)
    best = max((len(re.findall(rx, t, re.I)), -i) for i, (name, rx) in enumerate(SETS))  # ties: the earlier (more specific) family
    return best[0], SETS[-best[1]][0]


def unknown_place(texts):
    """A named place no recipe covers, e.g. "the post office": (kind, sign text) or None."""
    for t in texts:
        for m in UNKNOWN.finditer(t):
            name = m.group(1).lower().strip()
            if not any(name == w.lower() for v in list(PLACES.values()) + list(SCENES.values()) for w in v.get('words', [])):
                return name
    return None


main = room_score([x for t in ch_text.values() for x in t])
rooms = {}
for c, t in ch_text.items():
    hits, name = room_score(t)
    rooms[c] = name if hits >= 2 or (hits == 1 and main[0] < 2) else (main[1] if main[0] >= 2 else 'stage')
missing = {}
for c, t in ch_text.items():
    name = unknown_place(t)
    if name:  # the named place wins unless the rest of the chapter clearly says another room
        missing.setdefault(name, []).append(c)
        hits, _ = room_score([x.lower().replace(name, ' ') for x in t])
        if hits < 2 or rooms[c] == 'stage':
            rooms[c] = 'place:' + name
night = {c: bool(re.search(NIGHT, ' '.join(t), re.I)) for c, t in ch_text.items()}


def set_of(room, c):
    """The ledger set and opts for a room family: "place:<kind>" becomes set "place" with a stable seed per episode."""
    out_like = lambda kind: next((r for rx, r in OUT_LIKE if re.fullmatch(rf'(?:\w+\s)*?(?:{rx})', kind)), None)
    if room.startswith('scene:') or (room.startswith('place:') and room[6:] not in PLACES and out_like(room[6:])):
        kind = room[6:]
        o = {'kind': kind if kind in SCENES else out_like(kind) or 'outdoor', 'seed': zlib.crc32(f'{slug}:{kind}'.encode()) % 97 + 1}
        if kind not in SCENES:
            o['sign'] = kind.upper()
        if night.get(c):
            o['night'] = True
        return 'scene', o
    if not room.startswith('place:'):
        return room, {}
    kind = room[6:]
    like = kind if kind in PLACES else next((r for rx, r in LIKE if re.fullmatch(rf'(?:\w+\s)*?(?:{rx})', kind)), 'generic')
    o = {'kind': like, 'seed': zlib.crc32(f'{slug}:{kind}'.encode()) % 97 + 1}
    if kind not in PLACES:
        o['sign'] = kind.upper()
    if night.get(c):
        o['night'] = True
    return 'place', o
present = {}
for c, t in ch_text.items():
    who = {speaker_map[u['who']] for u in units if u.get('chapter') == c and u.get('who')}
    for k, v in WHO.items():
        if re.search(rf'\b{k}\b', ' '.join(t), re.I):
            who.add(v)
    who.discard('pip')
    present[c] = sorted(who)[:2]

# ---------------------------------------------------------------- the shots
CAMS = ['wide', 'medium', 'close', 'medium']
MOVES = ['push', 'zoom-in', 'pan-r', 'push', 'pull', 'pan-l']
OPEN_SETS = ('scene', 'city', 'rooftop', 'stage')


# the things a line can be about that the engine draws big (scene.tsx hero objects), and where each one lives
THINGS = [
    ('sportscar', r'\b(lamborghinis?|lambos?|ferraris?|porsches?|bugattis?|mclarens?|supercars?|sports ?cars?|sportscars?|race ?cars?)\b', 'parking'),
    ('jet', r'\b(private jets?|jets?|planes?|airplanes?)\b', 'airfield'),
    ('helicopter', r'\b(helicopters?|choppers?)\b', 'estate'),
    ('yacht', r'\b(yachts?|superyachts?)\b', 'marina'),
    ('mansion', r'\b(mansions?|villas?|palaces?)\b', 'estate'),
]
BUY = re.compile(r"\b(?:buy|buys|bought|buying|owns?)\s+(?:a|an|the|another|my|his|her|your|their|two|three)?\s*([a-z][a-z-]*(?:\s[a-z][a-z-]*)?)", re.I)
missing_things = {}


def show_thing(s, u):
    """A line about a thing the engine draws ("You buy a Lamborghini.") is shown with that thing: the shot moves to
    where it lives (a car park, an airfield, an estate, a marina) with the thing beside the cast. A thing bought that
    the engine can't draw yet is logged (library/missing-things.txt) so it can be added."""
    if s.get('set') in ('schematic', 'chapter') or any(x.get('kind') == 'title' for x in s.get('ui', [])):
        return
    hit = next(((k, kind) for k, rx, kind in THINGS if re.search(rx, u['text'], re.I)), None)
    if not hit:
        for m in BUY.finditer(u['text']):
            name = m.group(1).lower().strip()
            if not any(re.search(rx, name, re.I) for _, rx in PROPS):
                missing_things.setdefault(name, u['text'])
        return
    k, kind = hit
    o = {'kind': kind, 'seed': zlib.crc32(f'{slug}:{kind}'.encode()) % 97 + 1}
    if not any(it.get('k') == k or any(a.get('k') == k for a in it.get('alt', [])) for it in SCENES[kind]['items']):
        o['add'] = [{'k': k, 'u': 0.58, 'd': 0.5}]
    if night.get(u.get('chapter')):
        o['night'] = True
    s.update({'set': 'scene', 'opts': o, 'cam': 'wide'})
    s.pop('on', None)
    for c in s.get('cast', [])[:1]:
        c['pos'] = 'left'
        if c.get('act', 'idle') == 'idle':
            c['act'], c['at'] = 'cheer', 0
    s['cast'] = s.get('cast', [])[:1]


TIME_JUMP = r"\b(later|meanwhile|the next (day|morning|week|month|year)|years? ago|months? ago|yesterday|tomorrow|decades?)\b"
SUDDEN = r"^\W*(suddenly|but|then|instead|until|out of nowhere|boom)\b"
WIPES = ['push', None, 'wipe', None]  # a change of place: not every one, the hard cut stays the default


RAIN = [('cash', r'\b(billionaires?|millionaires?|jackpot|lottery|fortune|rich)\b'), ('bills', r'\b(taxes|tax|bills|debts?|invoices?)\b'), ('confetti', r'\b(congratulations|celebrate|party|won)\b')]


def pick_fx(s, u):
    """Effects with a reason: money words rain cash, debts rain bills, a win rains confetti, and a hero object sparkles."""
    if s.get('set') in ('chapter', 'schematic'):
        return
    fx = []
    for what, rx in RAIN:
        m = re.search(rx, u['text'], re.I)
        if m:
            fx.append({'kind': 'rain', 'what': what, 'at': m.group(0)})
            break
    if any(re.search(rx, u['text'], re.I) for _, rx, _ in THINGS):
        fx.append({'kind': 'sparkles', 'on': 0, 'w': 700, 'h': 420, 'at': 0})
    if fx:
        s['fx'] = fx


def pick_trans(s, u, shots):
    """A transition with a reason: a jump in time zooms through, a sudden turn whips, some other changes of place push
    or wipe. Most cuts stay hard, and two transitions never run in a row unless time jumps."""
    if not shots or s.get('set') == 'chapter' or shots[-1].get('set') == 'chapter':
        return
    where = lambda x: (x.get('set'), x.get('opts', {}).get('kind'))
    if re.search(TIME_JUMP, u['text'], re.I):
        s['trans'] = 'zoom'
    elif shots[-1].get('trans') or where(s) == where(shots[-1]):
        return
    elif re.search(SUDDEN, u['text'], re.I):
        s['trans'] = 'whip'
    else:
        tr = WIPES[sum(1 for a, b in zip(shots, shots[1:]) if where(a) != where(b)) % len(WIPES)]
        if tr:
            s['trans'] = tr


def pick_move(s, u, toks, shots):
    """The camera with a reason: a walk is tracked, a shouted line gets a crash zoom on its first shouted word, a new
    place is revealed (a tilt down from the sky outdoors, a zoom out indoors); the rest vary push, zoom and pans."""
    cast = s.get('cast', [])
    walker = next((i for i, c in enumerate(cast) if c.get('act') in ('walk', 'run')), None)
    if walker is not None and s.get('cam', 'wide') != 'close':
        s['on'] = walker
        cast[walker].setdefault('from', 'far-left')
        return 'track'
    shout = [t for t in toks if len(t) > 1 and t.isupper() and t not in ('POV', 'TV', 'OK')]
    if cast and shout and (len(shout) * 2 >= len(toks) or u['text'].rstrip().endswith('!')):
        s['moveAt'] = shout[0]
        s.setdefault('on', 0)
        return 'crash'
    prev_set = (shots[-1].get('set'), shots[-1].get('opts', {}).get('kind')) if shots else None
    if prev_set != (s.get('set'), s.get('opts', {}).get('kind')) and s.get('set') != 'schematic' and s.get('cam', 'wide') == 'wide':
        return 'tilt-down' if s.get('set') in OPEN_SETS else 'zoom-out'
    m = MOVES[len(shots) % len(MOVES)]
    if s.get('cam') == 'close' and m.startswith('pan'):
        m = 'push'
    return m


shots, k_in_ch, prev_cam, title_done = [], {}, None, False
letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
for i, u in enumerate(units):
    nxt = units[i + 1] if i + 1 < len(units) else None
    if 'card' in u:
        first = nxt['text'] if nxt and 'text' in nxt else ''
        shots.append({'id': f'CH{u["card"]}', 'at': (TOKEN.findall(first) or [''])[0], 'set': 'chapter', 'opts': {'n': u['card']}, 'draft': True})
        continue
    c = u['chapter']
    k_in_ch[c] = k_in_ch.get(c, 0) + 1
    sid = (letters[(c - 1) % 26] if c else 'S') + str(k_in_ch[c])
    toks = TOKEN.findall(u['text'])
    after_card = shots and shots[-1]['set'] == 'chapter' and shots[-1].get('at') == (toks[0] if toks else '')
    if not shots:
        at = None
    elif after_card:  # the card holds for the first few words, then this shot cuts in
        at = toks[4] if len(toks) >= 6 else None  # about 1.3 s of card
        if at is None:
            shots[-1]['note'] = 'short opening sentence: consider cueing the card on the previous beat or "+40"'
            at = '+40'
    else:
        at = toks[0] if toks else '+30'
    s = {'id': sid, 'line': u['text'], 'draft': True}
    if at:
        s['at'] = at
    nums = num_value(toks)
    is_title = bool(re.match(r'\s*what if\b', u['text'], re.I)) and not title_done
    if is_title:
        title_done = True
        rest = re.sub(r'^\s*what if\s+', '', u['text'], flags=re.I).rstrip('.?! ')
        line2 = rest.upper() + '?'
        size = max(48, min(96, int(1700 / (0.62 * max(1, len(line2))))))  # the second line fits the frame
        s.update({'set': 'rooftop', 'cast': [{'who': 'pip', 'act': 'cheer', 'at': '+18'}], 'ui': [{'kind': 'title', 'line1': 'WHAT IF', 'line2': line2, 'size': size, 'at': 0}]})
    elif len(nums) >= 2 and not u.get('who'):
        a, b = nums[0], nums[1]
        if len(nums) >= 3:
            s.update({'set': 'schematic', 'ui': [{'kind': 'bars', 'items': [[n[0][:10].upper(), n[1]] for n in nums[:5]], 'at': toks[0] if toks else 0}]})
        else:
            s.update({'set': 'schematic', 'ui': [{'kind': 'versus', 'a': [fmt(a[1], is_money(a, u['text'])), ''], 'b': [fmt(b[1], is_money(b, u['text'])), ''], 'at': 0}]})
        s['note'] = 'fill the versus/bars captions (what each number is)'
    else:
        room = rooms.get(c, 'stage')
        speaker = speaker_map.get(u.get('who', ''), '') if u.get('who') else ''
        others = [p for p in present.get(c, []) if p != speaker]
        if speaker:
            listener = 'pip' if speaker != 'pip' else (others[0] if others else 'mo')
            cast = [{'who': listener, 'pos': 'left', 'act': 'idle'}, {'who': speaker, 'pos': 'right', 'act': 'talk', 'at': 0}]
            if speaker == 'pip':
                cast = [{'who': speaker, 'pos': 'left', 'act': 'talk', 'at': 0}, {'who': listener, 'pos': 'right', 'act': 'idle'}]
            cam = 'medium' if prev_cam != 'medium' else 'close'
            st, so = set_of(room, c)
            s.update({'set': st, 'cam': cam, 'cast': cast}, **({'opts': so} if so else {}))
            if cam != 'wide':
                s['on'] = 1 if cast[1]['who'] == speaker else 0
        else:
            act = next((a for a, rx in ACTS if re.search(rx, u['text'], re.I)), 'idle')
            cam = CAMS[(k_in_ch[c] - 1) % len(CAMS)]
            if cam == prev_cam:
                cam = CAMS[k_in_ch[c] % len(CAMS)]
            cast = [{'who': 'pip', 'pos': 'center' if not others or cam == 'close' else 'left', 'act': act}]
            if act != 'idle':
                cast[0]['at'] = toks[min(1, len(toks) - 1)] if toks else 0
            if others and cam == 'wide':
                cast.append({'who': others[0], 'pos': 'right', 'act': 'idle'})
            st, so = set_of(room, c)
            s.update({'set': st, 'cam': cam, 'cast': cast}, **({'opts': so} if so else {}))
            if cam == 'close':
                s['on'] = 0
        props = []
        for kind, rx in PROPS:
            m = re.search(rx, u['text'], re.I)
            if m and len(props) < 2:
                w = TOKEN.findall(m.group(0))
                p = {'kind': kind, 'at': w[0] if w else 0}
                if kind in ('bulb', 'heart', 'question'):
                    p.update({'pos': 'above', 'on': 0})
                elif kind == 'phone' and s['cast'][0].get('act') == 'phone':
                    p.update({'pos': 'hand', 'on': 0})
                props.append(p)
        if props:
            s['props'] = props
            kind = s.get('opts', {}).get('kind')
            on_surface = [p for p in props if p.get('pos') not in ('above', 'hand')]
            if s['set'] == 'place' and on_surface and PLACES.get(kind, PLACES['generic'])['near'] == 'none':
                s['opts']['near'] = NEAR_FOR_PROPS.get(kind, 'table')  # something to put the props on, not the floor
        if len(nums) == 1 and (is_money(nums[0], u['text']) or nums[0][1] >= 10):
            t, v, _ = nums[0]
            pos = 'top' if s.get('cam', 'wide') == 'wide' else 'top-right'  # never over a face in a close shot
            s['ui'] = [{'kind': 'label', 'text': fmt(v, is_money(nums[0], u['text'])), 'pos': pos, 'at': TOKEN.findall(t)[0]}]
    show_thing(s, u)
    s['move'] = pick_move(s, u, toks, shots)
    pick_trans(s, u, shots)
    pick_fx(s, u)
    prev_cam = s.get('cam', 'wide')
    shots.append(s)

# the first shot needs no cut cue; a chapter card first in the video starts at 0
if shots:
    shots[0].pop('at', None)
ep['shots'] = shots
save_json(ep_dir(slug) / 'episode.json', ep)
if missing:  # places with no recipe yet: drawn as the generic room with a sign; logged so a recipe can be added later
    lines = [f'{name}\t(chapters {", ".join(map(str, cs))}; drawn as: {set_of("place:" + name, 0)[1]["kind"]} + sign)' for name, cs in missing.items()]
    (out_dir(slug) / 'missing-places.txt').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    log = STUDIO / 'library' / 'missing-places.txt'
    old = set(log.read_text(encoding='utf-8').splitlines()) if log.exists() else set()
    new = [n for n in missing if n not in old]
    if new:
        with open(log, 'a', encoding='utf-8') as f:
            f.write(''.join(n + '\n' for n in new))
    print('places with no recipe yet (drawn as the nearest recipe with the name on a sign; logged in library/missing-places.txt): ' + ', '.join(missing))
if missing_things:  # things bought that the engine can't draw yet: the shot keeps its room; logged so one can be added
    log = STUDIO / 'library' / 'missing-things.txt'
    old = set(log.read_text(encoding='utf-8').splitlines()) if log.exists() else set()
    new = [n for n in missing_things if n not in old]
    if new:
        with open(log, 'a', encoding='utf-8') as f:
            f.write(''.join(n + '\n' for n in new))
    print('things with no drawing yet (shown with a label or a prop for now; logged in library/missing-things.txt): ' + ', '.join(missing_things))
n_ch = len(ep.get('chapters', []))
print(f'draft: {len(shots)} shots ({n_ch} chapter cards) from {sum(1 for u in units if "text" in u)} sentences; rooms: ' +
      ', '.join(f'{c}:{r}' + (' (night)' if night.get(c) and r.startswith(('place:', 'scene:')) else '') for c, r in sorted(rooms.items())) + (f'; speakers: {speaker_map}' if speaker_map else ''))
print('next: review every shot ("draft": true) and stage it properly: the jokes, reactions and visual ideas are yours to add.')
