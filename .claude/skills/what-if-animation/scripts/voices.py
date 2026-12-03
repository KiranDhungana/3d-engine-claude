"""Voice samples: reads one sentence in each Kokoro voice worth using, so you can pick the narrator and the cast by
ear. Writes out/voices/<voice>.wav and out/voices/all-voices.wav (every sample in a row, in the order printed).

python <skill>/scripts/voices.py ["your own sentence"]       run from the studio folder
"""
import os, struct, sys

import numpy as np

from wi import out_dir

# English voices with the best quality grades on the model card (A best ... F worst); weaker ones left out
VOICES = [('af_heart', 'US woman, A'), ('af_bella', 'US woman, A-'), ('af_nicole', 'US woman, soft, B-'), ('bf_emma', 'UK woman, B-'),
          ('am_michael', 'US man, C+'), ('am_fenrir', 'US man, C+'), ('am_puck', 'US man, playful, C+'), ('af_kore', 'US woman, C+'),
          ('af_aoede', 'US woman, C+'), ('bm_george', 'UK man, C'), ('bm_fable', 'UK man, C')]
text = sys.argv[1] if len(sys.argv) > 1 else "You open your lunchbox. Again, a sandwich. So, was it worth it?"
lib = r'C:\Program Files\eSpeak NG\libespeak-ng.dll'
if os.name == 'nt' and not os.environ.get('PHONEMIZER_ESPEAK_LIBRARY') and os.path.exists(lib):
    os.environ['PHONEMIZER_ESPEAK_LIBRARY'] = lib
from kokoro import KPipeline


def wav(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    h = b'RIFF' + struct.pack('<I', 36 + len(pcm)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, 24000, 48000, 2, 16)
    path.write_bytes(h + b'data' + struct.pack('<I', len(pcm)) + pcm)


od = out_dir('voices')
pipes, allx = {}, []
for i, (vid, desc) in enumerate(VOICES, 1):
    pipes.setdefault(vid[0], KPipeline(lang_code=vid[0]))
    x = np.concatenate([r.audio.detach().cpu().numpy() for r in pipes[vid[0]](text, voice=vid) if r.audio is not None])
    wav(od / f'{vid}.wav', x)
    allx += [x, np.zeros(12000, dtype=np.float32)]
    print(f'{i:2d}. {vid:11s} {desc}')
wav(od / 'all-voices.wav', np.concatenate(allx))
print(f'Listen: {od / "all-voices.wav"} (in this order), or each file in {od}.')
print('Then set the narrator and the cast in what-if-studio\\voice.json.')
