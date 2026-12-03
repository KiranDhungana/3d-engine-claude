"""Long-form mode: QA. Text checks on the ledger and timeline, and one contact sheet per minute of the video
(a frame every 2 s, captioned with its time and shot), like stickman-studio's qa.mjs.

python <skill>/scripts/qa.py <slug> [--every 2] [--no-sheets] [--no-text]
Writes out/<slug>/qa/sheet-01.jpg, sheet-02.jpg ... (for the person) and prints the checks. Claude looks only at
qa/flagged.jpg (one frame per problem found) and qa/overview-*.jpg (one small frame per shot): see look.py.
Also runs the text check (textcheck.mjs: text cut off by the frame, overlapping, over a face, or a sign hidden behind
someone) and the measured review (review.py: dead beats, invisible cuts, pacing, the loudest moment, phone sheets) on
one small render of the whole video; their findings head the notes. --no-text skips both.
"""
import json, math, subprocess, sys

from PIL import Image, ImageDraw, ImageFont

from wi import SKILL_DIR, STUDIO, ep_dir, load_json, out_dir

slug = sys.argv[1]
every = float(sys.argv[sys.argv.index('--every') + 1]) if '--every' in sys.argv else 2.0
tl = load_json(ep_dir(slug) / 'timeline.json')
led = load_json(ep_dir(slug) / 'ledger.json')
if not tl or not led:
    raise SystemExit('Run plan.py and ledger.py first.')
FPS, total = tl['fps'], tl['total']

# ---------------------------------------------------------------- text checks
notes = []
for s in tl['segments']:
    spec = led['shots'].get(s['shot'], {})
    secs = (s['b'] - s['a']) / FPS
    if spec.get('set') != 'chapter' and not spec.get('cast') and not spec.get('ui') and not spec.get('props'):
        notes.append(f'{s["shot"]} at {s["a"] / FPS:.1f}s is an empty set (no cast, props or UI)')
    if spec.get('set') == 'chapter' and secs < 1.0:
        notes.append(f'{s["shot"]} is a chapter card on screen for only {secs:.1f}s: cue the next shot a few words later (aim 1.2-2s)')
    if secs > 4 and spec.get('move') == 'still':
        notes.append(f'{s["shot"]} holds {secs:.1f}s with a still camera: give it a move or split it')
    if secs > 6:
        acts = [c for c in spec.get('cast', []) if c.get('act', 'idle') not in ('idle',)]
        timed = [x for x in spec.get('cast', []) + spec.get('props', []) + spec.get('ui', []) if (x.get('at') or 0) > FPS * 2]
        if not timed:
            notes.append(f'{s["shot"]} holds {secs:.1f}s and nothing happens after its first 2 s: add a cued action, prop or label, or split it')
for ch in led.get('chapters', []):
    d = (ch['b'] - ch['a']) / FPS
    if not 12 <= d <= 75:
        notes.append(f'chapter {ch["n"]} "{ch["title"]}" runs {d:.0f}s (aim for 20-60s)')
mins = math.ceil(total / FPS / 60)
for m in range(mins):
    cuts = [s for s in tl['segments'][1:] if m * 60 * FPS <= s['a'] < (m + 1) * 60 * FPS]
    span = min(60, total / FPS - m * 60)
    rate = len(cuts) / span * 60 if span > 5 else 0
    if span > 20 and rate < 12:
        notes.append(f'minute {m + 1}: only {rate:.0f} cuts/min (long-form aims for 15-30): split long shots')
raw = load_json(ep_dir(slug) / 'episode.json', {}) or {}
undrafted = [s['id'] for s in raw.get('shots', []) if s.get('draft')]
if undrafted:
    notes.insert(0, f'{len(undrafted)} shots are still unreviewed drafts ("draft": true): {", ".join(undrafted[:12])}{" ..." if len(undrafted) > 12 else ""}')
