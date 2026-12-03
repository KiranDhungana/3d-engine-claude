---
name: what-if-animation
description: Make a "What If" animated episode from one topic line ("What if you could rewind 10 seconds?"), in the dusk-lit stick-figure style of the What If channels that broke out on YouTube in October 2026. Writes the script on the seven-beat What If formula, voices it with Google Gemini TTS, lays out a shot list at the genre's pace, renders a storyboard of stills and self-checks it before animating, animates every frame in code (Remotion and SVG, with an original cast on one rig, rooms in perspective and light from lamps and windows), picks and syncs the sound from local libraries, and masters a finished 15-25 s episode to -14 LUFS. Use when someone asks for a What If episode, animation or cartoon, "make a what if video about X", a stick-figure explainer in this style, or to run the free What If skill.
---

# What If animation

One topic line in, a finished 15-25 second episode out. Every frame is SVG that Claude writes (rendered by
Remotion); the voice comes from Google Gemini TTS (this install) and the sound from local sound files. Two examples ship in `studio/src/episodes/`, both ready to
render: `rewind` ("What if you could rewind 10 seconds?", the proof clip: shots played backwards as the power) and
`copy-paste` ("What if you could copy and paste anything?", the skill's first full run: a new kitchen set, a
schematic for the science beat, a cliffhanger blackout). Read the one closest to your topic before you start.

| File | What's in it |
|---|---|
| `references/formula.md` | The seven-beat What If formula, the 15-25 s shape, script rules, choosing a topic |
| `references/look.md` | The measured look, pace, shot vocabulary, and the storyboard and motion checklists |
| `references/kit.md` | The building blocks: engine, cast, sets, room kit, light, UI, looks, and how to add each |
| `references/sound.md` | Writing sound events, prompts, levels, costs |
| `references/traps.md` | Everything that cost time on the two example episodes |
| `references/ledger.md` | Long-form mode: the shot ledger, make.py, chapters, automatic sound |
| `studio/` | The Remotion project: copy it once, then every episode lives in it |
| `scripts/` | voice, plan, stills, board, sfx, mixcheck, motiongrid, master (Python 3.9+ and Node) |

## Rules

