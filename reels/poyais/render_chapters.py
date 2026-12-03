"""Long video render, one chapter at a time (each finished chapter is kept in parts/ and skipped on a re-run),
then joined, scaled to 1920x1080 and mixed with audio/mix.wav like reel.py render.
    python render_chapters.py [--mb 3] [--only 2]      (run it in the background; progress in render.log)
"""
import json, os, re, subprocess, sys
from pathlib import Path

a = sys.argv[1:]; opt = lambda k, d: a[a.index(k) + 1] if k in a else d
MB, ONLY, FPS = opt('--mb', '3'), opt('--only', None), 30
CHROME = Path(os.environ.get('LOCALAPPDATA', '')) / 'ms-playwright' / 'chromium-1223' / 'chrome-win64' / 'chrome.exe'
ENV = dict(os.environ, MB=MB, **({'CHROME': str(CHROME)} if CHROME.exists() else {}))
P = json.load(open('audio/parts.json'))
DUR = float(re.search(r'DURATION = ([\d.]+)', open('src/shots.js', encoding='utf-8').read()).group(1))
cuts = [0] + [round((p['start'] - 3.0) * FPS) for p in P[1:]] + [int(DUR * FPS)]
Path('parts').mkdir(exist_ok=True)
log = open('render.log', 'a', encoding='utf-8')
for k in range(len(cuts) - 1):
    out = Path(f'parts/seg{k}.mp4')
    if out.exists() or (ONLY is not None and str(k) != ONLY): continue
    tmp = Path(f'parts/seg{k}.tmp.mp4')
    log.write(f'segment {k}: frames {cuts[k]}..{cuts[k + 1]} (MB={MB})\n'); log.flush()
    r = subprocess.run(['node', 'render.mjs', 'video', str(tmp), str(FPS), f'{cuts[k] / FPS:.6f}', f'{(cuts[k + 1] + 0.5) / FPS:.6f}'], env=ENV, stdout=log, stderr=log)
    if r.returncode: log.write(f'segment {k} FAILED\n'); sys.exit(f'segment {k} failed (render.log)')
    tmp.replace(out); log.write(f'segment {k} done\n'); log.flush()
if ONLY is not None or not all(Path(f'parts/seg{k}.mp4').exists() for k in range(len(cuts) - 1)): sys.exit(0)
Path('parts/list.txt').write_text(''.join(f"file 'seg{k}.mp4'\n" for k in range(len(cuts) - 1)))
run = lambda c: subprocess.run(c, capture_output=True, text=True, encoding='utf-8', errors='replace')
run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', 'parts/list.txt', '-c', 'copy', 'silent.mp4'])
name = Path.cwd().name
run(['ffmpeg', '-y', '-v', 'error', '-i', 'silent.mp4', '-i', 'audio/mix.wav', '-map', '0:v', '-map', '1:a', '-vf', 'scale=1920:1080:flags=lanczos', '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p',
     '-af', 'apad,loudnorm=I=-14:TP=-1.5,alimiter=limit=0.84:level=false', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', f'{name}.mp4'])
o = run(['ffmpeg', '-i', f'{name}.mp4', '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr
I = re.findall(r'I:\s+(-?[\d.]+) LUFS', o); Pk = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', o)
d = run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{name}.mp4']).stdout.strip()
msg = f'{name}.mp4 {float(d):.1f} s, {I[-1] if I else "?"} LUFS, peak {Pk[-1] if Pk else "?"} dBFS'
log.write(msg + '\n'); print(msg)
