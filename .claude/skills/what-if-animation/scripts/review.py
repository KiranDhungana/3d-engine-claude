"""Measured review (after cth9191/animate's review): measures the video itself instead of estimating from the plan.

python <skill>/scripts/review.py <slug>                    frames from the QA render (qa.py makes them), audio from the stems
python <skill>/scripts/review.py <slug> --video out/<slug>/<slug>-final.mp4     the finished video (make.py final runs this)
    [--dead 3]   seconds of near-still picture that count as a dead beat

Measures, on frames 5 per second and the real audio:
  dead beats      stretches over --dead seconds where the picture barely changes (people stop watching there)
  cuts            every planned cut confirmed by a picture change; cuts nobody sees (same framing on both sides) and
                  big picture jumps that are not cuts (a pop or a glitch)
  pacing          per chapter: visible cuts per minute, average shot, motion, loudness, narration words per second
  loudest moment  where the loudest 100 ms lands (shot and line), and whether there is a breath (a dip) before it;
                  how many chapter turns get a dip before them; integrated loudness (LUFS) and true peak
  phone sheets    review/phone-01.jpg ...: one frame a second at 360 px wide, the size people watch at: read them there
  timeline        review/timeline.png: motion, loudness, cuts, chapters, dead beats and the loudest moment on one strip
Writes out/<slug>/review/review.txt (summary first, then "! " lines to fix and "- " lines for information).
"""
import json, math, os, shutil, subprocess, sys, tempfile

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from wi import SKILL_DIR, SR, STUDIO, decode, ep_dir, load_json, loudness, out_dir, write_wav

args = sys.argv[1:]
if not args:
    raise SystemExit(__doc__)
slug = args[0]
opt = lambda k, d=None: args[args.index(k) + 1] if k in args else d
DEAD = float(opt('--dead', 3))
tl = load_json(ep_dir(slug) / 'timeline.json')
led = load_json(ep_dir(slug) / 'ledger.json', {}) or {}
words = load_json(ep_dir(slug) / 'words.json', []) or []
if not tl:
    raise SystemExit('Run plan.py first (no timeline.json).')
FPS, total = tl['fps'], tl['total']
rev = out_dir(slug) / 'review'
rev.mkdir(exist_ok=True)
video = opt('--video')

# ---------------------------------------------------------------- frames (5 per second, 360 px wide)
tmp = None
if video:
    tmp = tempfile.mkdtemp(prefix='wi-review-')
    subprocess.run(['ffmpeg', '-v', 'error', '-i', video, '-vf', 'fps=5,scale=360:-2', '-q:v', '4', f'{tmp}/s%06d.jpg'], check=True)
    files = sorted(os.listdir(tmp))
    frames = [(round(i * FPS / 5), os.path.join(tmp, n)) for i, n in enumerate(files)]
else:
    fdir = rev / 'frames'
    if not fdir.exists() or not any(fdir.iterdir()):
        print('rendering review frames (5 per second, small)...')
        subprocess.run(['node', str(SKILL_DIR / 'scripts' / 'textcheck.mjs'), slug, '--every', str(round(FPS / 5)), '--keep', str(fdir), '--scale', '0.1875'],
                       cwd=STUDIO, check=True, capture_output=True)
    frames = sorted((int(n[1:7]), str(fdir / n)) for n in os.listdir(fdir) if n.endswith('.jpg'))
if len(frames) < 3:
    raise SystemExit('not enough frames to review')
fr = np.array([f for f, _ in frames])
G = [np.asarray(Image.open(p).convert('L').resize((96, 54)), dtype=np.float32) for _, p in frames]
d = np.zeros(len(G))  # mean change from the previous sample (0..255)
act = np.zeros(len(G))  # share of pixels that changed visibly
for i in range(1, len(G)):
    D = np.abs(G[i] - G[i - 1])
    d[i], act[i] = D.mean(), (D > 8).mean()

