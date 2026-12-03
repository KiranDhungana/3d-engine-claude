"""One driver for a zach-d-films reel, with one-line output per step (keeps the token cost of a video low).
From D:/what-if-animation (or anywhere):
  python <engine>/reel.py new <name> <script.txt> [--aspect 16:9]   make reels/<name> (engine copy, packages linked, script.json from the text);
                                                        16:9 = landscape long-form documentary (archive shots, no burned-in captions)
then from inside reels/<name>:
  python reel.py voice [--voice Puck] [--gender female] [--mood tragedy]   Gemini voice, word timings, captions, words.js
  python reel.py plan                                   write src/shots.js scaffold: one stub per sentence, hook first
  python reel.py check                                  text QA: only the problems, the hook and the transitions
  python reel.py title "Why Romans ... 😳"              check a title (length, Title Case, one emoji, question/person, risky words)
  python reel.py stills [auto | t1,t2,...]              one contact sheet (stills/sheet.jpg), mid-shot by default
  python reel.py sound                                  audio/cues.json -> audio/mix.wav
  python reel.py sheet                                 landscape: one small contact sheet of every shot (stills/sheet_all.jpg)
  python reel.py blender [--stills] [--only id] [--full]  landscape: render blender/shots.py (realistic people and rooms, EEVEE, fast by default)
  python reel.py render [--draft]                       video with motion blur (--draft: no blur), voice+music mixed, levelled
                                                        (Blender shots from `reel.py blender` are spliced in at their times)
Run `render` in the background; it prints one line when done.
"""
import json, os, re, shutil, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent                     # the engine folder (or a project, which is a copy of it)
ROOT = next(p for p in [HERE, *HERE.parents] if (p / '.claude').is_dir() or p.name == 'what-if-animation')
KIT = ROOT / '.claude' / 'kit'
ENGINE = ROOT / '.claude' / 'skills' / 'zach-d-films' / 'engine'
VPY = KIT / '.venv' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
CHROME = Path(os.environ.get('LOCALAPPDATA', '')) / 'ms-playwright' / 'chromium-1223' / 'chrome-win64' / 'chrome.exe'
ENV = dict(os.environ, **({'CHROME': str(CHROME)} if CHROME.exists() and 'CHROME' not in os.environ else {}))


def LANDSCAPE(d=Path('.')):
    f = d / 'src' / 'size.js'
    return f.exists() and bool(re.search(r'W = 1280, H = 720', f.read_text(encoding='utf-8')))
SIZE16 = '''// frame size of this reel (16:9 landscape long-form, rendered at 1280x720 and scaled to 1920x1080 by reel.py render)
export const W = 1280, H = 720, ASPECT = W / H;
export const BAND = [598 / 720, 652 / 720];   // the caption band (fractions of the height), checked by the frame check
export const CAPTIONS_ON = false;              // long-form: no burned-in captions (YouTube makes its own)
'''


def run(cmd, quiet=True, env=ENV, cwd=None):
    r = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', env=env, cwd=cwd)
    if r.returncode: print(f'FAILED: {" ".join(map(str, cmd))[:120]}\n' + (r.stdout + r.stderr)[-1500:]); sys.exit(1)
    return r.stdout + r.stderr


