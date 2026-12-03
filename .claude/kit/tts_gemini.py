"""Voice a reel with Google Gemini text-to-speech, choosing a voice and a delivery that fit the script.

Run from the project folder (it needs script.json, a list of sentences):
    python <kit>/tts_gemini.py                      # picks the voice from the script
    python <kit>/tts_gemini.py --list               # shows the moods and the voices it would use
    python <kit>/tts_gemini.py --voice Charon --style "Read like a calm museum guide:" --gender female --force
Writes audio/vo_gemini.wav and audio/vo.wav, audio/voice.json (what was used, so a re-run costs nothing) and adds the
cost to audio/costs.txt. Needs GEMINI_API_KEY (or GOOGLE_API_KEY) in the environment; the key is never printed.
Afterwards: words.py for word timings (it also writes audio/lines.json), then captions.py and wordsjs.py as usual.
"""
import base64, hashlib, json, os, re, struct, sys, urllib.error, urllib.request
from pathlib import Path

MODEL = 'gemini-3.8-flash-lite-tts'
# this model reads every word it is sent (tested: a spoken direction ends up in the voice), so the mood picks the voice
# and the direction is only kept as a note; set True for a model that follows directions
STYLE_IN_PROMPT = False
PRICE = {'input': 0.50e-6, 'audio': 6e-6}      # US dollars a token (same table as the What If studio)
URL = 'https://generativelanguage.googleapis.com/v1beta/models/'

# moods: words that point to them, a voice for each gender, and how to say it (the model is told it is a direction, not text to read)
MOODS = {
    'tragedy':   {'words': 'killed dead died death injured disaster tragedy victims destroyed crushed drowned buried war bomb fire catastrophe',
                  'voice': {'male': 'Charon', 'female': 'Gacrux'},
                  'style': 'like a gripping documentary narrator, serious and measured, a little hushed on the deaths, building tension, at a brisk pace'},
    'weird':     {'words': 'weird strange bizarre unbelievable actually actual craziest crazy ridiculous absurd yes secret tried imagine stranger once odd funny',
                  'voice': {'male': 'Puck', 'female': 'Laomedeia'},
                  'style': 'like an amused, curious storyteller telling an unbelievable true story, upbeat with a smile in the voice, playful on the absurd parts, at a brisk pace'},
    'whatif':    {'words': 'what if you your would could imagine suddenly happen',
                  'voice': {'male': 'Fenrir', 'female': 'Zephyr'},
                  'style': 'like an excited explainer posing a wild hypothetical, energetic and curious, at a fast pace'},
    'science':   {'words': 'why because cells brain body energy atoms science scientists study research reason works process light earth space planet',
                  'voice': {'male': 'Iapetus', 'female': 'Erinome'},
                  'style': 'like a warm, clear science teacher, confident and friendly, at a brisk pace'},
    'mystery':   {'words': 'mystery mysterious vanished disappeared unknown dark ghost creepy haunted nobody legend never found',
                  'voice': {'male': 'Algenib', 'female': 'Enceladus'},
                  'style': 'like a late-night mystery storyteller, low and intriguing, with slow-burning suspense'},
    'money':     {'words': 'money rich million billion dollars price cost business buy sell market success wealth',
                  'voice': {'male': 'Orus', 'female': 'Kore'},
                  'style': 'like a confident business storyteller, firm and punchy, every number clear, at a fast pace'},
    'crime':     {'words': 'scam scams con conman fraud fraudster swindle swindler fake forged forgery stole stolen theft thief police arrested court trial judge prison jail guilty lied lies lie deceived investors scheme criminal gang heist smuggling',
                  'voice': {'male': 'Algenib', 'female': 'Kore'},
                  'style': 'like a true-crime documentary narrator, low and steady, letting each reveal land, at a measured pace'},
    'history':   {'words': 'century king queen empire emperor ancient colony colonies settlers voyage ship ships army soldiers navy war revolution kingdom government parliament historian history centuries medieval',
                  'voice': {'male': 'Rasalgethi', 'female': 'Gacrux'},
                  'style': 'like a classic history documentary narrator, rich, calm and authoritative, at a measured pace'},
    'gentle':    {'words': 'cute baby animal puppy kitten love kind calm nature forest ocean peaceful',
                  'voice': {'male': 'Achird', 'female': 'Sulafat'},
                  'style': 'warmly and gently, like a friendly nature host, relaxed but not slow'},
}
DEFAULT = 'weird'


def tokens(text):
    return re.findall(r"[a-z']+", text.lower())