segs = tl['segments']
shot_at = lambda f: next((s['shot'] for s in segs if s['a'] <= f < s['b']), segs[-1]['shot'])
line_at = lambda f: next((s.get('line', '') for s in segs if s['a'] <= f < s['b']), '')
ts = lambda f: f'{f / FPS:.1f}s'
chapters = led.get('chapters') or [{'title': 'whole video', 'a': 0, 'b': total, 'n': 1}]
fix, info = [], []

# ---------------------------------------------------------------- cuts: planned vs seen
cuts = [s['a'] for s in segs[1:] if s['shot'] != segs[segs.index(s) - 1]['shot']]
fxa = [x.get('at', x.get('f', -99)) for x in tl.get('fx', []) if isinstance(x, dict)]
spans = [(fr[i - 1], fr[i], i) for i in range(1, len(fr))]
seen_cut, invisible = [], []
for c in cuts:
    # the sample steps around the cut (a few frames of slack: a decoded video's samples need not line up exactly)
    near = [i for a, b, i in spans if a < c + 4 and b > c - 4]
    if not near:
        continue
    hit = max(near, key=lambda i: d[i])
    if d[hit] >= 10 or act[hit] >= 0.2:
        seen_cut.append(c)
    else:
        invisible.append(c)
for c in invisible:
    prev = shot_at(c - 1)
    fix.append(f'invisible cut at {ts(c)}: {prev} -> {shot_at(c)} looks the same on both sides (change the framing, the set or the size, or merge the shots)')
jumps = [i for a, b, i in spans if d[i] >= 20 and not any(a - 4 < c <= b + 4 for c in cuts) and not any(a - 2 <= x <= b for x in fxa)]
for i in jumps[:12]:
    info.append(f'picture jump at {ts(fr[i])} inside {shot_at(fr[i])} (not a cut): a pop-in, a flash or a glitch? check it is meant')

# ---------------------------------------------------------------- dead beats
still = act < 0.01
for i in range(1, len(still)):
    if any(fr[i - 1] - 4 < c <= fr[i] + 4 for c in cuts):
        still[i] = False  # a cut is not stillness
dead = []
i = 1
while i < len(still):
    if still[i]:
        j = i
        while j + 1 < len(still) and (still[j + 1] or (j + 2 < len(still) and still[j + 2] and act[j + 1] < 0.02)):
            j += 1
        a, b = fr[i - 1], fr[j]
        if (b - a) / FPS >= DEAD:
            dead.append((a, b))
        i = j + 1
    else:
        i += 1