def hookline(lines):      # a note on the script's first words (see SKILL.md "The hook line"); never changes them
    a = lines[0].strip(); w = re.findall(r"[\w'-]+", a); low = a.lower(); n = []
    if len(w) > 16: n.append(f'{len(w)} words (top openings: about 4-15)')
    if re.match(r"(hi|hey|hello|welcome|did you know|have you ever|imagine|today|in this video|let's talk)\b", low): n.append('opens with a filler, not the event')
    if re.match(r"(in|on|during|back in|by)\s+(the\s+)?(\d{3,4}|january|february|march|april|may|june|july|august|september|october|november|december|year)", low): n.append('a date first: move it after the event')
    if not re.search(r"\b(you|your|he|she|they|i|we|man|woman|men|women|boy|girl|doctor|soldier|king|queen|pharaoh|people|someone|nobody|father|mother|worker|surgeon|pilot|thief|scientist|city|elephant|[a-z]+(er|or|ist|ian)s?)\b", low): n.append('no person or "you"')
    if re.search(r"\b(is|are|was|were) (a|an|the) (type|kind|form|process|term|place|city|country)\b", low): n.append('a definition')
    if len(lines) > 1 and re.match(r"(this is|his name|her name|born|in \d{4})", lines[1].strip().lower()): n.append('line 2 is biography: start the answer ("because", "so", "here\'s how")')
    print('hook line: ' + (f'"{a[:80]}" ' if len(a) < 90 else '') + ('good shape' if not n else '! ' + '; '.join(n) + ' (a note: the person\'s words stay; offer 3 hook lines)'))


