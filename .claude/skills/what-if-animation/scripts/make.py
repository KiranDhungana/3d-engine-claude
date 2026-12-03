"""Long-form conductor (modelled on stickman-studio's make.mjs): the same tools in order, stopping at the two gates.
Run from the studio folder (what-if-studio). <slug> = the episode's folder name in src/episodes/.

  python <skill>/scripts/make.py new <slug> <script.txt>     your script in, words kept exactly (## lines = chapters)
  python <skill>/scripts/make.py draft <slug>                a first-draft ledger, one shot per sentence
      -> Claude reviews and stages every shot in episode.json "shots" (references/ledger.md)
  python <skill>/scripts/make.py plan <slug>                 checks the ledger, scene plan + estimate  -> GATE 1
  python <skill>/scripts/make.py voice <slug> --plan-ok      Gemini voice + Whisper timings (paid: a few cents)
  python <skill>/scripts/make.py build <slug>                cuts, cues, sound, type check, QA sheets per minute
  python <skill>/scripts/make.py preview <slug> [--seconds 20]  a short draft with sound              -> GATE 2
  python <skill>/scripts/make.py final <slug> --approved "what the person approved"   full render + master
  python <skill>/scripts/make.py status <slug>               what is done and the next step
  python <skill>/scripts/make.py review <slug> [--video f.mp4]  measured review: dead beats, cuts, pacing, loudest moment
"""
import json, subprocess, sys, time

from wi import PRICES, SKILL_DIR, STUDIO, ep_dir, load_episode, load_json, out_dir, save_json

args = sys.argv[1:]
if len(args) < 2:
    raise SystemExit(__doc__)
cmd, slug, rest = args[0], args[1], args[2:]
opt = lambda k: rest[rest.index(k) + 1] if k in rest else None
S = lambda n: str(SKILL_DIR / 'scripts' / n)
state_p = out_dir(slug) / 'make-state.json'
state = load_json(state_p, {})


def run(*a, node=False):
    c = (['node'] if node else [sys.executable]) + list(a)
    print('>', ' '.join(str(x) for x in c[1:]))
    r = subprocess.run(c, cwd=STUDIO)
    if r.returncode:
        raise SystemExit(f'stopped: {a[0]} failed (fix what it says above, then run this step again)')


def mark(step, **kw):
    state[step] = {'at': time.strftime('%Y-%m-%d %H:%M'), **kw}
    save_json(state_p, state)


def need(step, hint):
    if step not in state:
        raise SystemExit(f'not yet: {hint}')


if cmd == 'new':
    if len(rest) < 1:
        raise SystemExit('make.py new <slug> <script.txt>')
    run(S('fromscript.py'), slug, rest[0], *rest[1:])
    ep = load_episode(slug)
    ep['mode'] = 'long'
    save_json(ep_dir(slug) / 'episode.json', ep)
    mark('new')
    run(S('draft.py'), slug)
    mark('draft')
    print('next: review and stage every drafted shot in episode.json "shots" (references/ledger.md), then: make.py plan ' + slug)

elif cmd == 'draft':
    run(S('draft.py'), slug, *rest)
    mark('draft')

