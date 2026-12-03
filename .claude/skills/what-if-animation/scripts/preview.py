"""Script mode, GATE 2: a short draft of the episode's opening with sound, to approve before the full render.

python <skill>/scripts/preview.py <slug> [--seconds 8]
Writes out/<slug>/<slug>-preview.mp4 (the first N seconds; whole episode if shorter). Run after voice, plan and sfx.
"""
import subprocess, sys

from wi import STUDIO, ep_dir, load_episode, load_json, out_dir, render_flags

slug = sys.argv[1]
secs = float(sys.argv[sys.argv.index('--seconds') + 1]) if '--seconds' in sys.argv else 8.0
ep = load_episode(slug)
tl = load_json(ep_dir(slug) / 'timeline.json')
if not tl:
    raise SystemExit('No timeline.json: run voice.py and plan.py first')
last = min(tl['total'] - 1, int(secs * tl['fps']) - 1)
dst = out_dir(slug) / f'{slug}-preview.mp4'
npx = 'npx.cmd' if sys.platform == 'win32' else 'npx'
cmd = [npx, 'remotion', 'render', 'src/index.ts', ep['id'], str(dst), f'--frames=0-{last}', '--log', 'error'] + render_flags()
print(' '.join(cmd))
subprocess.run(cmd, cwd=STUDIO, check=True)
print(f'Preview: {dst} ({(last + 1) / tl["fps"]:.1f} s). Show it to the person; render the full episode only after they approve.')