def new(name, script):
    dst = ROOT / 'reels' / name
    if dst.exists(): sys.exit(f'{dst} exists')
    shutil.copytree(ENGINE, dst, ignore=shutil.ignore_patterns('node_modules', 'people', 'stills*', '*.mp4', 'audio', '*.bak'))
    nm = dst / 'node_modules'
    if os.name == 'nt': subprocess.run(['cmd', '/c', 'mklink', '/J', str(nm), str(KIT / 'node_modules')], capture_output=True)
    else: nm.symlink_to(KIT / 'node_modules')
    pp, src = dst / 'people', ENGINE.parent / 'people'               # the realistic cast (people/<name>.glb), linked, not copied
    if src.exists():
        if os.name == 'nt': subprocess.run(['cmd', '/c', 'mklink', '/J', str(pp), str(src)], capture_output=True)
        else: pp.symlink_to(src)
    (dst / 'audio').mkdir(exist_ok=True)
    if '--aspect' in sys.argv and sys.argv[sys.argv.index('--aspect') + 1] in ('16:9', 'landscape'): (dst / 'src' / 'size.js').write_text(SIZE16, encoding='utf-8')
    text = Path(script).read_text(encoding='utf-8')
    lines = [re.sub(r'\*\*|__', '', l).strip() for l in text.splitlines()]
    S = [l for l in lines if l]
    json.dump(S, open(dst / 'script.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'reels/{name}: {len(S)} sentences, {sum(len(s.split()) for s in S)} words (about {sum(len(s.split()) for s in S) / 2.6:.0f} s)')
    hookline(json.load(open(dst / 'script.json', encoding='utf-8')))


def voice(args):
    out = run([sys.executable, str(KIT / 'tts_gemini.py'), *args, *(['--long'] if LANDSCAPE() and '--long' not in args else [])])
    print(out.strip().splitlines()[-1])
    run([str(VPY), str(KIT / 'words.py'), 'audio/vo.wav', 'script.json'])
    out = run([sys.executable, str(KIT / 'retime.py')])
    print(' | '.join(l for l in out.splitlines() if l.startswith(('sentences', 'warped', 'trimmed'))))


DOCW = r'\b(book|letters?|map|maps|bonds?|certificates?|newspapers?|printed|wrote|written|signed|documents?|photos?|photographs?|portrait|reports?|court|records?|trial|advert\w*|pamphlet|guide|engraving|footage|archive)\b'
MONW = r'(\bpaid\b|\binvest\w*|\bsold\b|\bcompany\b|\bbank\b|\bmoney\b|£|\$|\bmillion|\bbillion|\bprofit|\bnetwork|\bconnected|\bworked for|\bloan|\bshares?\b|\bstock\b)'

STOP = set('A An And As At But By For From He Her His How I If In It Its Just No Not Now Of On One Or She So That The Their Then There These They This To We What When Where Which Who Why With You Yet'.split())


def plan_doc():
    """landscape: a first draft of the whole documentary edit from the voice timing. Sentences become 4.5-8 s shots; a shot is
    archive (dates, documents, people's names), diagram (money and structure) or Blender (people, places). Writes src/shots.js
    (every shot a stand-in, so it renders), blender/shots.py (one-line shots), and plan.md (one line per shot with search words)."""
    L = json.load(open('audio/lines.json', encoding='utf-8')); end = L[-1]['start'] + L[-1]['dur'] + 0.6
    G, cur = [], None
    for l in L:
        if cur and (l['start'] - cur['start'] < 4.5 or len(cur['text']) < 25): cur['text'] += ' ' + l['text']; continue
        cur = {'start': max(0.0, round(l['start'] - (0.12 if G else 0), 2)), 'text': l['text']}; G.append(cur)
    for k, g in enumerate(G): g['end'] = G[k + 1]['start'] if k + 1 < len(G) else round(end, 2)
    js, py, md = [], [], ['# Draft plan (review every line: restage, merge, split). kind | time | search words | sentence']
    for k, g in enumerate(G, 1):
        t = g['text']; years = re.findall(r'\b1[0-9]{3}s?\b|\b20[0-2][0-9]\b', t); names = [w for w in re.findall(r'\b[A-Z][A-Za-z]+(?:\s[A-Z][A-Za-z]+)*', t) if w.split()[0] not in STOP]
        kind = 'diagram' if re.search(MONW, t, re.I) else 'archive' if (years or re.search(DOCW, t, re.I)) else 'blender'
        words = ' '.join(dict.fromkeys(names + years))[:60]; sid = f's{k}'
        js.append(f"  {{ start: {g['start']}, end: {g['end']}, blender: '{sid}', build: blenderSlot }},   // {kind.upper()}: {t[:90]}")
        if kind == 'blender': py.append(f"    shot('{sid}', {g['start']}, {g['end']}, set='study', who=(), cam='wide', sound=None),   # {t[:80]}")
        md.append(f"{sid:4} {kind:8} {g['start']:6.1f}-{g['end']:6.1f} | {words or '-':30} | {t[:100]}")
    Path('src/shots.js').write_text(f"""import {{ loadArchive, archive, blenderSlot }} from './archive.js';
import {{ diagram }} from './diagram.js';
// DRAFT from reel.py plan: every shot is a stand-in. ARCHIVE shots -> archive(...) with files found by archive.py; DIAGRAM shots -> diagram(...);
// the rest are Blender shots (blender/shots.py). Merge or split shots freely; keep start/end matching the voice.
const ARC = await loadArchive([]);
export const DURATION = {round(end, 2)};
export const CAPTIONS = [];
export const FADES = [];
export const TAGS = [];
export const SHOTS = [
{chr(10).join(js)}
];
""", encoding='utf-8')
    Path('blender/shots.py').write_text('from sets import shot\n# DRAFT from reel.py plan: one line per Blender shot (sets.py: set, who, pose, cam, sound, papers).\nSHOTS = [\n' + '\n'.join(py) + '\n]\n', encoding='utf-8')
    Path('plan.md').write_text(chr(10).join(md) + chr(10), encoding='utf-8')
    c = {k: sum(1 for x in md if f' {k} ' in x) for k in ('archive', 'diagram', 'blender')}
    print(f"plan.md: {len(G)} shots ({c['archive']} archive, {c['diagram']} diagram, {c['blender']} Blender), avg {end / max(1, len(G)):.1f} s; src/shots.js + blender/shots.py drafted")


def sheet():
    """one small contact sheet of every shot (three.js and Blender) at its middle: stills/sheet_all.jpg (the one picture per round)."""
    src = Path('src/shots.js').read_text(encoding='utf-8')
    heads = [(float(a), float(b), m) for a, b, m in re.findall(r"\{\s*start:\s*([\d.]+),\s*end:\s*([\d.]+)(.{0,80})", src)]
    three = [round((a + b) / 2, 2) for a, b, m in heads if 'blender' not in m]
    if three:
        shutil.rmtree('stills', ignore_errors=True); run(['node', 'render.mjs', 'stills', ','.join(map(str, three)), 'stills'])
    if Path('blender/shots.py').exists() and any('blender' in m for *_, m in heads): blender(['--stills'])
    from PIL import Image, ImageDraw
    tiles = []
    for a, b, m in heads:
        bid = re.search(r"blender:\s*'([\w-]+)'", m)
        f = Path(f'blender/stills/{bid.group(1)}.jpg') if bid else Path(f'stills/t_{(a + b) / 2:.2f}.png')
        im = Image.open(f).convert('RGB').resize((320, 180)) if f.exists() else Image.new('RGB', (320, 180), (40, 0, 0))
        ImageDraw.Draw(im).text((6, 4), f"{bid.group(1) if bid else ''} {a:.1f}s", fill=(255, 255, 0)); tiles.append(im)
    cols = 6; S = Image.new('RGB', (cols * 320, ((len(tiles) + cols - 1) // cols) * 180))
    for k, im in enumerate(tiles): S.paste(im, ((k % cols) * 320, (k // cols) * 180))
    Path('stills').mkdir(exist_ok=True); S.save('stills/sheet_all.jpg', quality=80); print(f'stills/sheet_all.jpg: {len(tiles)} shots')


def plan():
    L = json.load(open('audio/lines.json', encoding='utf-8'))
    end = L[-1]['start'] + L[-1]['dur'] + 0.6
    cuts = [0.0] + [round(l['start'] - 0.12, 2) for l in L[1:]]
    fn = []
    for i, l in enumerate(L):
        if i == 0:
            fn.append(f'''// ============ 1: {l["text"]} (THE HOOK: cold open, see SKILL.md "The hook") ============
// The hero (the person the whole video follows) is already IN the strangest moment of this sentence at t=0: doing it or
// suffering it, face and hands close, moving from frame 1. Never an empty object, a studio, a wide place or a title.
function s1({{ makeStage }}) {{
  const scene = stage(makeStage, 8); studioFloor(scene, 'teal');   // TODO the real place of sentence 1 (not a studio)
  const hero = makePerson(CAST.ken, {{ face: 'shock' }}); scene.add(hero.root);   // TODO the hero: the same person every time
  const subject = new THREE.Group(); scene.add(subject);   // TODO the key object of sentence 1, touching or hitting the hero
  const c = cam(32);
  return {{ scene, camera: c, update(t) {{
    // TODO the action, already happening at t=0 (a new face and pose every ~0.9 s, each entry repeats its pose)
    hero.act(t, [[0, 'shock', POSES.shockHands], [0.9, 'scared', POSES.cower], [1.8, 'surprised', POSES.point]], {{ idle: false }});
    const m = moves.reframe(t, {{ target: hero.face, every: 0.9, angles: [
      {{ dir: [0.3, 0.1, 1], dist: 1.1 }}, {{ dir: [-0.8, 0.3, 0.6], dist: 2.4, target: [0, 1.2, 0] }}, {{ dir: [0.2, 0.5, 1], dist: 0.8 }}] }}); move(c, m);
    return {{ dof: m.dof }};
  }} }};
}}''')
        elif i == len(L) - 1:
            fn.append(f'''// ============ {i + 1}: {l["text"]} (THE PAYOFF: a punchline image, then back to the hook's subject and framing so the replay loops) ============
function s{i + 1}({{ makeStage }}) {{
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO the payoff, ending on the hook's hero and framing
  const c = cam(36);
  return {{ scene, camera: c, update(t, T) {{
    move(c, moves.drift(t, {{ pos: [0, 1.6, 5], look: [0, 1.2, 0] }}));
    return {{}};
  }} }};
}}''')
        else:
            fn.append(f'''// ============ {i + 1}: {l["text"]} ============
function s{i + 1}({{ makeStage }}) {{
  const scene = stage(makeStage, 10); studioFloor(scene, 'teal');   // TODO place, cast, props
  const c = cam(36);
  return {{ scene, camera: c, update(t, T) {{
    move(c, moves.drift(t, {{ pos: [0, 1.6, 5], look: [0, 1.2, 0] }}));
    return {{}};
  }} }};
}}''')
    shots = ',\n'.join(f"  {{ start: {cuts[i]:.2f}, end: {('DURATION + 1' if i == len(L) - 1 else f'{cuts[i + 1]:.2f}')}, build: lit(s{i + 1}, 'teal'){', hook: true' if i == 0 else ''}{', loop: true' if i == len(L) - 1 and i > 0 else ''} }}" for i in range(len(L)))
    src = f'''import * as THREE from 'three';
import {{ V, cam, place, shake, kf, range, easeOut, easeInOut, clamp, moves, move, frameOn, HOOK_ANGLES }} from './anim.js';
import {{ LOOKS, lit, stage, studioFloor, hill }} from './lib.js';
import {{ makeStick, POSES, walkPose }} from './stick.js';
import {{ loadPeople, makePerson }} from './person.js';
import {{ actor, ACTS }} from './perform.js';
import {{ follow }} from './operator.js';      // a camera that lags and settles like an operator: follow(c, t, tt => ({{ pos, look }}), {{ rig: 'handheld' }})
import {{ loadWorld, useSky }} from './world.js';      // real sky light and scanned surfaces (API.md "Real light and surfaces")
import {{ loadMotions, mocap }} from './mocap.js';   // real recorded body motion: m = mocap(p, MO), then m.pose('Walk_Loop', t) after p.play (API.md "Motion capture")
import {{ take, TOOLS }} from './grips.js';      // things held in a hand: take(s, 'r', 'mug'), then armR: {{ tip: V(...) }} in a beat
import {{ depthSun, shaft }} from './soft.js';
import {{ lampLight, windowLight, haze }} from './light.js';      // film light on faces is automatic; looks: warmRoom coldRoom tense nightRoom candle office hospital sunny overcast snowDay storm2 sunset moon
import {{ makeHand }} from './hands.js';
import {{ accessorize }} from './accessories.js';
import {{ dressRoom, dressDesk, dressOutdoor, extras, dust, embers, smoke, birds }} from './dressing.js';
import {{ WORDS }} from './words.js';

// the realistic cast (only the people this video uses): organizer anna maya ken joe walt kid
const CAST = await loadPeople('ken');   // TODO the people in this video
const MO = await loadMotions();         // 45 mocap clips; every person's body moves with these
// {json.load(open('script.json', encoding='utf-8'))[0]}
export const CAPTIONS = [];
export const DURATION = {end:.2f};
export const FADES = [];

{chr(10).join(fn)}

export const SHOTS = [
{shots},
];
'''
    if Path('src/shots.js').exists() and 'TODO' not in Path('src/shots.js').read_text(encoding='utf-8') and '--force' not in sys.argv:
        Path('src/shots.example.js').write_bytes(Path('src/shots.js').read_bytes())
    Path('src/shots.js').write_text(src, encoding='utf-8')
    run([sys.executable, str(KIT / 'retime.py')])                    # captions and duration into the scaffold
    if not Path('audio/cues.json').exists():                          # a starter sound: a soft whoosh on each cut, a quiet music bed per sentence
        chords = [[38, 45, 50], [41, 48, 53], [43, 50, 55], [36, 43, 48]]
        C = {'dur': round(end + 0.6, 2), 'levels': {'music': 0.18, 'sfx': 0.38},
             'sfx': [[round(c - 0.22, 2), 'whoosh', [0.36], 0.18] for c in cuts[1:]],
             'music': [[round(cuts[i], 2), 'strings', [chords[i % 4], round((cuts[i + 1] if i + 1 < len(cuts) else end) - cuts[i] + 0.4, 2), 0.35], 1] for i in range(len(cuts))]}
        json.dump(C, open('audio/cues.json', 'w'), separators=(',', ':'))
    print(f'src/shots.js: {len(L)} shots scaffolded ({end:.1f} s); fill each TODO')


RISKY = ['sex', 'sexual', 'sexy', 'brothel', 'prostitut', 'porn', 'nude', 'naked', 'erotic', 'orgy', 'rape', 'suicide', 'self-harm',
         'drug', 'cocaine', 'heroin', 'gore', 'dead body', 'corpse', 'beheaded', 'torture', 'nsfw', 'onlyfans', 'kill yourself']
def title(t):
    """Check a title against what top 3D Shorts do: 4-9 words, Title Case, one emoji at the end, no hashtags, a question
    (Why/How/What If) or a person/story, and no words that get a Short age-restricted or held back."""
    import unicodedata
    t = t.replace('️', '').replace('‍', '').strip()
    emo = [ch for ch in t if unicodedata.category(ch) == 'So' or ord(ch) > 0x1F000]
    words = re.findall(r"[A-Za-z0-9'’,.-]+", t)
    bad = []
    if not 4 <= len(words) <= 9: bad.append(f'{len(words)} words (top Shorts use 4-9)')
    if len(emo) != 1 or not t.rstrip().endswith(tuple(emo[-1:] or ['x'])): bad.append('one emoji, at the end')
    if '#' in t: bad.append('no hashtags in the title')
    small = {'a', 'an', 'the', 'of', 'in', 'on', 'to', 'and', 'or', 'for', 'at', 'by', 'vs'}
    lower = [w for k, w in enumerate(words) if w[0].islower() and (k == 0 or w.lower() not in small)]
    if lower: bad.append('Title Case: ' + ', '.join(lower))
    low = t.lower(); risky = [r for r in RISKY if r in low]
    if risky: bad.append('risky words (age gate, less reach): ' + ', '.join(risky))
    hooky = re.match(r"(why|how|what if|what happens|the (man|woman|boy|girl|people)|he |she |they |this |[A-Z][a-z]+s? (who|that|didn|did|can|could|was|were))", t, re.I)
    if not hooky: bad.append('lead with a question (Why/How/What If) or a person (He/The Man Who/Pharaohs...)')
    print('title ok' if not bad else 'title: ' + '; '.join(bad))


def check():
    out = run(['node', 'render.mjs', 'check', 'auto', 'check.txt'])
    keep = [l for l in out.splitlines() if '!' in l or l.startswith(('hook', 'transitions', 'pageerror', '[pageerror')) or 'frames checked' in l or 'note:' in l]
    import re      # the same problem at several moments of a shot becomes one line
    bad, seen = [], {}
    for l in (l for l in keep if '!' in l):
        k = re.sub(r' t=[\d.]+', '', re.sub(r'\d+%|\(0\.\d+\)|\d+ cm', '#', l))
        if k in seen: seen[k][1] += 1
        else: seen[k] = [l, 1]
    bad = [l + (f' (x{n})' if n > 1 else '') for l, n in seen.values()]
    print('\n'.join(([*bad[:14], f'  ... {len(bad) - 14} more in check.txt'] if len(bad) > 14 else bad) + [l for l in keep if '!' not in l]))


def stills(arg='auto'):
    if arg == 'auto':
        spans = re.findall(r'\{ start: ([\d.]+), end: ([\w.+ ]+?),', Path('src/shots.js').read_text(encoding='utf-8'))
        dur = float(re.search(r'DURATION = ([\d.]+)', Path('src/shots.js').read_text(encoding='utf-8')).group(1))
        ts = [round((float(a) + (dur if 'DURATION' in b else float(b))) / 2, 2) for a, b in spans]
        arg = ','.join(map(str, ts))
    d = Path('stills'); shutil.rmtree(d, ignore_errors=True)
    run(['node', 'render.mjs', 'stills', arg, 'stills'])
    n = len(arg.split(',')); cols = 7 if n > 12 else 6 if n > 6 else max(1, n)
    run([sys.executable, 'sheet.py', 'stills', 'stills/sheet.jpg', str(cols), str(170 if n > 12 else 200)])
    print(f'stills/sheet.jpg ({n} frames)')


def sound():
    if LANDSCAPE():      # documentaries: beds and moments placed from the edit (docsound.py), on top of the hand-placed cues
        print(run([sys.executable, 'docsound.py']).strip().splitlines()[-1])
        out = run([str(VPY), 'sound.py', 'audio/cues.full.json'])
    else: out = run([str(VPY), 'sound.py'])
    print('audio/mix.wav', out.strip().splitlines()[-1][:60])


BLENDER = next((str(p) for p in [Path(r'C:/Program Files/Blender Foundation/Blender 5.0/blender.exe'), *sorted(Path(r'C:/Program Files/Blender Foundation').glob('Blender */blender.exe'), reverse=True)] if p.exists()), 'blender')


def blender(args):
    """landscape documentaries: render the realistic shots in blender/shots.py (people, rooms) with EEVEE; reel.py render splices them in."""
    if not Path('blender/shots.py').exists(): sys.exit('no blender/shots.py in this reel')
    r = subprocess.run([BLENDER, '-b', '-noaudio', '--python', 'blender/run.py', '--', *args], capture_output=True, text=True, encoding='utf-8', errors='replace')
    keep = [l for l in (r.stdout + r.stderr).splitlines() if l.startswith(('SHOT', 'STILLS', 'DONE', 'Traceback', 'RuntimeError')) or 'Error:' in l]
    print(' | '.join(keep[-12:]) or (r.stdout + r.stderr)[-800:])


def splice(src='silent.mp4'):
    """drops the rendered Blender shots (blender/shots.json) into the three.js edit at their times; returns the file to finish."""
    f = Path('blender/shots.json')
    if not f.exists(): return src
    segs = [v for v in json.load(open(f)).values() if Path(v['seg']).exists()]
    if not segs: return src
    W, H = (1280, 720) if LANDSCAPE() else (720, 1280); ins, fl, last = ['-i', src], [], '0:v'
    for k, v in enumerate(segs, 1):
        ins += ['-i', v['seg']]
        fl.append(f"[{k}:v]scale={W}:{H},setpts=PTS-STARTPTS+{v['start']}/TB[b{k}]")
        fl.append(f"[{last}][b{k}]overlay=enable='between(t,{v['start']},{v['end'] - 0.001})':eof_action=pass[v{k}]"); last = f'v{k}'
    run(['ffmpeg', '-y', '-v', 'error', *ins, '-filter_complex', ';'.join(fl), '-map', f'[{last}]', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', 'silent_full.mp4'])
    print(f'spliced {len(segs)} Blender shot(s) into the edit')
    return 'silent_full.mp4'


def tags(src):
    """landscape: the location / date labels (src/shots.js: export const TAGS = [[start, end, 'October 1822', 'London'], ...]) as a white
    label at the lower left, faded in and out, over every kind of shot; returns the file to finish."""
    m = re.search(r'export const TAGS\s*=\s*(\[.*?\]);', Path('src/shots.js').read_text(encoding='utf-8'), re.S)
    if not m: return src
    T = json.loads(re.sub(r"'", '"', re.sub(r',\s*\]', ']', m.group(1))))
    if not T: return src
    from PIL import Image, ImageDraw, ImageFont
    W, H = (1280, 720) if LANDSCAPE() else (720, 1280); Path('audio/tags').mkdir(parents=True, exist_ok=True)
    F = lambda b, sz: ImageFont.truetype(f'C:/Windows/Fonts/{"arialbd" if b else "arial"}.ttf', sz) if os.name == 'nt' else ImageFont.load_default()
    ins, fl, last = ['-i', src], [], '0:v'
    for k, (a, b, top, *rest) in enumerate(T, 1):
        sub = rest[0] if rest else ''; f1, f2 = F(True, 30), F(False, 20); d = ImageDraw.Draw(Image.new('RGBA', (1, 1)))
        w = int(max(d.textlength(top, font=f1), d.textlength(sub, font=f2)) + 36); h = 54 + (30 if sub else 0)
        im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); g = ImageDraw.Draw(im); g.rectangle([0, 0, w - 1, h - 1], fill=(246, 244, 238, 235))
        g.rectangle([0, 0, 5, h - 1], fill=(20, 20, 20, 255)); g.text((18, 9), top, font=f1, fill=(15, 15, 15, 255))
        if sub: g.text((18, 50), sub, font=f2, fill=(60, 60, 60, 255))
        png = f'audio/tags/tag{k}.png'; im.save(png); dur = b - a
        ins += ['-loop', '1', '-t', f'{dur:.2f}', '-i', png]
        fl.append(f"[{k}:v]format=rgba,fade=in:st=0:d=0.35:alpha=1,fade=out:st={max(0, dur - 0.4):.2f}:d=0.4:alpha=1,setpts=PTS-STARTPTS+{a}/TB[t{k}]")
        fl.append(f"[{last}][t{k}]overlay=x=48:y={H - h - 60}:eof_action=pass[u{k}]"); last = f'u{k}'
    run(['ffmpeg', '-y', '-v', 'error', *ins, '-filter_complex', ';'.join(fl), '-map', f'[{last}]', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', 'silent_tags.mp4'])
    print(f'{len(T)} location tag(s)'); return 'silent_tags.mp4'


def render(draft=False):
    name = Path.cwd().name
    env = dict(ENV, MB='1' if draft else ENV.get('MB', '6'))
    run(['node', 'render.mjs', 'video', 'silent.mp4', '24' if LANDSCAPE() else '30'], env=env)      # landscape: 24 fps like the Blender shots
    edit = tags(splice('silent.mp4'))
    run(['ffmpeg', '-y', '-v', 'error', '-i', edit, '-i', 'audio/mix.wav', '-map', '0:v', '-map', '1:a', '-vf', ('scale=1920:1080' if LANDSCAPE() else 'scale=1080:1920') + ':flags=lanczos', '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p',
         '-af', 'apad,loudnorm=I=-14:TP=-1.5,alimiter=limit=0.84:level=false', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', f'{name}.mp4'])
    o = run(['ffmpeg', '-i', f'{name}.mp4', '-af', 'ebur128=peak=true', '-f', 'null', '-'])
    I = re.findall(r'I:\s+(-?[\d.]+) LUFS', o); P = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', o)
    d = run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{name}.mp4']).strip()
    print(f'{name}.mp4 {float(d):.1f} s, {I[-1] if I else "?"} LUFS, peak {P[-1] if P else "?"} dBFS{" (draft, no blur)" if draft else ""}')


if __name__ == '__main__':
    a = sys.argv[1:]
    if not a: print(__doc__); sys.exit()
    cmd = a[0]
    if cmd == 'new': new(a[1], a[2])
    elif cmd == 'voice': voice(a[1:])
    elif cmd == 'plan': plan_doc() if LANDSCAPE() else plan()
    elif cmd == 'sheet': sheet()
    elif cmd == 'check': check()
    elif cmd == 'title': title(' '.join(a[1:]))
    elif cmd == 'stills': stills(a[1] if len(a) > 1 else 'auto')
    elif cmd == 'sound': sound()
    elif cmd == 'render': render('--draft' in a)
    elif cmd == 'blender': blender(a[1:])
    else: print(__doc__)