for a, b in dead:
    shots = sorted({shot_at(f) for f in range(a, b, max(1, FPS // 2))}, key=lambda s: next(k for k, x in enumerate(segs) if x['shot'] == s))
    fix.append(f'dead beat {ts(a)}-{ts(b)} ({(b - a) / FPS:.1f}s, {", ".join(shots)}): the picture barely moves; add a cued action, a camera move, a reaction or a cut')

# ---------------------------------------------------------------- audio: the mix as heard
mix = None
if video:
    try:
        mix = decode(video)
    except subprocess.CalledProcessError:
        mix = None
else:
    A, parts = tl.get('audio', {}), []
    for k in ('voice', 'sfx', 'music'):
        p = STUDIO / 'public' / A[k] if A.get(k) else None
        if p and p.exists():
            parts.append(decode(p) * A.get(k + 'Vol', 1))
    if parts:
        n = max(len(x) for x in parts)
        mix = sum(np.pad(x, (0, n - len(x))) for x in parts)
hop = SR // 10
lv = None
if mix is not None and len(mix) > hop:
    m = len(mix) // hop
    lv = np.maximum(-60, 20 * np.log10(np.sqrt((mix[:m * hop].reshape(m, hop) ** 2).mean(1)) + 1e-6))  # dBFS per 100 ms, floor -60
    k = int(np.argmax(lv))
    pf = round(k * 0.1 * FPS)
    pre = lv[max(0, k - 15):max(0, k - 1)]
    dip = lv[k] - pre.min() if len(pre) else 0
    ln = line_at(pf)
    msg = f'loudest moment at {ts(pf)} in {shot_at(pf)}{f" ({chr(34)}{ln[:40]}{chr(34)})" if ln else ""}: {lv[k]:.1f} dBFS, {dip:.0f} dB dip in the 1.5 s before'
    (info if dip >= 8 else fix).append(msg if dip >= 8 else msg + ': no breath before the biggest hit; drop the music/ambience for ~1 s before it, or move the hit after a pause')
    if pf < total * 0.15:
        info.append('the loudest moment is in the first 15% of the video: the payoff later on should be at least as loud')
    turns = [c for c in chapters[1:]]
    dipped = 0
    for ch in turns:
        a = int(ch['a'] / FPS * 10)
        if a >= 40:
            before, run = lv[a - 10:a].mean(), lv[a - 40:a - 10].mean()
            dipped += (run - before) >= 6
    if turns:
        info.append(f'{dipped} of {len(turns)} chapter turns have a sound dip (>= 6 dB) in the second before them (a short drop before a turn makes it land)')
    if video:
        I, P = loudness(video)  # the file itself, stereo as delivered
    else:
        tw = os.path.join(tempfile.gettempdir(), f'wi-review-{slug}.wav')
        write_wav(tw, mix / max(1.0, np.abs(mix).max()) if np.abs(mix).max() > 1 else mix)
        I, P = loudness(tw)
        os.remove(tw)
    if not video:
        info.append(f'loudness (stems mix, before mastering): {I:.1f} LUFS, peak {P:.1f} dB; master.py sets the final level')
    elif not (-16 <= I <= -12) or P > -1:
        fix.append(f'loudness {I:.1f} LUFS, peak {P:.1f} dBTP (aim -14 LUFS, peak below -1)')
    else:
        info.append(f'loudness {I:.1f} LUFS, peak {P:.1f} dBTP: good for YouTube')

# ---------------------------------------------------------------- pacing per chapter
rows = ['| # | chapter | length | visible cuts/min | avg shot | motion | loudness | words/s |', '|---|---|---|---|---|---|---|---|']
for ch in chapters:
    a, b = ch['a'], ch['b']
    secs = (b - a) / FPS
    if secs <= 0:
        continue
    nc = sum(a < c < b for c in seen_cut)
    rate = nc / secs * 60
    mot = act[(fr >= a) & (fr < b)].mean() * 100 if ((fr >= a) & (fr < b)).any() else 0
    loud = lv[int(a / FPS * 10):int(b / FPS * 10)].mean() if lv is not None and int(b / FPS * 10) > int(a / FPS * 10) else float('nan')
    nw = sum(1 for w in words if a / FPS <= w['s'] < b / FPS)
    wps = nw / secs
    rows.append(f"| {ch.get('n', '')} | {ch['title'][:28]} | {secs:.0f}s | {rate:.0f} | {secs / (nc + 1):.1f}s | {mot:.1f}% | {loud:.0f} dB | {wps:.1f} |")
    tag = f"chapter {ch.get('n', '')} \"{ch['title']}\""
    if secs > 20 and rate < 12:
        fix.append(f'{tag}: {rate:.0f} visible cuts/min (long-form holds attention at 15-30): split long shots')
    if secs > 10 and mot < 2.5:
        fix.append(f'{tag}: very little motion ({mot:.1f}% of the picture changes per step): add actions, moves or reactions')
    if wps > 3.4:
        info.append(f'{tag}: narration at {wps:.1f} words/s is fast (2.3-3 reads well)')
    elif nw and wps < 1.6:
        info.append(f'{tag}: narration at {wps:.1f} words/s leaves long gaps: the picture has to carry them')

# ---------------------------------------------------------------- phone sheets: one frame a second, 360 px
try:
    font = ImageFont.truetype('arial.ttf', 16)
except OSError:
    try:
        font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 14)
    except OSError:
        font = ImageFont.load_default()
per_sec = {}
for f, p in frames:
    per_sec.setdefault(f // FPS, (f, p))
secs = sorted(per_sec)
cols, W, H = 8, 360, 203
if (load_json(ep_dir(slug) / 'episode.json') or {}).get('format') == 'portrait':
    cols, W, H = 12, 203, 360  # portrait frames keep their shape (a phone held upright)
for m in range(math.ceil(len(secs) / 60)):
    chunk = secs[m * 60:(m + 1) * 60]
    rows_n = math.ceil(len(chunk) / cols)
    sheet = Image.new('RGB', (cols * W, rows_n * (H + 22)), (12, 10, 20))
    dr = ImageDraw.Draw(sheet)
    for i, s in enumerate(chunk):
        f, p = per_sec[s]
        x, y = (i % cols) * W, (i // cols) * (H + 22)
        sheet.paste(Image.open(p).convert('RGB').resize((W, H)), (x, y))
        dr.text((x + 4, y + H + 3), f'{s // 60}:{s % 60:02d} {shot_at(f)}', fill=(255, 190, 120), font=font)
    sheet.save(rev / f'phone-{m + 1:02d}.jpg', quality=82)

# ---------------------------------------------------------------- timeline strip
TW, TH = 1800, 300
img = Image.new('RGB', (TW, TH), (16, 13, 26))
dr = ImageDraw.Draw(img)
X = lambda f: int(f / max(1, total) * (TW - 1))
for k, ch in enumerate(chapters):
    dr.rectangle([X(ch['a']), 0, X(ch['b']), TH], fill=(26, 22, 40) if k % 2 else (20, 17, 32))
    dr.text((X(ch['a']) + 4, 4), str(ch['title'])[:24], fill=(200, 190, 220), font=font)
for a, b in dead:
    dr.rectangle([X(a), 24, X(b), TH - 1], fill=(90, 24, 34))
pts_m = [(X(f), TH - 20 - int(min(1, act[i] / 0.4) * 120)) for i, f in enumerate(fr)]
dr.line(pts_m, fill=(110, 220, 150), width=2)
if lv is not None:
    pts_l = [(X(k * 0.1 * FPS), int(150 - (max(-60, v) + 60) / 60 * 120)) for k, v in enumerate(lv) if k * 0.1 * FPS <= total]
    dr.line(pts_l, fill=(255, 170, 90), width=1)
    k = int(np.argmax(lv))
    x = X(k * 0.1 * FPS)
    dr.polygon([(x, 22), (x - 7, 36), (x + 7, 36)], fill=(255, 226, 120))
for c in cuts:
    dr.line([(X(c), TH - 16), (X(c), TH)], fill=(230, 230, 240) if c in seen_cut else (255, 80, 80), width=1)
dr.rectangle([0, TH - 40, 760, TH - 20], fill=(16, 13, 26))
dr.text((6, TH - 38), 'green: motion   orange: loudness   ticks: cuts (red = invisible)   red bands: dead beats   yellow: loudest', fill=(150, 140, 170), font=font)
img.save(rev / 'timeline.png')

if tmp:
    shutil.rmtree(tmp, ignore_errors=True)
head = (f'review: {total / FPS:.0f}s measured on {len(fr)} frames{" of " + os.path.basename(video) if video else ""}: '
        f'{len(dead)} dead beats, {len(seen_cut)}/{len(cuts)} cuts visible, {len(fix)} to fix')
out = [head, *('! ' + x for x in fix), *('- ' + x for x in info), '', *rows, '',
       f'phone sheets: out/{slug}/review/phone-*.jpg   timeline: out/{slug}/review/timeline.png']
(rev / 'review.txt').write_text('\n'.join(out) + '\n', encoding='utf-8')
print('\n'.join(out))
