"""Step 2: the voice. Kokoro (free, local) or Google Gemini text-to-speech, word timings from Whisper (matched back to
the script), then the pauses tightened to the genre's pace.

Which engine and voices: what-if-studio/voice.json (studio default, written by KOKORO-SETUP.bat), overridden by
episode.json "voice". Kokoro: {"engine": "kokoro", "narrator": "af_heart", "speed": 1.0, "cast": {"mo": "am_fenrir", ...}};
a script beat with "who" (from a "[mo] line" in the script) is read in that character's voice, every other beat by
the narrator. Gemini: {"engine": "gemini", "name": "Bodi"}.

python <skill>/scripts/voice.py <slug> [--force]
Reads  src/episodes/<slug>/episode.json  (script, voice, gaps)
Writes public/<slug>/voice_raw.wav, public/<slug>/voice.wav (tightened), src/episodes/<slug>/words.json (word timings
       after tightening, used by plan.py) and out/<slug>/words_raw.json. Prints the cost in US dollars.
The API is only called when the text or the voice settings change (cached by a hash), so re-running to retune the
gaps is free.

Needs GEMINI_API_KEY (or GOOGLE_API_KEY) and the Python package openai-whisper (pip install openai-whisper).

episode.json "voice" (all optional): {"name": "Bodi", "model": "gemini-3.8-flash-lite-tts",
  "style": "Read this like an excited, curious YouTube narrator, brisk pace:", "whisper": "base.en"}
  "style" is an optional direction spoken to the model (not read out). Any old ElevenLabs "id"/"settings" are ignored.
episode.json "gaps" (seconds, all optional): {"word": 0.12, "comma": 0.2, "sentence": 0.3, "question": 0.45,
  "pairs": {"anything|One": 0.6}}  -> every pause longer than its limit is cut to the limit, from its middle.
"""
import base64, difflib, hashlib, json, re, struct, sys, time

import numpy as np

from wi import PRICES, SR, STUDIO, decode, ep_dir, gemini, load_episode, load_json, log_cost, norm, out_dir, pub_dir, save_json, write_wav

slug = sys.argv[1]
force = '--force' in sys.argv
ep = load_episode(slug)
V = {'engine': 'gemini', 'name': 'Bodi', 'model': 'gemini-3.8-flash-lite-tts', 'style': '', 'whisper': 'base.en',
     'narrator': 'af_heart', 'speed': 1.0, 'cast': {}, 'gap': 0.25}
V.update({k: v for k, v in (load_json(STUDIO / 'voice.json', {}) or {}).items() if k in V})  # the studio default
V.update({k: v for k, v in ep.get('voice', {}).items() if k in V})  # this episode's own choice
if V['engine'] == 'kokoro':
    V['lines'] = [[b.get('who', ''), b['text'].strip()] for b in ep['script']]  # who reads what is part of the cache key
text = ' '.join(b['text'].strip() for b in ep['script'])
sig = hashlib.sha1(json.dumps([text, V], sort_keys=True).encode()).hexdigest()[:12]
raw_audio = pub_dir(slug) / 'voice_raw.wav'
raw_words = out_dir(slug) / 'words_raw.json'
meta = load_json(out_dir(slug) / 'voice_meta.json', {})


def wav_bytes(pcm, rate):
    h = b'RIFF' + struct.pack('<I', 36 + len(pcm)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, rate, rate * 2, 2, 16)
    return h + b'data' + struct.pack('<I', len(pcm)) + pcm


def script_tokens(t):
    """The script's words, each with the punctuation that follows it (decides how long its pause may be)."""
    toks = []
    for m in re.finditer(r"([\w'’]+)([^\w'’]*)", t):
        toks.append({'w': m.group(1), 'p': m.group(2).strip()})
    return toks


def align(toks, heard):
    """Give each script word the time Whisper heard it at; words Whisper missed share the gap around them."""
    a = [norm(t['w']) for t in toks]
    b = [norm(h['word']) for h in heard]
    times = [None] * len(toks)
    for blk in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(blk.size):
            h = heard[blk.b + k]
            times[blk.a + k] = (h['start'], h['end'])
    # replace-runs where counts match one-to-one (a misheard word)
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == 'replace' and i2 - i1 == j2 - j1:
            for k in range(i2 - i1):
                times[i1 + k] = (heard[j1 + k]['start'], heard[j1 + k]['end'])
    end_all = heard[-1]['end'] if heard else 0.0
    i = 0
    while i < len(times):
        if times[i] is None:
            j = i
            while j < len(times) and times[j] is None:
                j += 1
            lo = times[i - 1][1] if i > 0 else 0.0
            hi = times[j][0] if j < len(times) else end_all
            step = max(0.05, (hi - lo) / (j - i))
            for k in range(i, j):
                times[k] = (lo + step * (k - i), lo + step * (k - i + 1))
            i = j
        else:
            i += 1
    return [{'w': t['w'], 's': round(s, 3), 'e': round(e, 3), 'p': t['p']} for t, (s, e) in zip(toks, times)]