- **Original characters only.** Pip (the hero, look B) and Mo (his friend) are ours, and so are the sister, mum and
  the suit on the rig. Never a channel's own hero, and nothing that resembles a famous cartoon character: check every
  new look on the cast sheet (Mo's first hat was dropped for drifting toward one).
- **Original stories.** The formula is shared; the episode isn't anyone else's. Don't remake a channel's title.
- **Never claim the viral channels are made with Claude** or any other tool. Nobody has said how they're made.
- **This install uses local or Google voices, not ElevenLabs.** `what-if-studio/voice.json` picks the engine: Kokoro
  (free, local, the default: a narrator plus a voice per character for `[mo] line` dialogue) or Gemini TTS
  (`gemini-3.8-flash-lite-tts`, voice `Bodi`) with word timings from local Whisper; sound effects and music are chosen from local files
  (`sfx.py --list`), never generated. Ignore any ElevenLabs instructions in `references/`.
- **Keys by name only.** `GEMINI_API_KEY` (or `GOOGLE_API_KEY`), from the environment or a `.env`
  above the studio. Never print, paste or hardcode a key.
- **Report the cost** of every run: `voice.py` logs the Gemini cost in US dollars to `out/<slug>/costs.json` and
  `master.py` totals it in `report.json` (`google_cost_usd`). Sound costs nothing. Say the number when you hand the
  episode over (a 60-word voice is roughly a few US cents).
- **Storyboard before animation.** No video render until the stills pass the self-check (step 5) and, when the person
  is in the loop, they've seen the board.
- **Every fact is real.** A number in the script is worked out and sourced in the episode's `science` field first.

## Setup (once per machine)

Needs Node 18+, ffmpeg and ffprobe on the PATH, Python 3.9+ with `numpy`, `Pillow` and `openai-whisper`, and a Gemini key (`GEMINI_API_KEY`).

```bash
cp -r <skill>/studio ./what-if-studio && cd what-if-studio && npm install
```

Everything below runs from that studio folder; `<skill>` is this skill's folder. To work offline or in your own
brand face, put a display font in `public/fonts/` and set `titleFont` in `src/studio.config.ts` (the default title
face, Bricolage Grotesque, and the UI faces load from Google Fonts at render time). To update an existing studio to
a newer engine, copy `<skill>/studio/src/engine` over its `src/engine`.

## The pipeline

Work through the steps in order. Each ends on something you look at before the next.

### 1. Script

Read `references/formula.md`. Search YouTube for the premise first: if a What If channel already has that exact
episode, change the power or the rule. From the topic line, decide the power's word, its rule, three escalating
demos and the turn (one real fact with a number). Write `src/episodes/<slug>/episode.json` with `id` (PascalCase,
the composition name), `slug`, `topic`, `title` (two lines), `script` (one entry per beat) and `science` (each fact:
the claim, the working, the source). 45 to 65 words. Read it aloud at pace: every line must be a picture.

### 2. Voice

```bash
python <skill>/scripts/voice.py <slug>
```

One Gemini TTS take (voice and an optional `style` direction set in `episode.json` "voice"), word timings from Whisper matched back to the script, then the pauses
cut to the genre's pace: `public/<slug>/voice.wav` and `src/episodes/<slug>/words.json`. Check the length (15-25 s)
and the word times it prints. Retune pauses with `gaps` in `episode.json` and re-run: the take is cached, so that's free. Change a word
and it calls the API again.

### 3. Shot list

Design one shot per picture in the script (usually 9 to 14), varying the size and angle every cut (wide, insert,
medium, close-up, over the shoulder, high, low; see `references/look.md`). Add to `episode.json`:

- `shots`: `{ "id": "S1", "size": "medium", "set": "kitchen", "key": 14, "note": "what we see" }` (`key` is the
  frame of the shot's own clock the storyboard shows)
- `edit`: `{ "shot": "S1", "at": "cookie" }` per cut, cued on the word it lands on (`plan.py` lists the cue forms;
  `reverse`, `from`, `to` and `look` for powers that bend a shot's clock)
- `fx`: one-frame flashes and shakes, `{ "at": "S3+2", "kind": "flash" }`

```bash
python <skill>/scripts/plan.py <slug>
```

It writes `timeline.json` and `out/<slug>/shotlist.md` and prints the pace. Aim for 27+ cuts a minute in the
opening and no static shot over about 3 s; fix what it flags before drawing anything.

### 4. Storyboard

Read `references/kit.md` for the building blocks. Write `src/episodes/<slug>/shots.tsx`, one component per shot,
each a pure function of its clock `t` (copy the patterns in the two examples' `shots.tsx`), and `index.tsx` (the
episode and its power look), then add the episode to `src/episodes/index.ts`. At this step each shot only needs to
be right at its `key` frame. When a topic needs a place the library lacks, build it with the room kit and add it to
`src/engine/sets/` (and to the skill's copy) so the next episode has it, as the copy-paste run did with the kitchen
and the schematic. A new character or costume: add the look, then check it on the cast sheet
(`npx remotion still src/index.ts Cast out/cast.png`).

```bash
npx tsc --noEmit
node <skill>/scripts/stills.mjs <slug>
python <skill>/scripts/board.py <slug>
```

`out/<slug>/storyboard.jpg`: one captioned still per shot.

### 5. Self-check the stills

Look at the storyboard, then open every still in `out/<slug>/board/` at full size, and run the storyboard checklist
in `references/look.md` honestly, shot by shot. Write down what fails, fix it, re-render just those shots
(`stills.mjs <slug> S3 S7`), rebuild the sheet and look again. Repeat until it passes. Check `references/traps.md`
for the failure you're seeing before inventing a fix. If the person is in the loop, show them the board now and
take their notes before animating.

### 6. Animate

Bring each shot to life from its key pose: `poseAt` keys with anticipation, holds and overshoot, `faceAt` for
expressions, camera moves with `kf`, the power's look, the `fx`. Then render a draft and check the motion:

```bash
python <skill>/scripts/master.py <slug>
python <skill>/scripts/motiongrid.py <slug> S2 S5
node <skill>/scripts/stills.mjs <slug> --frames 120 240
```

Read the grids like a flipbook against the motion checklist in `references/look.md`; fix and re-render until it
reads.

### 7. Sound

Read `references/sound.md`. Add `sound` to `episode.json`: the clips (a search text for a local file, optionally with a length), one event per visible
action cued to its shot, ambiences per location, the music bed and the levels. List what exists (`sfx.py --list whoosh`),
then mix:

```bash
python <skill>/scripts/sfx.py <slug> --dry
python <skill>/scripts/sfx.py <slug>
```

It prints which file each clip uses and sets the stem volumes in `timeline.json`. Then check that every word stays clear:

```bash
python <skill>/scripts/mixcheck.py <slug>
```

It lists the moments, while a word is being spoken, where effects or music come within 3 dB of the voice. A hit that
illustrates a word lands in the pause just after it, never on it; a bed (a hum, a drone) under a key line comes down;
if most of the stem crowds the voice, lower `sfx_lu`. Re-run sfx.py and the check until only deliberate overlaps
remain (a title boom, a turn).

### 8. Master and hand over

```bash
python <skill>/scripts/master.py <slug>
```

Renders, brings the mix to -14 LUFS with peaks under -1 dBTP, and writes `out/<slug>/report.json` (length, loudness,
pace, credits). Watch the final file once through with sound. Hand over `out/<slug>/<slug>-final.mp4` and
`out/<slug>/storyboard.jpg`, with the length, the Gemini cost in dollars, and anything you'd still improve.

## Script mode: the person brings their own script

Use this when the person gives you a script (pasted, or in `MY-SCRIPT.txt`, or `MAKE-FROM-MY-SCRIPT.bat` already
ran `fromscript.py`). It replaces step 1; every later step is the same.

- **Their words are sacred.** Keep every word, in order, exactly as written: no rewording, trimming, adding or
  "fixing", in the voice or on screen. `episode.json` has `"verbatim": true`. If something would read better, say so
  as a suggestion and wait; change it only if they say yes.
- **Intake:** `python <skill>/scripts/fromscript.py <slug> <script.txt>` (if the episode doesn't exist yet). It writes
  the draft `episode.json`, `out/<slug>/scene-plan.md` and prints a script check (advice only). Pass any long-script
  or missing-number notes on to the person in one or two lines.
- **Facts:** every number in their script still gets worked out and sourced in `science`. If one looks wrong, tell
  them before voicing; don't change it yourself.
- **GATE 1, the scene plan:** design the shots (step 3) on their lines, one picture per sentence, using the kit's
  sets and props (the plan's suggested sets are a starting point). Show the plan (line, shots, set, what we see) and
  wait for their OK before drawing.
- **Long scripts:** over about 30 s, say how long it will take, and build it in parts of 20 to 30 s (an episode per
  part, same cast and sets, slugs `<slug>-1`, `<slug>-2`...), then join the finished parts with ffmpeg.
- **GATE 2, the preview:** after voice, plan, storyboard self-check, animation and sound, render a short preview
  (`python <skill>/scripts/preview.py <slug> --seconds 8`) and show it with the storyboard. Render the full episode
  (`master.py`) only after they approve.

## Long-form mode: minutes-long videos from the person's script

Use this for anything over about a minute, or when the script has `## Chapter` lines, or when
`MAKE-LONG-VIDEO.bat` started the session. Read `references/ledger.md` first: it replaces steps 3 to 8.

- **The script is theirs:** every word kept exactly (the Script-mode rule above applies in full).
- **No TSX per episode.** Write each shot as one ledger line in `episode.json` "shots" (set, camera, cast with an
  action, props, UI), chapter by chapter. `defineLedgerEpisode` draws it; `make.py` runs everything:
  `new` -> write the ledger -> `plan` (GATE 1: scene plan + estimate) -> `voice --plan-ok` -> `build` (cuts, cues,
  automatic sound, type check, QA: text check, measured review, qa/flagged.jpg + qa/overview) -> fix from those and `build` again -> `preview`
  (GATE 2: 20 s with sound) -> `final --approved "..."`.
- **Pace:** a shot every 2-4 s; anything over 4 s gets an action, a prop or a label inside it. qa.py flags the rest.
- **Code-drawn only:** what the kit lacks goes on `stage`, `city` or `schematic` with the closest props, a sign or a
  label. Something that will recur is worth adding to the engine (a set or prop), then to `references/ledger.md`.
- Short episodes (15-25 s) keep the hand-drawn shots of steps 1-8: that is where the most polish goes.

## Where an episode lives

| Path | What |
|---|---|
| `src/episodes/<slug>/episode.json` | Everything you write: script, science, shots, edit, fx, sound |
| `src/episodes/<slug>/shots.tsx`, `index.tsx` | The drawing: one component per shot, the power's look |
| `src/episodes/<slug>/words.json`, `timeline.json` | Written by voice.py and plan.py (sfx.py adds the volumes) |
| `public/<slug>/` | voice.wav, sfx.wav, music.wav |
| `out/<slug>/` | board stills, storyboard.jpg, shotlist.md, motion grids, renders, costs.json, report.json |
| `library/sfx/` | Every generated sound clip, shared by all episodes |
