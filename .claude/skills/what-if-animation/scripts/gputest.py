"""GPU test: renders the same 5-second clip twice, with the default renderer and with Chrome on the graphics card
(--gl=angle), times both and compares the pictures. Switches GPU rendering on (studio/render.json) only if it is
clearly faster AND the frames look the same; otherwise leaves everything as it was.

python <skill>/scripts/gputest.py [episode-slug]     run from the studio folder (default episode: the first found)
"""
import json, subprocess, sys, time

import numpy as np
from PIL import Image

from wi import STUDIO, ep_dir, load_json, out_dir, save_json

slug = sys.argv[1] if len(sys.argv) > 1 else next((p.name for p in sorted((STUDIO / 'src' / 'episodes').iterdir()) if (p / 'timeline.json').exists() and (p / 'episode.json').exists()), None)
if not slug:
    raise SystemExit('No rendered episode found to test with.')
ep = json.loads((ep_dir(slug) / 'episode.json').read_text(encoding='utf-8'))
tl = load_json(ep_dir(slug) / 'timeline.json')
last = min(tl['total'] - 1, 149)
od = out_dir('gputest')
npx = 'npx.cmd' if sys.platform == 'win32' else 'npx'
cfg_p = STUDIO / 'render.json'
old = load_json(cfg_p, {}) or {}
save_json(cfg_p, {})  # test from a clean state


def render(name, flags):
    dst = od / f'{name}.mp4'
    t0 = time.time()
    r = subprocess.run([npx, 'remotion', 'render', 'src/index.ts', ep['id'], str(dst), f'--frames=0-{last}', '--log', 'error', '--muted', *flags], cwd=STUDIO)
    return (time.time() - t0) if r.returncode == 0 else None, dst


def frame(video, n):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(video), '-vf', f'select=eq(n\\,{n})', '-vframes', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.uint8).reshape(1080, 1920, 3).astype(np.int16)


print(f'Testing with "{slug}", frames 0-{last} ({(last + 1) / 30:.0f} s). Two renders, a minute or two each...')
render('warmup', [])  # first render also bundles and warms up Chrome; not timed
cpu_t, cpu = render('cpu', [])
gpu_t, gpu = render('gpu', ['--gl=angle'])
print(f'default renderer: {cpu_t:.1f} s' if cpu_t else 'default renderer: failed')
print(f'graphics card (angle): {gpu_t:.1f} s' if gpu_t else 'graphics card (angle): failed on this PC')

choice = {}
if cpu_t and gpu_t:
    diffs = [float(np.abs(frame(cpu, n) - frame(gpu, n)).mean()) for n in (10, last // 2, last - 5)]
    same = max(diffs) < 1.5  # average difference per pixel, out of 255: below ~1.5 is invisible
    faster = gpu_t < cpu_t * 0.9
    a, b = frame(cpu, last // 2), frame(gpu, last // 2)
    Image.fromarray(np.concatenate([a, b], axis=1).astype(np.uint8)).resize((1920, 540)).save(od / 'compare.jpg', quality=88)
    print(f'picture difference: {", ".join(f"{d:.2f}" for d in diffs)} (out of 255; under 1.5 looks identical)')
    if faster and same:
        choice = {'gl': 'angle', 'tested': time.strftime('%Y-%m-%d'), 'default_s': round(cpu_t, 1), 'gpu_s': round(gpu_t, 1)}
        print(f'RESULT: GPU rendering switched ON: {cpu_t / gpu_t:.1f}x faster, same picture.')
    elif not same:
        print('RESULT: GPU rendering stays OFF: the picture came out different on this PC.')
    else:
        print('RESULT: GPU rendering stays OFF: not faster on this PC, so nothing to gain.')
else:
    print('RESULT: GPU rendering stays OFF.')
save_json(cfg_p, choice)
print(f'Side-by-side check (left default, right GPU): {od / "compare.jpg"}')
