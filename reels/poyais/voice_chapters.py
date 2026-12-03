"""Long-form voice: one Gemini call per part (intro + chapters), joined with a silent gap before each chapter (its title card).
Writes audio/vo.wav for the whole script and audio/parts.json (each part's start in the joined voice). Re-runs reuse each part.
    python voice_chapters.py [--voice Charon] [--gap 3.0]
"""
import json, subprocess, sys, wave
from pathlib import Path

KIT = Path(__file__).resolve().parents[2] / '.claude' / 'kit'
a = sys.argv[1:]
opt = lambda k, d: a[a.index(k) + 1] if k in a else d
VOICE, GAP = opt('--voice', 'Charon'), float(opt('--gap', '3.0'))
S = json.load(open('script.json', encoding='utf-8')); CH = json.load(open('chapters.json', encoding='utf-8'))
cuts = [0] + [c['before'] for c in CH] + [len(S)]
parts, pcm, rate, t = [], b'', 24000, 0.0
for i in range(len(cuts) - 1):
    d = Path(f'audio/part{i}'); (d / 'audio').mkdir(parents=True, exist_ok=True)
    json.dump(S[cuts[i]:cuts[i + 1]], open(d / 'script.json', 'w', encoding='utf-8'), ensure_ascii=False)
    r = subprocess.run([sys.executable, str(KIT / 'tts_gemini.py'), '--voice', VOICE, '--mood', 'tragedy'], cwd=d, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if r.returncode: sys.exit(f'part {i} failed: ' + (r.stdout + r.stderr)[-600:])
    print(f'part {i}:', (r.stdout.strip().splitlines() or [''])[-1])
    with wave.open(str(d / 'audio' / 'vo_gemini.wav')) as w: rate = w.getframerate(); data = w.readframes(w.getnframes())
    if i > 0: pcm += b'\0\0' * int(GAP * rate); t += GAP
    parts.append({'start': round(t, 3), 'first': cuts[i], 'title': CH[i - 1]['title'] if i else None})
    pcm += data; t += len(data) / 2 / rate
    pcm += b'\0\0' * int(0.35 * rate); t += 0.35
with wave.open('audio/vo.wav', 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(pcm)
Path('audio/vo_gemini.wav').write_bytes(Path('audio/vo.wav').read_bytes())
json.dump(parts, open('audio/parts.json', 'w'), indent=1)
print(f'audio/vo.wav {t:.1f} s, {len(parts)} parts')
