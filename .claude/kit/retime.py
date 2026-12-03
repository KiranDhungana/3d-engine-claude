"""After a new voice (or a re-take), move the whole reel onto its timing. Run from the project folder after words.py:
    python <kit>/retime.py
1. writes audio/lines.json (each sentence's start and length) from audio/vo.words.json and script.json;
2. if audio/lines.prev.json exists (the old voice's sentences; tts_gemini.py keeps it), warps every time in the reel from the
   old sentences onto the new ones: SHOTS start/end (and their in/impacts/ramp times, scaled with the shot), FADES, and the
   sound cues in audio/cues.json;
3. remakes CAPTIONS and DURATION in src/shots.js (captions.py; audio/capfix.json can hold {"old caption": "fixed"}) and src/words.js.
Nothing inside the shot functions changes: they run on each shot's own clock.
"""
import json, re, subprocess, sys
from pathlib import Path

S = json.load(open('script.json', encoding='utf-8'))
W = json.load(open('audio/vo.words.json', encoding='utf-8'))
# safety net: if the voice spoke anything before the script (a read-out direction), cut it off and shift the words
if W and W[0]['s'] > 0.8:
    cut = max(0.0, W[0]['s'] - 0.15)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', f'{cut:.3f}', '-i', 'audio/vo.wav', 'audio/vo.trim.wav'], check=True)
    Path('audio/vo.trim.wav').replace('audio/vo.wav')
    for w in W: w['s'] = round(w['s'] - cut, 3); w['e'] = round(w['e'] - cut, 3)
    json.dump(W, open('audio/vo.words.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print(f'trimmed {cut:.2f} s spoken before the script')
counts = [len(s.split()) for s in S]
if sum(counts) != len(W):                      # fall back to spreading the words by length
    tot = sum(counts); counts = [round(c * len(W) / tot) for c in counts]; counts[-1] = len(W) - sum(counts[:-1])
lines, k = [], 0
for i, (s, c) in enumerate(zip(S, counts)):
    ws = W[k:k + c] or W[max(0, k - 1):k]; k += c
    lines.append({'i': i, 'text': s, 'start': round(ws[0]['s'], 3), 'dur': round(ws[-1]['e'] - ws[0]['s'], 3)})
prev = json.load(open('audio/lines.prev.json')) if Path('audio/lines.prev.json').exists() else None
json.dump(lines, open('audio/lines.json', 'w'), indent=1)
print('sentences:', ' '.join(f'{l["start"]:.2f}' for l in lines))

# anchors: each sentence's start and end, old -> new (plus the ends of the track)
def warp_fn(old, new):
    A = [(0.0, 0.0)]
    for o, n in zip(old, new): A += [(o['start'], n['start']), (o['start'] + o['dur'], n['start'] + n['dur'])]
    A = sorted(set(A))
    def f(x):
        if x <= A[0][0]: return x
        for (x0, y0), (x1, y1) in zip(A, A[1:]):
            if x <= x1: return y0 + (y1 - y0) * (x - x0) / max(1e-6, x1 - x0)
        return x - A[-1][0] + A[-1][1]
    return f

src = Path('src/shots.js'); js = src.read_text(encoding='utf-8')
if prev and len(prev) == len(lines):
    f = warp_fn(prev, lines)
    i0 = js.index('export const SHOTS'); head, tail = js[:i0], js[i0:]
    out = []
    for line in tail.split(chr(10)):
        m = re.search(r'\{ start: ([\d.]+), end: ([^,]+?),', line)
        if m:
            a0, b0 = float(m.group(1)), m.group(2).strip(); na = f(a0)
            if 'DURATION' in b0: end, k = b0, 1.0
            else: nb = f(float(b0)); end, k = f'{nb:.2f}', (nb - na) / max(1e-6, float(b0) - a0)
            line = line[:m.start()] + f'{{ start: {na:.2f}, end: {end},' + line[m.end():]
            # impacts and ramps run on the shot's own clock: scale their times with the shot
            line = re.sub(r'(impacts|ramp): (\[\[.*?\]\])', lambda q: q.group(1) + ': ' + json.dumps([[round(v[0] * k, 2)] + v[1:] if q.group(1) == 'impacts' else [round(v[0] * k, 2), round(v[1] * k, 2), v[2]] for v in json.loads(q.group(2))]).replace(',', ', '), line)
        out.append(line)
    tail = chr(10).join(out)
    js = head + tail
    js = re.sub(r'export const FADES = (\[.*?\]);', lambda m: 'export const FADES = ' + json.dumps([[round(f(x), 2) for x in q] for q in json.loads(m.group(1))]) + ';', js)
    if Path('audio/cues.json').exists():
        C = json.load(open('audio/cues.json'))
        for bus in ('sfx', 'music'):
            for c in C.get(bus, []): c[0] = round(f(c[0]), 3)
        C['dur'] = round(lines[-1]['start'] + lines[-1]['dur'] + 1.2, 2)
        json.dump(C, open('audio/cues.json', 'w'), separators=(',', ':'))
    print(f'warped the reel from the old voice ({prev[-1]["start"] + prev[-1]["dur"]:.1f} s) to the new one ({lines[-1]["start"] + lines[-1]["dur"]:.1f} s)')
    Path('audio/lines.prev.json').replace('audio/lines.prev.used.json')   # warp once: a second run must not warp again
# captions and duration
caps = subprocess.run([sys.executable, 'captions.py', 'audio/vo.words.json'], capture_output=True, text=True, encoding='utf-8').stdout.strip()
if Path('audio/capfix.json').exists():
    for a, b in json.load(open('audio/capfix.json', encoding='utf-8')).items(): caps = caps.replace(a, b)
i, j = js.index('export const CAPTIONS'), js.index('export const DURATION'); j = js.index('\n', j)
js = js[:i] + caps + js[j:] if 'export const DURATION' in caps else js[:i] + caps + '\n' + js[j:]
src.write_text(js, encoding='utf-8')
subprocess.run([sys.executable, 'wordsjs.py', 'audio/vo.words.json'])
print('captions, duration and words updated')