if '--no-text' not in sys.argv:
    rv = out_dir(slug) / 'review' / 'frames'  # 5 frames a second, kept for the measured review and the sheets
    subprocess.run(['node', str(SKILL_DIR / 'scripts' / 'textcheck.mjs'), slug, '--every', str(round(FPS / 5)), '--keep', str(rv), '--scale', '0.1875'],
                   cwd=STUDIO, check=True, capture_output=True)
    rep = (out_dir(slug) / 'qa' / 'textcheck.txt').read_text(encoding='utf-8').splitlines()
    found = [l for l in rep[1:] if not l.startswith('ok (allowed)')]
    notes[:0] = ['text: ' + l for l in found]  # measured problems first: fix these before anything else
    if not found:
        print(rep[0])
    # the measured review (review.py): dead beats, cuts nobody sees, pacing, the loudest moment; its "!" lines are notes
    subprocess.run([sys.executable, str(SKILL_DIR / 'scripts' / 'review.py'), slug], cwd=STUDIO, check=True, capture_output=True)
    rv_lines = (out_dir(slug) / 'review' / 'review.txt').read_text(encoding='utf-8').splitlines()
    measured = [l[2:] for l in rv_lines if l.startswith('! ')]
    notes = [n for n in notes if not n.startswith('minute ')]  # the plan's cut-rate estimate gives way to the measured one
    notes[len([n for n in notes if n.startswith('text: ')]):0] = ['review: ' + l for l in measured]
    print(rv_lines[0] + f' (details: out/{slug}/review/review.txt, phone sheets, timeline.png)')
print(f'qa: {total / FPS:.0f}s, {len(tl["segments"])} shots, {len(led.get("chapters", []))} chapters, {len(notes)} notes')
for n in notes:
    print('  - ' + n)
(out_dir(slug) / 'qa').mkdir(exist_ok=True)
(out_dir(slug) / 'qa' / 'notes.txt').write_text('\n'.join(notes) + '\n', encoding='utf-8')
if (out_dir(slug) / 'review' / 'frames').exists():  # the only images to open: flagged.jpg, then the overview
    subprocess.run([sys.executable, str(SKILL_DIR / 'scripts' / 'look.py'), slug], cwd=STUDIO, check=True)
if '--no-sheets' in sys.argv:
    sys.exit(0)

# ---------------------------------------------------------------- one contact sheet per minute
frames = list(range(0, total, int(every * FPS)))
fr_dir = out_dir(slug) / 'frames'
rvd = out_dir(slug) / 'review' / 'frames'
reuse = {f: rvd / f'f{f:06d}.jpg' for f in frames if (rvd / f'f{f:06d}.jpg').exists()}  # the review's frames, already rendered
todo = [f for f in frames if f not in reuse and not (fr_dir / f'f{f:04d}.png').exists()]
if todo:
    print(f'rendering {len(todo)} frames for the sheets...')
    for k in range(0, len(todo), 60):
        subprocess.run(['node', str(SKILL_DIR / 'scripts' / 'stills.mjs'), slug, '--frames', *map(str, todo[k:k + 60])], cwd=STUDIO, check=True)
qa = out_dir(slug) / 'qa'
qa.mkdir(exist_ok=True)
try:
    font = ImageFont.truetype('arial.ttf', 22)
except OSError:
    font = ImageFont.load_default()
shot_at = lambda f: next((s['shot'] for s in tl['segments'] if s['a'] <= f < s['b']), '')
per = int(60 / every)
cols, tw, th = 6, 320, 180  # small enough to read cheaply, big enough to judge each frame
if (load_json(ep_dir(slug) / 'episode.json') or {}).get('format') == 'portrait':
    cols, tw, th = 10, 180, 320  # portrait frames keep their shape
for m in range(mins):
    chunk = [f for f in frames if m * 60 * FPS <= f < (m + 1) * 60 * FPS]
    if not chunk:
        continue
    rows = math.ceil(len(chunk) / cols)
    sheet = Image.new('RGB', (cols * tw, rows * (th + 30) + 50), (20, 16, 30))
    d = ImageDraw.Draw(sheet)
    d.text((12, 12), f'{tl["title"]}  minute {m + 1}', fill=(246, 239, 227), font=font)
    for i, f in enumerate(chunk):
        p = reuse.get(f) or fr_dir / f'f{f:04d}.png'
        if not p.exists():
            continue
        im = Image.open(p).convert('RGB').resize((tw - 6, th - 6))
        x, y = (i % cols) * tw + 3, 50 + (i // cols) * (th + 30)
        sheet.paste(im, (x, y))
        d.text((x + 4, y + th - 2), f'{f / FPS:5.1f}s  {shot_at(f)}', fill=(255, 180, 106), font=font)
    out = qa / f'sheet-{m + 1:02d}.jpg'
    sheet.save(out, quality=85)
    print(out)
