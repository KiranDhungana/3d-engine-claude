"""Writes audio/cues.json for the long video from the edit table in src/shots.js (no music: effects only).
    python gen_cues.py
"""
import json, re
L = json.loads(re.search(r'LS = (\[.*?\]);', open('src/lines.js').read()).group(1))
P = json.load(open('audio/parts.json'))
src = open('src/shots.js', encoding='utf-8').read()
rows = [(int(m.group(1)), m.group(2), m.group(3)) for m in re.finditer(r'\n  \[(\d+), (\w+)Shot, ([^\n]*)', src)]
DUR = 489.5
shots = [(max(0, L[i] - (0.12 if i else 0)), kind, rest, i) for i, kind, rest in rows] + [(p['start'] - 3.0, 'card', '', -1) for p in P[1:]]
shots.sort()
sfx = []
for k, (t0, kind, rest, i) in enumerate(shots):
    t1 = shots[k + 1][0] if k + 1 < len(shots) else DUR
    d = round(t1 - t0 + 0.3, 2)
    grim = "mood: 'grim'" in rest or 'storm' in rest
    if kind in ('sea', 'deck', 'shore', 'dock'):
        sfx.append([round(t0, 2), 'waves', [d], 0.10 if kind == 'dock' else 0.16])
    if 'rain: true' in rest or 'storm: true' in rest:
        sfx.append([round(t0, 2), 'wind', [d], 0.12])
    if kind == 'card':
        sfx.append([round(t0 + 0.05, 2), 'page_turn', [1.0], 0.3]); sfx.append([round(t0 + 0.1, 2), 'thud', [55, 0.9, 0.5], 0.35])
    if "in: 'glitch'" in rest: sfx.append([round(t0 - 0.12, 2), 'glitch', [0.5], 0.3])
    if "in: 'whip'" in rest: sfx.append([round(t0 - 0.22, 2), 'whoosh', [0.4], 0.3])
    if "in: 'zoom'" in rest: sfx.append([round(t0 - 0.25, 2), 'whoosh', [0.5], 0.2])
    if kind == 'studio' and 'textGrow' in rest: sfx.append([round(t0 + 0.05, 2), 'swish', [0.35], 0.25])
    m = re.search(r'stamp: ([\d.]+)', rest)
    if m: sfx.append([round(t0 + float(m.group(1)) + 0.42, 2), 'thud', [90, 0.25, 0.8], 0.45])
    if kind == 'news': sfx.append([round(t0 + 0.05, 2), 'page_turn', [1.0], 0.35])
    if "focus: 'book'" in rest: sfx.append([round(t0 + 0.3, 2), 'page_turn', [1.0], 0.25])
    if "focus: 'notes'" in rest or "focus: 'coins'" in rest: sfx.append([round(t0 + 0.4, 2), 'coin', [1.0], 0.25])
    if "prop: 'coins'" in rest: sfx.append([round(t0 + 0.1, 2), 'tick', [], 0.18, 20, 0.12]); sfx.append([round(t0 + 2.6, 2), 'cash', [1.0], 0.3])
    if "prop: 'notes'" in rest and not grim: sfx.append([round(t0 + 0.2, 2), 'page_turn', [1.0], 0.2])
    if "cageUp" in rest: sfx.append([round(t0 + 0.2, 2), 'metal', [180, 1.2], 0.25])
    elif "prop: 'cage'" in rest: sfx.append([round(t0 + 0.1, 2), 'metal', [140, 1.0], 0.25])
    if "'clap'" in rest or "'pump'" in rest: sfx.append([round(t0 + 0.2, 2), 'applause', [min(3.0, d)], 0.16])
    if i == 10: sfx.append([round(t0 + 1.0, 2), 'gasp', ['female'], 0.3])
    if i in (77, 115): sfx.append([round(t0 + 0.3, 2), 'bell', [1.0], 0.15])
    if i in (117,): sfx.append([round(t0 + 0.1, 2), 'thud', [45, 1.4, 0.4], 0.35])
    if i == 0: sfx.append([0.0, 'thud', [70, 0.5, 0.7], 0.3])
sfx.sort(key=lambda c: c[0])
json.dump({'dur': DUR + 0.6, 'levels': {'music': 0.0, 'sfx': 0.38}, 'sfx': sfx, 'music': []}, open('audio/cues.json', 'w'), separators=(',', ':'))
print(f'audio/cues.json: {len(sfx)} effects, no music')