ACRONYMS = {'POV', 'TV', 'OK', 'USA', 'UK', 'ATM', 'CEO', 'NASA', 'UFO', 'AI', 'DMV', 'FBI', 'CIA', 'DJ', 'HR', 'IQ', 'PC', 'ID', 'VIP', 'GPS', 'LOL', 'OMG', 'DIY'}


def speakable(line):
    """What Kokoro is given to read: the same words, but shouted ALL-CAPS words in lower case (Kokoro spells
    capitals out as letters) except real acronyms, and no emoji. The script, words.json and the screen keep the original."""
    line = re.sub(r"\b[A-Z][A-Z'’]+\b", lambda m: m.group(0) if m.group(0) in ACRONYMS else m.group(0).lower(), line)
    return re.sub(r'[\U0001F000-\U0001FAFF☀-➿️‍]', '', line)


def kokoro_voice():
    """Kokoro, locally: each beat in its speaker's voice, joined with a short gap. Free; the model downloads once."""
    import os
    lib = r'C:\Program Files\eSpeak NG\libespeak-ng.dll'  # lets Kokoro pronounce rare words (KOKORO-SETUP.bat installs it)
    if os.name == 'nt' and not os.environ.get('PHONEMIZER_ESPEAK_LIBRARY') and os.path.exists(lib):
        os.environ['PHONEMIZER_ESPEAK_LIBRARY'] = lib
    try:
        from kokoro import KPipeline
    except ImportError:
        raise SystemExit('Kokoro is not installed: double-click KOKORO-SETUP.bat (or pip install kokoro soundfile).')
    pipes, parts, used = {}, [], set()
    gap = np.zeros(int(V['gap'] * 24000), dtype=np.float32)
    for who, line in V['lines']:
        vid = V['cast'].get(who, V['narrator']) if who else V['narrator']
        used.add(vid)
        lang = vid[0]
        if lang not in pipes:
            pipes[lang] = KPipeline(lang_code=lang)
        for r in pipes[lang](speakable(line), voice=vid, speed=V['speed']):
            if r.audio is not None:
                parts.append(r.audio.detach().cpu().numpy().astype(np.float32))
        parts.append(gap)
    pcm = (np.clip(np.concatenate(parts), -1, 1) * 32767).astype('<i2').tobytes()
    raw_audio.write_bytes(wav_bytes(pcm, 24000))
    return used


