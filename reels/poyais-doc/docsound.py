"""The sound of a landscape documentary, placed from the edit (run by `reel.py sound` for 16:9 reels; Shorts are not touched).
Reads src/shots.js (and blender/shots.py) and writes audio/cues.full.json = the automatic cues + the hand-placed audio/cues.json.
  Every shot gets a bed (its place):  { start, end, sound: 'sea', build }  in shots.js, or  dict(..., sound='harbor')  in blender/shots.py.
    Without one: archive shots get room tone (+ a faint projector on old-film looks), diagrams a low data hum, Blender shots room tone.
    Beds: sea harbor stormy_sea ship_creak rowing rain jungle_rain jungle jungle_night river wind_bed forest birds_morning desert underwater
    crowd_murmur office_ambience whisper_crowd angry_crowd room_tone clock_old campfire tension_bed city_day city_night march steam_train
    old_plane reporters ('sea+rain' layers two).
  Moments, found in the shot code: a print laid down (paper), each proof mark (signing; a spotlight gets a soft cinematic hit), a page
  drift (page turn), each diagram card (ui click) and camera glide (ui zoom), a chapter card { card: '...' } (boom), a change from one
  kind of shot to another (documentary whoosh). Story moments (a thunder clap, a cough, a door) go in audio/cues.json by hand.
    python docsound.py            writes audio/cues.full.json and prints a one-line summary
"""
import json, os, re

BEDS = {'archive': 'room_tone', 'diagram': 'data_hum', 'blender': 'room_tone', 'card': 'tension_bed', 'other': 'room_tone'}
LEVEL = {'room_tone': .08, 'data_hum': .06, 'projector': .045, 'tension_bed': .07, 'crowd_murmur': .09, 'whisper_crowd': .08, 'office_ambience': .08,
         'clock_old': .07, 'sea': .13, 'harbor': .12, 'stormy_sea': .14, 'rain': .11, 'jungle_rain': .12, 'jungle': .11, 'jungle_night': .1}
num = lambda s: float(s)


def shots_js():
    src = open('src/shots.js', encoding='utf-8').read()
    dur = float(re.search(r'DURATION\s*=\s*([\d.]+)', src).group(1))
    heads = list(re.finditer(r'\{\s*start:\s*([\d.]+),\s*end:\s*([\d.]+)', src)); out = []
    for k, m in enumerate(heads):
        body = src[m.end(): heads[k + 1].start() if k + 1 < len(heads) else len(src)]
        kind = 'blender' if 'blenderSlot' in body or 'blender:' in body else 'diagram' if 'diagram(' in body else 'archive' if 'archive(' in body else 'card' if re.search(r'\bcard:', body) else 'other'
        sh = dict(start=num(m.group(1)), end=num(m.group(2)), kind=kind, body=body)
        if (s := re.search(r"\bsound:\s*'([\w+]+)'", body)): sh['sound'] = s.group(1)
        if (b := re.search(r"blender:\s*'([\w-]+)'", body)): sh['bid'] = b.group(1)
        out.append(sh)
    return dur, out


def blender_sounds():
    f = 'blender/shots.py'
    if not os.path.exists(f): return {}
    return dict(re.findall(r"dict\(\s*id='([\w-]+)'[^)]*?sound='([\w+]+)'", open(f, encoding='utf-8').read()))


def times(body, key, field):      # the numbers after `field:` inside the `key: [...]` part of a shot
    m = re.search(key + r'\s*:\s*\[', body)
    if not m: return []
    depth, i = 0, m.end() - 1
    for j in range(i, len(body)):
        depth += {'[': 1, ']': -1}.get(body[j], 0)
        if depth == 0: part = body[i:j]; break
    else: part = body[i:]
    return [num(x) for x in re.findall(field + r'\s*:\s*([\d.]+)', part)] if field else [num(x) for x in re.findall(r'\[\s*([\d.]+)\s*,', part)]


def main():
    dur, S = shots_js(); BS = blender_sounds(); sfx = []; beds = []
    for k, s in enumerate(S):
        a, b, body = s['start'], s['end'], s['body']
        bed = s.get('sound') or (BS.get(s.get('bid')) if s['kind'] == 'blender' else None) or BEDS[s['kind']]
        for name in bed.split('+'):
            beds.append(name); sfx.append([round(a, 2), name, [round(b - a + 0.4, 2)], LEVEL.get(name, .1)])
        if s['kind'] == 'archive' and re.search(r"look:\s*'(sepia|bw|film)'", body) and 'sound:' not in body:
            sfx.append([round(a, 2), 'projector', [round(b - a + 0.3, 2)], LEVEL['projector']])
        if k and S[k - 1]['kind'] != s['kind']: sfx.append([round(a - 0.18, 2), 'whoosh_doc', [0.6], .16])
        if s['kind'] == 'card': sfx.append([round(a + 0.05, 2), 'boom', [3.0], .3])
        if s['kind'] == 'archive':
            if 'print: true' in body: sfx.append([round(a + 0.05, 2), 'paper', [1.0], .2])
            if 'path:' in body: sfx.append([round(a + 0.2, 2), 'page_turn', [1.0], .12])
            kinds = re.findall(r"kind:\s*'(\w+)'", body[body.find('marks'):]) if 'marks' in body else []
            for t, kd in zip(times(body, 'marks', 'at'), kinds + ['highlight'] * 20):
                sfx.append([round(a + t, 2), 'cinematic_hit' if kd == 'spot' else 'signing', [1.2], .18 if kd == 'spot' else .2])
        if s['kind'] == 'diagram':
            for t in times(body, 'nodes', 't'): sfx.append([round(a + t, 2), 'ui_click', [0.5], .16])
            for t in times(body, 'focus', None): sfx.append([round(a + t, 2), 'ui_zoom', [0.8], .14])
    hand = json.load(open('audio/cues.json')) if os.path.exists('audio/cues.json') else {}
    allfx = sorted([c for c in sfx if c[0] < dur] + hand.get('sfx', []), key=lambda c: c[0])
    out = {'dur': max(dur + 0.6, hand.get('dur', 0)), 'levels': hand.get('levels', {'music': 0.0, 'sfx': 0.38}), 'sfx': allfx, 'music': hand.get('music', [])}
    json.dump(out, open('audio/cues.full.json', 'w'), separators=(',', ':'))
    print(f'docsound: {len(S)} shots, {len(sfx)} automatic cues ({len(set(beds))} beds: {", ".join(sorted(set(beds)))}) + {len(hand.get("sfx", []))} by hand')


if __name__ == '__main__':
    main()
