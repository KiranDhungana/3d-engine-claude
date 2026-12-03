"""Script mode, step 1: YOUR script in, a draft episode out. The words are kept exactly as written.

python <skill>/scripts/fromscript.py <slug> <script.txt> [--title "WHAT IF YOU COULD|FLY?"] [--long] [--force]
"## Chapter title" lines in the script start a chapter (they are not spoken) and switch on long-form mode.
"[mo] Can I copy your homework?" = a line spoken by that character in their own voice (Kokoro; see voice.json).
Reads  script.txt (lines starting with # are comments and ignored; a blank line starts a new beat)
Writes src/episodes/<slug>/episode.json (id, slug, topic, title, script beats VERBATIM, "verbatim": true)
       out/<slug>/scene-plan.md (each line with its length and a suggested set from the kit, for GATE 1)
Prints a script check (advice only, like stickman-studio's scriptcheck: it never changes your words).
"""
import json, re, sys

from wi import ep_dir, out_dir, save_json

args = sys.argv[1:]
if len(args) < 2:
    raise SystemExit(__doc__)
slug, src = args[0], args[1]
force = '--force' in args
title_arg = args[args.index('--title') + 1] if '--title' in args else None
if not re.fullmatch(r'[a-z0-9][a-z0-9-]*', slug):
    raise SystemExit('The slug must be lowercase letters, numbers and dashes, e.g. "never-sleep".')
p = ep_dir(slug) / 'episode.json'
if p.exists() and not force:
    raise SystemExit(f'{p} already exists. Pick another name, or add --force to start that episode over.')

raw = open(src, encoding='utf-8-sig').read()
# "## Title" lines name a chapter (not spoken); other lines starting with # are comments
lines = [l.rstrip() for l in raw.splitlines() if l.lstrip().startswith('## ') or not l.lstrip().startswith('#')]
beats, cur, chapters, whos, who = [], [], [], [], ''
TAG = re.compile(r'^\[([A-Za-z][\w-]*)\]\s*')  # "[mo] Hey!" = a line spoken by mo (needs Kokoro; see voice.json "cast")


def close():
    global cur
    if cur:
        beats.append(' '.join(cur))
        whos.append(who)
        cur = []


for l in lines + ['']:
    m = TAG.match(l.strip())
    if l.lstrip().startswith('## '):
        close()
        who = ''
        chapters.append({'title': l.lstrip()[3:].strip(), 'beat': len(beats)})
    elif m:
        close()  # a tagged line is its own beat, in that speaker's voice
        who = m.group(1).lower()
        cur.append(TAG.sub('', l.strip()))
        close()
        who = ''
    elif l.strip():
        cur.append(l.strip())
    else:
        close()
chapters = [c for c in chapters if c['beat'] < len(beats)]
long_mode = '--long' in args or bool(chapters)
if not beats:
    raise SystemExit(f'No script found in {src} (only comments or blank lines).')
text = ' '.join(beats)
words = re.findall(r"[\w'’]+", text)
WPS = 2.7  # the What If pace after voice.py tightens the pauses
secs = len(words) / WPS
sentences = [s.strip() for s in re.findall(r'[^.!?…]+[.!?…]+["\')]*|[^.!?…]+$', text) if s.strip()]

# ---------------------------------------------------------------- title: the "What if ...?" line, if there is one
wi_line = next((s for s in sentences if re.match(r'\s*what if\b', s, re.I)), None)
if title_arg:
    title = [t.strip().upper() for t in title_arg.split('|')][:2]
elif wi_line:
    rest = re.sub(r'^\s*what if\s+', '', wi_line, flags=re.I).rstrip('.!? ')
    m = re.match(r'(you could|you were|you had|you were able to|you can|there was|everyone)\s+(.*)', rest, re.I)
    title = ([f'WHAT IF {m.group(1).upper()}', m.group(2).upper() + '?'] if m else ['WHAT IF', rest.upper() + '?'])
else:
    title = ['WHAT IF', slug.replace('-', ' ').upper() + '?']
if len(title) == 1:
    title.append('')

# ---------------------------------------------------------------- script check (advice only)
notes = []
if secs > 30 and not long_mode:
    notes.append(f'about {secs:.0f} s at the What If pace: longer than the 15-25 s format. It works, but it takes longer to build; '
                 'for over a minute, build it in parts of 20-30 s with the same characters and sets.')
if secs < 10:
    notes.append(f'only about {secs:.0f} s: short for an episode (15-25 s is the sweet spot).')
long = [s for s in sentences if len(s.split()) > 12]
for s in long[:4]:
    notes.append(f'{len(s.split())} words in one sentence (What If lines are 3-8): "{s[:70]}{"…" if len(s) > 70 else ""}"')
you = [s for s in sentences if re.search(r"\b(you|your|you're|you'd|you'll|yourself)\b", s, re.I)]
if sentences and len(you) / len(sentences) < 0.35:
    notes.append(f'only {round(100 * len(you) / len(sentences))}% of sentences speak to "you": the hero acts out the "you" lines, so third-person lines are harder to picture.')
if not wi_line and not long_mode:
    notes.append('no "What if ...?" line: the title card will use the episode name unless you pass --title "LINE 1|LINE 2".')
