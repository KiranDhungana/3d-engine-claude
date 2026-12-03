"""The two images to look at after a build (token rule: read the text reports first, then only these).

python <skill>/scripts/look.py <slug>          (qa.py runs it last)
  out/<slug>/qa/flagged.jpg     one frame per problem the checks found (text check, measured review, QA notes),
                                captioned with the problem: the only frames that need eyes this round
  out/<slug>/qa/overview-01.jpg the whole video at a glance: one small frame per shot (100 shots per image), for
                                staging and variety (same set or framing many times in a row, a wrong picture)
Both are built from the frames the QA render already made (out/<slug>/review/frames): nothing is rendered again.
The per-minute sheets and phone sheets are still written for the person; Claude opens them only when asked.
"""
import math, os, re, sys

from PIL import Image, ImageDraw, ImageFont

from wi import ep_dir, load_json, out_dir

slug = sys.argv[1]
tl = load_json(ep_dir(slug) / 'timeline.json')
FPS, segs = tl['fps'], tl['segments']
fdir = out_dir(slug) / 'review' / 'frames'
qa = out_dir(slug) / 'qa'
qa.mkdir(exist_ok=True)
have = sorted(int(n[1:7]) for n in os.listdir(fdir) if n.endswith('.jpg')) if fdir.exists() else []
if not have:
    raise SystemExit('no review frames: run qa.py first')
near = lambda f: min(have, key=lambda h: abs(h - f))
img = lambda f: Image.open(fdir / f'f{near(f):06d}.jpg').convert('RGB')
shot_at = lambda f: next((s['shot'] for s in segs if s['a'] <= f < s['b']), segs[-1]['shot'])
try:
    font = ImageFont.truetype('arial.ttf', 15)
except OSError:
    try:
        font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
    except OSError:
        font = ImageFont.load_default()

# ---------------------------------------------------------------- the problems, each with a moment to show
items = []
tc = qa / 'textcheck.txt'
if tc.exists():
    for l in tc.read_text(encoding='utf-8').splitlines()[1:]:
        m = re.search(r'at (\d+(?:\.\d+)?)s', l)
        if m and not l.startswith('ok (allowed)'):
            items.append((float(m.group(1)), 'text: ' + l.split(': ', 1)[-1]))
rv = out_dir(slug) / 'review' / 'review.txt'
if rv.exists():
    for l in rv.read_text(encoding='utf-8').splitlines():
        if not l.startswith('! '):
            continue
        ts = [float(x) for x in re.findall(r'(\d+(?:\.\d+)?)s\b', l)]
        if ts:  # a dead beat: show its middle; a cut: the frame just after it
            t = (ts[0] + ts[1]) / 2 if l.startswith('! dead beat') and len(ts) > 1 else ts[0] + 0.15
            items.append((t, l[2:].split(':')[0]))
notes = qa / 'notes.txt'
if notes.exists():  # QA's plan notes that name a moment ("A3 at 12.0s is an empty set")
    for l in notes.read_text(encoding='utf-8').splitlines():
        m = re.match(r'(\w+) at (\d+(?:\.\d+)?)s (.*)', l)
        if m:
            items.append((float(m.group(2)) + 0.5, f'{m.group(1)} {m.group(3)}'))
items.sort()
seen, uniq = set(), []
for t, why in items:  # one frame per shot and problem kind
    k = (shot_at(round(t * FPS)), why.split(' ')[0])
    if k not in seen:
        seen.add(k)
        uniq.append((t, why))

W, H, CAP = 480, 270, 40
TALL = (load_json(ep_dir(slug) / 'episode.json') or {}).get('format') == 'portrait'  # portrait frames keep their shape
if TALL:
    W, H = H, W
for old in qa.glob('flagged*.jpg'):
    old.unlink()
if uniq:
    uniq = uniq[:24]  # more than this means fix and rebuild first
    cols = min(3, len(uniq))
    rows = math.ceil(len(uniq) / cols)
    sheet = Image.new('RGB', (cols * W, rows * (H + CAP)), (14, 11, 22))
    dr = ImageDraw.Draw(sheet)
    for i, (t, why) in enumerate(uniq):
        f = round(t * FPS)
        x, y = (i % cols) * W, (i // cols) * (H + CAP)
        sheet.paste(img(f).resize((W, H)), (x, y))
        cap = f'{t:.1f}s {shot_at(f)}: {why}'
        dr.text((x + 4, y + H + 2), cap[:62], fill=(255, 190, 120), font=font)
        if len(cap) > 62:
            dr.text((x + 4, y + H + 19), cap[62:124], fill=(255, 190, 120), font=font)
    sheet.save(qa / 'flagged.jpg', quality=80)

# ---------------------------------------------------------------- overview: one small frame per shot
shots = []
for s in segs:
    if not shots or shots[-1]['shot'] != s['shot']:
        shots.append(dict(s))
    else:
        shots[-1]['b'] = s['b']
for old in qa.glob('overview-*.jpg'):
    old.unlink()
TW, TH, cols = (108, 192, 14) if TALL else (192, 108, 10)
for part in range(math.ceil(len(shots) / 100)):
    chunk = shots[part * 100:(part + 1) * 100]
    rows = math.ceil(len(chunk) / cols)
    sheet = Image.new('RGB', (cols * TW, rows * (TH + 18)), (14, 11, 22))
    dr = ImageDraw.Draw(sheet)
    for i, s in enumerate(chunk):
        x, y = (i % cols) * TW, (i // cols) * (TH + 18)
        sheet.paste(img((s['a'] + s['b']) // 2).resize((TW, TH)), (x, y))
        dr.text((x + 3, y + TH + 1), s['shot'], fill=(200, 190, 220), font=font)
    sheet.save(qa / f'overview-{part + 1:02d}.jpg', quality=78)
print(f'look: {"out/" + slug + "/qa/flagged.jpg (" + str(len(uniq)) + " flagged)" if uniq else "nothing flagged"}; '
      f'overview: out/{slug}/qa/overview-*.jpg ({len(shots)} shots); sheets and phone sheets are for the person')