def pick(sentences, gender, long=False):
    words = tokens(' '.join(sentences)); score = {}
    years = re.findall(r'1[0-9]{3}s?|20[0-2][0-9]s?', ' '.join(sentences))       # dates point to a true story told as history
    for name, m in MOODS.items():
        keys = set(m['words'].split()); hits = [w for w in words if w in keys]
        score[name] = (len(hits) + (3 if name == 'whatif' and ' '.join(words).startswith('what if') else 0) + (len(years) if name == 'history' else 0), hits)
    if long:     # a landscape long-form video is a documentary: its narrator comes from the documentary moods
        for name in ('tragedy', 'crime', 'history', 'mystery'): score[name] = (score[name][0] * 2, score[name][1])
    ranked = sorted(score.items(), key=lambda kv: -kv[1][0])
    top, (n, hits) = ranked[0]
    if n == 0: top = DEFAULT
    # a strange-history story with deaths still reads best as a serious documentary; one with no deaths as an amused one
    if top == 'weird' and score['tragedy'][0] >= 3: top = 'tragedy'
    # a scam or crime story that also has many deaths stays a crime story unless the deaths dominate
    if top == 'tragedy' and score['crime'][0] >= score['tragedy'][0] * 0.6: top = 'crime'
    if long and top in ('weird', 'whatif', 'gentle', 'science'):
        doc = max(('tragedy', 'crime', 'history', 'mystery'), key=lambda k: score[k][0])
        if score[doc][0] > 0: top = doc
    return top, ranked[:3]


def wav(pcm, rate):
    return b'RIFF' + struct.pack('<I', 36 + len(pcm)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, rate, rate * 2, 2, 16) + b'data' + struct.pack('<I', len(pcm)) + pcm


def main():
    a = sys.argv[1:]
    opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    S = json.load(open('script.json', encoding='utf-8'))
    gender = opt('--gender', 'male')
    mood, ranked = pick(S, gender, long='--long' in a)
    mood = opt('--mood', mood)
    if '--list' in a:
        print('script mood ranking:', ', '.join(f'{k} ({v[0]})' for k, v in ranked))
        for k, m in MOODS.items(): print(f'  {k:9} {m["voice"]["male"]:9} / {m["voice"]["female"]:10} {m["style"][:70]}...')
        return
    voice = opt('--voice', MOODS[mood]['voice'][gender]); style = opt('--style', MOODS[mood]['style'])
    text = ' '.join(S)
    sig = hashlib.sha1(json.dumps([MODEL, voice, style, text]).encode()).hexdigest()[:12]
    Path('audio').mkdir(exist_ok=True)
    meta = json.load(open('audio/voice.json')) if Path('audio/voice.json').exists() else {}
    if meta.get('sig') == sig and Path('audio/vo_gemini.wav').exists() and '--force' not in a:
        print(f'voice unchanged ({voice}, {mood}); nothing to do'); return
    key = os.environ.get('GEMINI_API_KEY') or os.environ.get('GOOGLE_API_KEY')
    if not key: raise SystemExit('Set GEMINI_API_KEY (or GOOGLE_API_KEY) first.')
    print(f'mood: {mood} (ranking: {", ".join(f"{k} {v[0]}" for k, v in ranked)}); voice: {voice}; {len(text)} characters to {MODEL}')
    body = {'contents': [{'role': 'user', 'parts': [{'text': text if not STYLE_IN_PROMPT else f'Say {style}: ' + text}]}],
            'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}}}
    req = urllib.request.Request(URL + MODEL + ':generateContent', data=json.dumps(body).encode(), headers={'x-goog-api-key': key, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=300) as r: res = json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise SystemExit(f'Gemini error {e.code}: {e.read().decode("utf-8", "ignore")[:400]}')
    parts = res.get('candidates', [{}])[0].get('content', {}).get('parts', [])
    inl = next((p.get('inlineData') or p.get('inline_data') for p in parts if p.get('inlineData') or p.get('inline_data')), None)
    if not inl: raise SystemExit(f'Gemini returned no audio (finish: {res.get("candidates", [{}])[0].get("finishReason")})')
    data, mime = base64.b64decode(inl['data']), inl.get('mimeType', '')
    if data[:4] != b'RIFF': data = wav(data, int((re.search(r'rate=(\d+)', mime) or [None, 24000])[1]))
    if Path('audio/lines.json').exists(): Path('audio/lines.prev.json').write_bytes(Path('audio/lines.json').read_bytes())   # the old voice's sentences, for retime.py
    Path('audio/vo_gemini.wav').write_bytes(data); Path('audio/vo.wav').write_bytes(data)
    u = res.get('usageMetadata', {}); usd = (u.get('promptTokenCount') or 0) * PRICE['input'] + ((u.get('candidatesTokenCount') or 0) + (u.get('thoughtsTokenCount') or 0)) * PRICE['audio']
    json.dump({'engine': 'gemini', 'model': MODEL, 'voice': voice, 'mood': mood, 'style': style, 'sig': sig}, open('audio/voice.json', 'w'), indent=1)
    with open('audio/costs.txt', 'a') as f: f.write(f'gemini tts {voice} ${usd:.4f}\n')
    secs = (len(data) - 44) / 2 / 24000
    print(f'wrote audio/vo.wav ({secs:.1f} s, voice {voice}); cost ${usd:.4f}')


if __name__ == '__main__':
    main()