if force or meta.get('sig') != sig or not raw_audio.exists() or not raw_words.exists():
    if V['engine'] == 'kokoro':
        print(f'{len(text)} characters to Kokoro (local, free): narrator {V["narrator"]}' + (f', cast {V["cast"]}' if any(w for w, _ in V['lines']) else ''))
        used = kokoro_voice()
        usd, u = 0.0, {'candidatesTokenCount': 0}
    else:
        prompt = (V['style'].strip() + '\n\n' + text) if V['style'].strip() else text
        print(f'{len(text)} characters to Gemini TTS ({V["model"]}, voice {V["name"]})')
        res = gemini(V['model'], {'contents': [{'role': 'user', 'parts': [{'text': prompt}]}],
                                  'generationConfig': {'responseModalities': ['AUDIO'],
                                                       'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': V['name']}}}}})
        parts = res.get('candidates', [{}])[0].get('content', {}).get('parts', [])
        inline = next((p.get('inlineData') or p.get('inline_data') for p in parts if (p.get('inlineData') or p.get('inline_data'))), None)
        if not inline:
            raise SystemExit(f'Gemini returned no audio (finish: {res.get("candidates", [{}])[0].get("finishReason")})')
        data, mime = base64.b64decode(inline['data']), inline.get('mimeType', '')
        if data[:4] != b'RIFF':
            rate = int((re.search(r'rate=(\d+)', mime) or [None, 24000])[1])
            data = wav_bytes(data, rate)
        raw_audio.write_bytes(data)
        u = res.get('usageMetadata', {})
        pr = PRICES.get(V['model'], {'input': 0, 'audio': 0})
        usd = (u.get('promptTokenCount') or 0) * pr['input'] + ((u.get('candidatesTokenCount') or 0) + (u.get('thoughtsTokenCount') or 0)) * pr['audio']

    print(f'Timing the words with Whisper ({V["whisper"]}; the first run downloads the model)...')
    try:
        import whisper
    except ImportError:
        raise SystemExit('Whisper is missing: run  python -m pip install openai-whisper  then re-run voice.py --force.')
    model = whisper.load_model(V['whisper'])
    r = model.transcribe(str(raw_audio), language='en', word_timestamps=True, fp16=False, verbose=False)
    heard = [{'word': w['word'].strip(), 'start': w['start'], 'end': w['end']} for s in r['segments'] for w in s.get('words', [])]
    words = align(script_tokens(text), heard)
    save_json(raw_words, words)
    save_json(out_dir(slug) / 'voice_meta.json', {'sig': sig, 'chars': len(text)})
    log_cost(slug, 'voice', usd, f'{len(text)} characters, Kokoro {", ".join(sorted(used))} (free)' if V['engine'] == 'kokoro' else f'{len(text)} characters, {u.get("candidatesTokenCount", 0)} audio tokens')
    heard_txt = ' '.join(norm(h['word']) for h in heard)
    if heard_txt.split() != [norm(t['w']) for t in script_tokens(text)]:
        print('Note: Whisper heard: ' + ' '.join(h['word'] for h in heard))
        print('      Listen to voice_raw.wav: if the voice skipped or changed a word, re-run with --force.')
else:
    print('Voice unchanged since the last call: reusing it (no cost).')

# ---------------------------------------------------------------- tighten the pauses
words = load_json(raw_words)
G = {'word': 0.12, 'comma': 0.2, 'sentence': 0.3, 'question': 0.45, 'pairs': {}}
G.update(ep.get('gaps', {}))
x = decode(raw_audio)
cuts = []


def bare(w):
    return re.sub(r'[^\w]', '', w)


for a, b in zip(words, words[1:]):
    gap = b['s'] - a['e']
    key = bare(a['w']) + '|' + bare(b['w'])
    if key in G['pairs']:
        keep = G['pairs'][key]
    elif '?' in a['p'] or '!' in a['p']:
        keep = G['question']
    elif '.' in a['p'] or ':' in a['p'] or ';' in a['p'] or '…' in a['p']:
        keep = G['sentence']
    elif ',' in a['p'] or '—' in a['p'] or '-' in a['p']:
        keep = G['comma']
    else:
        keep = G['word']
    if gap > keep:
        mid = (a['e'] + b['s']) / 2
        rm = gap - keep
        cuts.append((mid - rm / 2, mid + rm / 2))
parts, last = [], 0.0
for s, e in cuts:
    parts.append(x[int(last * SR):int(s * SR)])
    last = e
parts.append(x[int(last * SR):])
fade = int(0.004 * SR)  # a 4 ms fade either side of each join, so no click
for i, part in enumerate(parts):
    part = part.copy()
    if i > 0 and len(part) > fade:
        part[:fade] *= np.linspace(0, 1, fade)
    if i < len(parts) - 1 and len(part) > fade:
        part[-fade:] *= np.linspace(1, 0, fade)
    parts[i] = part
y = np.concatenate(parts)
write_wav(pub_dir(slug) / 'voice.wav', y)


def shift(t):
    return t - sum(min(e, t) - s for s, e in cuts if t > s)


out = [{'w': w['w'], 's': round(shift(w['s']), 3), 'e': round(shift(w['e']), 3), 'p': w.get('p', '')} for w in words]
save_json(ep_dir(slug) / 'words.json', out)
print(f'Tightened {len(cuts)} pauses, removed {sum(e - s for s, e in cuts):.2f} s: {len(x) / SR:.2f} s -> {len(y) / SR:.2f} s')
if len(out) <= 80:
    print(' '.join(f"{w['w']}@{w['s']}" for w in out))
else:
    print(f'{len(out)} words timed (src/episodes/{slug}/words.json); first: ' + ' '.join(f"{w['w']}@{w['s']}" for w in out[:6]) + ' ... last: ' + ' '.join(f"{w['w']}@{w['s']}" for w in out[-4:]))
