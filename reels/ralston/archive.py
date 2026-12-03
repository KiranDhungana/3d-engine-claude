"""Real public-domain pictures and footage for long-form videos, from Wikimedia Commons (used by src/archive.js).
    python archive.py search "Gregor MacGregor portrait"          top matches: title, licence, size, pixels (no download)
    python archive.py search "cargo plane" --video                 the same for video files
    python archive.py get "File:Gregor MacGregor.jpg" portrait.jpg  downloads into archive/ (max 2560 px) and adds the credit to archive/CREDITS.txt
    python archive.py search "cargo plane" --ia [--video | --texts]  Internet Archive: public-domain films, scanned books and newspapers
    python archive.py get ia:<identifier> name.mp4                 an Internet Archive film (its mp4)
    python archive.py get ia:<identifier> page.jpg --page 12       one scanned page of an Internet Archive book/newspaper
    python archive.py video archive/raw/clip.webm planes --from 3 --to 9 [--fps 30] [--w 1280]
                                                                    footage -> archive/planes/0001.jpg... + frames.json (what loadArchive reads)
Only public-domain / CC0 files are offered unless --any is given (CC BY files then need their credit shown on screen).
Nothing about the person is sent: the requests carry a generic client name and the search words only.
"""
import json, re, sys, subprocess, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

API = 'https://commons.wikimedia.org/w/api.php'
UA = {'User-Agent': 'zach-d-films-archive/1.0 (video production tool)'}
FREE = re.compile(r'public domain|^pd|cc0|cc-zero|no restrictions', re.I)
a = sys.argv[1:]; opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
OUT = Path('archive'); OUT.mkdir(exist_ok=True)

def fetch(url, timeout=30):
    for k in range(5):                                   # Wikimedia rate-limits busy clients (429): wait and try again
        try: time.sleep(0.4); return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or k == 4: raise
            time.sleep(int(e.headers.get('Retry-After') or 0) or 5 * (k + 1))
def call(**q):
    q.update(format='json', formatversion=2, maxlag=5)
    return json.loads(fetch(API + '?' + urllib.parse.urlencode(q)))
def clean(s): return re.sub(r'<[^>]+>', '', s or '').strip()
def info(titles):
    r = call(action='query', prop='imageinfo', titles='|'.join(titles), iiprop='url|size|mime|extmetadata', iiurlwidth=2560)
    out = []
    for p in r['query']['pages']:
        ii = (p.get('imageinfo') or [{}])[0]; m = ii.get('extmetadata', {})
        lic = clean(m.get('LicenseShortName', {}).get('value')) or '?'
        out.append(dict(title=p['title'], lic=lic, free=bool(FREE.search(lic)), size=ii.get('size', 0), w=ii.get('width'), h=ii.get('height'), mime=ii.get('mime', ''),
                        url=ii.get('url'), thumb=ii.get('thumburl') or ii.get('url'), artist=clean(m.get('Artist', {}).get('value'))[:80],
                        date=clean(m.get('DateTimeOriginal', {}).get('value'))[:40], page=ii.get('descriptionurl')))
    return out

IA = 'https://archive.org'
def ia_search(words, kind):
    mt = {'video': 'movies', 'texts': 'texts'}.get(kind, 'image OR mediatype:movies OR mediatype:texts')
    free = '(licenseurl:*publicdomain* OR licenseurl:*zero* OR (mediatype:texts AND year:[1500 TO 1928]))'
    q = urllib.parse.urlencode({'q': f'({words}) AND (mediatype:{mt}) AND {free}', 'fl[]': ['identifier', 'title', 'year', 'licenseurl', 'mediatype'], 'rows': int(opt('--n', 12)), 'output': 'json'}, doseq=True)
    for d in json.loads(fetch(f'{IA}/advancedsearch.php?{q}'))['response']['docs']:
        lic = 'public domain' if 'publicdomain' in d.get('licenseurl', '') or not d.get('licenseurl') else 'CC0'
        print(f"ia:{d['identifier'][:48]:48} | {d.get('mediatype', ''):6} | {str(d.get('year', ''))[:4]:4} | {lic:13} | {str(d.get('title', ''))[:60]}")