elif cmd == 'plan':
    ep = load_episode(slug)
    run(S('ledger.py'), slug, 'edit')
    ep = load_episode(slug)
    text = ' '.join(b['text'] for b in ep['script'])
    n_words = len(text.split())
    secs = n_words / 2.6
    shots = ep['shots']
    tts = PRICES.get('gemini-3.8-flash-lite-tts', {'input': 0, 'audio': 0})
    voice_usd = secs * 25 * tts['audio'] + len(text) / 4 * tts['input']
    rows = ['| # | Cut on | Set | Camera | Cast (action) | Props / UI |', '|---|---|---|---|---|---|']
    for i, s in enumerate(shots, 1):
        cast = ', '.join(f"{c['who']} ({c.get('act', 'idle')})" for c in s.get('cast', []))
        extra = ', '.join([p['kind'] for p in s.get('props', [])] + [f"{u['kind']}{': ' + str(u['text']) if u.get('text') else ''}" for u in s.get('ui', [])])
        cam = s.get('cam', 'wide') if isinstance(s.get('cam', 'wide'), str) else 'custom'
        rows.append(f"| {i} | {s.get('at', 'start')} | {s['set']} | {cam} | {cast or '-'} | {extra or '-'} |")
    chapters = ep.get('chapters', [])
    md = [f"# Scene plan: {' '.join(ep.get('title', []))}", '',
          f"{n_words} words, about {secs / 60:.1f} min; {len(shots)} shots (about {secs / max(1, len(shots)):.1f} s each); {len(chapters)} chapters.",
          f"Estimate: Gemini voice about ${voice_usd:.2f}; sound and animation free; full render roughly {secs * 30 / 8 / 60:.0f}-{secs * 30 / 3 / 60:.0f} min on this PC.", '']
    if chapters:
        md += ['Chapters: ' + ' | '.join(f"{i + 1}. {c['title']}" for i, c in enumerate(chapters)), '']
    md += rows
    (out_dir(slug) / 'scene-plan.md').write_text('\n'.join(md) + '\n', encoding='utf-8')
    print('\n'.join(md[:5]))
    print(f"scene plan: out/{slug}/scene-plan.md")
    mark('plan', words=n_words, shots=len(shots), voice_usd=round(voice_usd, 3))
    print('GATE 1: show the person the scene plan and this estimate. After their OK: make.py voice ' + slug + ' --plan-ok')

elif cmd == 'voice':
    need('plan', 'run make.py plan first')
    if '--plan-ok' not in rest:
        raise SystemExit('GATE 1: the person must approve the scene plan first; then add --plan-ok')
    run(S('voice.py'), slug, *[a for a in rest if a == '--force'])
    mark('voice')
    print('next: make.py build ' + slug)

elif cmd == 'build':
    need('voice', 'run make.py voice first')
    run(S('ledger.py'), slug, 'edit')
    run(S('plan.py'), slug)
    run(S('ledger.py'), slug)
    run(S('autosfx.py'), slug)
    run(S('sfx.py'), slug)
    r = subprocess.run(['npx.cmd' if sys.platform == 'win32' else 'npx', 'tsc', '--noEmit'], cwd=STUDIO)
    if r.returncode:
        raise SystemExit('stopped: type check failed (see above)')
    run(S('qa.py'), slug, *rest)
    mark('build')
    print(f'next: read the qa notes, open out/{slug}/qa/flagged.jpg and overview-01.jpg (fix the ledger and build again), then make.py preview ' + slug)

elif cmd == 'preview':
    need('build', 'run make.py build first')
    run(S('preview.py'), slug, '--seconds', opt('--seconds') or '20')
    mark('preview')
    print(f'GATE 2: show the person out/{slug}/{slug}-preview.mp4 (the phone sheets in out/{slug}/review/ are for them too). After they approve: make.py final {slug} --approved "..."')

elif cmd == 'final':
    need('preview', 'run make.py preview first and get it approved')
    note = opt('--approved')
    if not note:
        raise SystemExit('GATE 2: add --approved "what the person approved" (only after they said yes to the preview)')
    run(S('master.py'), slug, *[a for a in rest if a.startswith('--concurrency')] + ([opt('--concurrency')] if opt('--concurrency') else []))
    mark('final', approved=note)
    final = out_dir(slug) / f'{slug}-final.mp4'
    if final.exists():
        run(S('review.py'), slug, '--video', str(final))  # measured on the delivered file: tell the person what it found
    print(f'done: out/{slug}/{slug}-final.mp4')

elif cmd == 'review':
    v = opt('--video')
    run(S('review.py'), slug, *(['--video', v] if v else []))

elif cmd == 'status':
    order = ['new', 'draft', 'plan', 'voice', 'build', 'preview', 'final']
    nxt = {'new': 'make.py draft', 'draft': 'review and stage every drafted shot, then make.py plan', 'plan': 'GATE 1 approval, then make.py voice --plan-ok', 'voice': 'make.py build',
           'build': 'fix the qa notes (flagged.jpg), then make.py preview', 'preview': 'GATE 2 approval, then make.py final --approved "..."', 'final': 'finished'}
    done = [s for s in order if s in state]
    for s in order:
        print(f"  {'x' if s in state else ' '} {s:8s} {state.get(s, {}).get('at', '')}")
    print('next: ' + (nxt[done[-1]] if done else 'make.py new <slug> <script.txt>'))
else:
    raise SystemExit(__doc__)