NUMWORD = r'\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|half|twice|double)\b'
if not re.search(r'\d|' + NUMWORD, text, re.I):
    notes.append('no number anywhere: the format usually lands one real fact with a number in the turn.')
if not long_mode and not sentences[-1].rstrip('"\')').endswith('?'):
    notes.append('it ends on a statement: What If episodes usually end on a question or a threat (a cliffhanger).')
nums = re.findall(r'\$?\d[\d,.]*%?|\b(?:hundreds?|thousands?|millions?|billions?)\b', text, re.I)
if nums:
    notes.append('facts to check and source in episode.json "science" before voicing: ' + ', '.join(dict.fromkeys(n.strip() for n in nums)))

# ---------------------------------------------------------------- suggested sets per beat (from the kit)
SETS = [
    ('schematic', r'\d|percent|\b(hundred|thousand|million|billion|energy|science|speed|light|calories|degrees|that\'s real)\b'),
    ('kitchen', r'\b(kitchen|cook\w*|food|pizza|cookie\w*|fridge|eat\w*|breakfast|dinner|lunch|snack\w*|coffee|mug|milk)\b'),
    ('classroom', r'\b(school|class\w*|teacher|test|exam|quiz|student\w*|board|grade\w*|lecture\w*|lesson\w*|graduat\w*)\b'),
    ('bedroom', r'\b(sleep\w*|bed|night|dream\w*|alarm|wake|tired|midnight|3 ?am|snooze\w*|morning)\b'),
    ('study', r'\b(desk|homework|laptop|computer|study|work\w*|book\w*|phone|essay)\b'),
    ('stairwell', r'\b(stairs?|hall\w*|door\w*|upstairs|downstairs|home)\b'),
    ('rooftop', r'\b(city|sky|sun\w*|world|everyone|everywhere|outside|roof|earth|planet)\b'),
]
try:  # the generated places come first (office, cafe, hospital ...), as in draft.py
    from wi import STUDIO
    _pl = json.loads((STUDIO / 'src' / 'engine' / 'sets' / 'places.json').read_text(encoding='utf-8'))
    _sc = json.loads((STUDIO / 'src' / 'engine' / 'sets' / 'scenes.json').read_text(encoding='utf-8'))  # and the outdoor scenes (park, street, beach ...)
    SETS = [(f'{fam}:{k}', r'\b(' + '|'.join(re.escape(w) for w in v['words']) + r')\b') for fam, rc in (('place', _pl), ('scene', _sc)) for k, v in rc.items() if not k.startswith('_') and v.get('words')] + SETS
except (OSError, ValueError):
    pass


def suggest(b):
    for name, rx in SETS:
        if re.search(rx, b, re.I):
            return name
    return 'rooftop' if re.match(r'\s*what if', b, re.I) else 'any (pick by the picture)'

plan = [f'# Scene plan draft: {" ".join(title).strip()}', '',
        f'{len(words)} words, about {secs:.0f} s at the What If pace. The words below are yours, unchanged.', '',
        '| # | Line (verbatim) | ~s | Suggested set |', '|---|---|---|---|']
for i, b in enumerate(beats, 1):
    n = len(re.findall(r"[\w'’]+", b))
    plan.append(f'| {i} | {b} | {n / WPS:.1f} | {suggest(b)} |')
plan += ['', 'Claude turns each line into one or more shots (one picture per sentence), shows this plan for approval (GATE 1),',
         'then a storyboard and a short preview (GATE 2), and renders the full video only after you approve.']

# ---------------------------------------------------------------- the draft episode
pid = ''.join(w.capitalize() for w in slug.split('-'))
if pid[0].isdigit():
    pid = 'Ep' + pid
ep = {
    'id': pid, 'slug': slug, 'topic': wi_line or ' '.join(title).strip(), 'title': title,
    'verbatim': True, 'source': 'user-script',
    'script': [dict({'beat': f'line {i}', 'text': b}, **({'who': w} if w else {})) for i, (b, w) in enumerate(zip(beats, whos), 1)],
    'science': [],
}
if chapters:
    ep['chapters'] = chapters
if long_mode:
    ep['mode'] = 'long'
    ep.setdefault('looks', {})
    ep['shots'] = []
ep_dir(slug).mkdir(parents=True, exist_ok=True)
save_json(p, ep)
(out_dir(slug) / 'scene-plan.md').write_text('\n'.join(plan) + '\n', encoding='utf-8')

print(f'Episode "{slug}" ({pid}): {len(beats)} beats, {len(words)} words, about {secs:.0f} s.')
print('Title card: ' + ' / '.join(t for t in title if t))
print('Script check (advice only, your words are kept exactly):')
for n in notes or ['looks good for the format.']:
    print('  - ' + n)
if chapters:
    print(f'Chapters ({len(chapters)}): ' + ' | '.join(c['title'] for c in chapters))
if any(whos):
    print('Speakers: ' + ', '.join(sorted(set(w for w in whos if w))) + ' (their voices come from what-if-studio/voice.json "cast"; untagged lines use the narrator)')
print(f'Wrote {p} and out/{slug}/scene-plan.md')
