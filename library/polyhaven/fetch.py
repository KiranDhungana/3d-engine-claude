"""Downloads Poly Haven models (CC0) at 1k as glTF into library/polyhaven/<id>/.   python fetch.py id1,id2,..."""
import json, sys, urllib.request
from pathlib import Path
H = {'User-Agent': 'asset-browser'}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=H)).read()
root = Path(__file__).parent
for i in sys.argv[1].split(','):
    d = root / i
    if (d / 'done').exists(): print(i, 'have'); continue
    g = json.loads(get(f'https://api.polyhaven.com/files/{i}'))['gltf']['1k']['gltf']
    files = {Path(g['url']).name: g['url'], **{p: x['url'] for p, x in g.get('include', {}).items()}}
    for p, u in files.items():
        f = d / p; f.parent.mkdir(parents=True, exist_ok=True); f.write_bytes(get(u))
    (d / 'done').write_text('CC0, polyhaven.com/a/' + i); print(i, 'ok', flush=True)