def ia_get(ident, name):
    meta = json.loads(fetch(f'{IA}/metadata/{ident}')); md = meta.get('metadata', {})
    if opt('--page'):
        url = f"{IA}/download/{ident}/page/n{int(opt('--page'))}_w2000.jpg"; dest = OUT / name
    else:
        fs = [f for f in meta.get('files', []) if f['name'].lower().endswith(('.mp4', '.mpeg4', '.ogv', '.webm'))]
        fs.sort(key=lambda f: (not f['name'].lower().endswith('.mp4'), int(f.get('size', 0) or 0)))
        if not fs: sys.exit(f'{ident}: no video file')
        url = f"{IA}/download/{ident}/{urllib.parse.quote(fs[0]['name'])}"; dest = OUT / 'raw' / name
    dest.parent.mkdir(parents=True, exist_ok=True); data = fetch(url, 300); dest.write_bytes(data)
    who = md.get('creator') or md.get('publisher') or ''; who = who[0] if isinstance(who, list) else who
    with open(OUT / 'CREDITS.txt', 'a', encoding='utf-8') as f: f.write(chr(9).join([name, 'ia:' + ident, str(who), str(md.get('date', md.get('year', ''))), md.get('licenseurl') or 'public domain (date)', f'{IA}/details/{ident}']) + chr(10))
    print(f"{dest} {len(data) / 1e6:.1f} MB ({md.get('title', ident)[:60]})")

cmd = a[0] if a else 'help'
if cmd == 'search' and '--ia' in a:
    ia_search(a[1], 'video' if '--video' in a else 'texts' if '--texts' in a else '')
elif cmd == 'get' and a[1].startswith('ia:'):
    ia_get(a[1][3:], a[2])
elif cmd == 'search':
    words = a[1]; video = '--video' in a
    r = call(action='query', list='search', srnamespace=6, srlimit=40, srsearch=words + (' filemime:video' if video else ' filemime:image'))
    titles = [h['title'] for h in r['query']['search']]
    rows = [x for k in range(0, len(titles), 20) for x in info(titles[k:k + 20])]
    rows = [x for x in rows if x['free'] or '--any' in a][:int(opt('--n', 12))]
    for x in rows: print(f"{x['title'][:70]:70} | {x['lic'][:18]:18} | {x['size'] / 1e6:5.1f} MB | {x['w']}x{x['h']} | {x['artist'][:30]} {x['date'][:12]}")
    if not rows: print('no free files found (try other words, or --any)')
elif cmd == 'get':
    title, name = a[1], a[2]; x = info([title])[0]
    if not x['free'] and '--any' not in a: sys.exit(f"{title}: licence '{x['lic']}' is not public domain (use --any and show the credit)")
    src = x['url'] if x['mime'].startswith('video') else x['thumb']
    data = fetch(src, 120)
    dest = OUT / ('raw' if x['mime'].startswith('video') else '') / name; dest.parent.mkdir(parents=True, exist_ok=True); dest.write_bytes(data)
    with open(OUT / 'CREDITS.txt', 'a', encoding='utf-8') as f: f.write(f"{name}\t{x['title']}\t{x['artist']}\t{x['date']}\t{x['lic']}\t{x['page']}\n")
    print(f"{dest} {len(data) / 1e6:.1f} MB ({x['lic']}; {x['artist'] or 'unknown author'})")
elif cmd == 'video':
    src, name = a[1], a[2]; fps = int(opt('--fps', 30)); w = int(opt('--w', 1280)); d = OUT / name; d.mkdir(parents=True, exist_ok=True)
    for old in d.glob('*.jpg'): old.unlink()
    cut = (['-ss', opt('--from')] if opt('--from') else []) + (['-to', opt('--to')] if opt('--to') else [])
    subprocess.run(['ffmpeg', '-v', 'error', *cut, '-i', src, '-vf', f'fps={fps},scale={w}:-2', '-q:v', '3', str(d / '%04d.jpg')], check=True)
    n = len(list(d.glob('*.jpg'))); json.dump({'fps': fps, 'n': n, 'ext': 'jpg'}, open(d / 'frames.json', 'w'))
    print(f'{d}/ {n} frames at {fps} fps ({n / fps:.1f} s)')
else:
    print(__doc__)
