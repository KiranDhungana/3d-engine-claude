---
name: zach-d-films
description: Makes a 3D cartoon "what if" explainer short (9:16) in the style of Zack D. Films-type videos, entirely in code with three.js. Procedural cartoon people, props and effects, a blue studio sky, slow-motion impacts, a red force-ripple overlay, quick whip cuts and 1 to 3 word captions timed to the voiceover. Use when the user runs /zach-d-films or asks for a 3D cartoon explainer, a "could X stop Y" or "what if" short with characters and props.
---

# /zach-d-films

Everything runs through one driver, `reel.py`, which prints one line per step. The kits and all options are in `API.md`
(grep its `## ` headings for the one section you need). Not affiliated with Zack D. Films; "the style" means the format.

## Steps (from D:\what-if-animation; `E=.claude/skills/zach-d-films/engine`)
1. **Script.** Use the person's words exactly (never change them); check the facts. Your own draft: hook, a common belief,
   a "But" twist, building examples, the mechanism, a payoff; about 2.5 words a second; 25-45 s. Your first sentence is the
   strangest moment of the story told as something happening to someone ("When the pharaoh died, his servants..."), never a
   definition or "Did you know". Write it to be said out loud (see "Sounding human"). Save it as a text file, one sentence a line.
   If the person asks you to refine their script, rewrite it in that voice, show it side by side and wait for their OK.
2. **Project.** `python $E/reel.py new <name> <script.txt>`, then work inside `reels/<name>` (`python reel.py ...`).
3. **Voice and timing.** `python reel.py voice` (Gemini, the voice picked from the script's mood; `--voice`, `--gender female`,
   `--mood` override; about $0.01). Caption fixes go in `audio/capfix.json` (`{"'The U.S'": "'The U.S.'"}`), then rerun voice (free).
4. **Plan.** `python reel.py plan` writes `src/shots.js`: one stub per sentence with its timing, the hook first, and a starter
   `audio/cues.json`. Split long sentences into 2 or 3 shots (a shot every 2 to 3 s). Show the person the shot plan in a few lines.
5. **Shots.** Fill each TODO with small Edits (one or two shots per Edit). Rules that make it look like the top Shorts:
   - **Hook (every video; see "The hook" below):** shot 1 is a cold open on the hero already in the strangest moment of sentence 1,
     face and hands close and moving from frame 1, re-framed every ~0.9 s (`moves.reframe` targeting the hero), `hook: true`.
   - **One hero, one place:** the same character (same outfit) carries the story from the hook to the end; tell the mechanism
     from new angles of the same place (cutaways, x-ray, top-down) before cutting to a studio.
   - **Numbers in the scene:** dates, distances and counts become big 3D numbers or counters (`labelTex`), not captions alone.
   - **Payoff and loop:** the last shot is a punchline image, ending on the hook's hero and framing; mark it `loop: true`.
   - **Explain on a studio backdrop** (`lit(shot, 'teal')` + `studioFloor`) and stay on one subject from new angles (`moves.macro`);
     build full places (`city.js`, `things.js` + `dressing.js`) for story beats, dressed and alive.
   - **People are realistic by default:** `const CAST = await loadPeople('ken', 'anna')` at the top of shots.js, then `makePerson(CAST.ken, { face })`
     (cast: organizer anna maya ken joe walt kid; API.md "Realistic people"). Aim cameras at `s.face`. `makeStick` is for old reels, crowds far away and a cartoon look the person asks for.
   - **Characters act:** a person, or `makeStick` with outfit, hair and 2-4 accessories; `s.act(t, track, { T, words: WORDS, lookAt })`,
     people act with `actor(p, { seed }).play(t, beats, { mood })` (API.md "Performances"): 2-4 beats a shot that react to what happens,
     **bodies move with motion capture by default:** after `p.play(...)` (faces, eyes, lips) call `p.M.pose('Idle_Talking_Loop', t)`
     with `p.M = mocap(p, MO)` (API.md "Motion capture": walk, jog, sprint, sit, hit, fall, dance, push, pick up, crouch...). Pick the clip that
     fits each beat and never pass `{ upper: false }`: an arm that holds a prop or reaches for a beat's `armL`/`armR` target keeps its pose by itself while the torso and the other arm play the clip, and big acting beats (anything but stand/relaxed) mix in on top. Hand-made beats only where no clip fits.
     **Props read to the camera:** a shown page gets `palm` toward the viewer (and the page turned with `obj.children.forEach(m => m.rotation.set(0, PI / 2, PI))` if it still shows edge-on or upside down); a page must never hang below the hand; a case is `take(H, 'r', 'briefcase')` (hangs from its handle). Check every held prop on the contact sheet.
     no action or face repeated by two people or by neighbouring shots; a new face every line, hands posed, things held with `take(H, 'r', 'pen')` (grips.js); cameras `moves.talk`, `ots`, `frameOn` (never guess positions).
   - **Edit:** plain cuts by default; 3-5 meaningful transitions (`in:`), slow motion and `impacts` on the big moments.
   - `update(t)` depends only on `t`. Keep faces and key props out of the caption band.
6. **Check.** `python reel.py check` (text: framing, faces under captions, blocked views, darkness, hook, transitions; also hidden faces, faces too dark or bright, blown-out light, cut 3D words, captions too wide, hands short of their target). Fix every
   real `!`; intended ones go in the shot's `qaIgnore`. The hook `!`s (no person in the first frame, nothing moving by itself
   in the first second, first change after 1.6 s, fewer than 2 changes in 3 s) are never ignored: fix the opening.
7. **Look once.** `python reel.py stills` makes one contact sheet (`stills/sheet.jpg`, a frame per shot): open that one image.
   Fix, re-check as text, and only re-render the stills of shots you changed (`python reel.py stills 12.3,15.1`).
8. **Sound.** Edit `audio/cues.json` (format in API.md "Sound cues"; `reels/batbombs/audio/cues.json` is a full example), `python reel.py sound`.
9. **Render.** `python reel.py render` in the background (motion blur, about 1.2 s a frame; `--draft` for a fast one). It prints
   one line (length, LUFS, peak). Hand over the mp4 path and a title that passes `python reel.py title "..."`: 4-9 words,
   Title Case, one emoji at the end, no hashtags, a question (Why/How/What If) or a person ("He...", "Pharaohs..."), and no
   words that age-gate a Short (sex, brothel, nude...). Give a description that avoids them too.

## Landscape documentary (long-form 16:9 only; Shorts stay as they are)
For a long video (chapters, over ~1 min) make the reel with `reel.py new <name> <script> --aspect 16:9` and cut it like a documentary:
real evidence where it exists, 3D reenactment where it doesn't. **Every landscape video uses this same pipeline:**
- **Narrator**: `reel.py voice` picks it from the script (landscape = a documentary narrator: tragedy / crime / history / mystery voice;
  `--list --long` on tts_gemini.py shows the ranking). Override only if the person asks (`--voice`, `--mood`, `--gender`).
- **Three kinds of shot**, one edit (src/shots.js holds the timing of all of them):
  1. *Archive* (`archive(...)`, three.js): real photos, documents with proof marks, footage. 2. *Diagrams* (`diagram(...)`, three.js):
  money trails, org charts. 3. *Reenactments with people* (Blender, realistic): in src/shots.js `{ start, end, blender: 'id', build: blenderSlot }`,
  built in `blender/shots.py` with `blender/zd.py` (room, Poly Haven `place`, `person` at real proportions from the cast, `motion` with the
  88 recorded clips, lights, haze, `camera` with focus on a head). People never appear as three.js cartoons in a landscape video.
- **Low tokens, same quality** (landscape): `reel.py plan` drafts the whole edit (plan.md: one line per shot with kind and search
  words; src/shots.js stand-ins; blender/shots.py one-liners). Review plan.md, not the code. Blender shots are one line each with
  `sets.shot(id, start, end, set=, who=, pose=, cam=, sound=, papers=)` on the ready sets in blender/sets.py (study, hall; a new place =
  a new set function, built once). Look at ONE picture per round: `reel.py sheet` (stills/sheet_all.jpg, every shot 320 px, ~10 s);
  open a full frame only for a problem it shows. GATE 1 = plan.md summary + evidence list + render estimate in one message; GATE 2 =
  the sheet + what changed in one message. One video per session.
- **Order**: voice -> plan (src/shots.js + blender/shots.py) -> GATE 1 -> `reel.py check` -> stills (`reel.py stills` for three.js,
  `reel.py blender --stills` for Blender: first/middle/last frame of each shot) -> GATE 2 -> `reel.py blender` (background; ~1-1.5 s a
  frame, fast settings) -> `reel.py sound` -> `reel.py render` (three.js shots + the Blender shots spliced in at their times).
- **Reenactment style** (measured on top documentary channels: quality over movement): few shots, each 4-8 s with ONE slow move
  (`zd.push`: a slow push-in, slight drift; never orbits, whips or fast cuts); mostly close and medium-close: hands and objects on a
  table, a face in light, an over-shoulder; wides only to set a place. Light is low-key and motivated (`zd.mood('candle' | 'day_interior'
  | 'overcast' | 'golden')` + practicals: candles, lamps, a window); dark backgrounds, shallow focus (f/1.8-2.8) on the face or the
  object the voice names. Every surface is dressed (`zd.dress` with Poly Haven props; real archive scans as papers with `zd.paper`).
  People move little (idle, sitting, a turn of the head), so the realistic cast holds up. Speed (measured): shadowed point lights are
  the main render cost, so a cluster of candles or bulbs is ONE `lamp(..., reach=)` (reach keeps a weak light's short throw, so the room
  stays dark); 16 samples; 24 fps. About 1 s a frame for a candlelit close shot on the GTX 1660 Ti. Every Blender shot gets the film finish
  (bloom, warm-teal grade, vignette, grain) automatically. New place or year: a white label `TAGS = [[start, end, 'October 1822', 'London']]`
  in src/shots.js.
- **Sound** (recorded effects only, no music): `reel.py sound` runs `docsound.py`, which places a bed under every shot (`sound: 'sea'` on the
  shot, `sound='harbor'` in blender/shots.py; default room tone / data hum) and the moments the edit implies (paper, page turns, pen on
  each proof mark, diagram clicks and zooms, chapter booms, whooshes between kinds of shot). Story moments (thunder, a cough, a door, a
  church bell) go in audio/cues.json by hand; the library is library/sfx-doc (68 names, SOURCES.txt; names in sound.py's header).
- Sets: Poly Haven models from library/polyhaven (download new ones only with the person's OK, `python library/polyhaven/fetch.py ids`).
1. **Research the evidence first** (before GATE 1), from the reel folder, searches only (nothing downloads):
   `python archive.py search "<person / event / place>"` (Wikimedia Commons) and `python archive.py search "<words>" --ia [--video | --texts]`
   (Internet Archive: public-domain films, scanned books, newspapers, court papers). Look for: portraits of the real people,
   the actual documents (letters, certificates, banknotes, newspaper pages, court records, the book or ad that made the claim),
   period maps and engravings, and real footage of the places, vehicles or events (archive films; modern public-domain aerials).
   Public domain / CC0 only by default; skip anything whose licence is unclear.
2. **GATE 1 lists the evidence**: file, what it really shows, source, licence, size, and where it goes in the edit.
   Download only after the person's OK (`archive.py get ...`; footage: `archive.py get ia:<id> clip.mp4`, then
   `archive.py video archive/raw/clip.mp4 name --from A --to B`). Credits land in `archive/CREDITS.txt`.
3. **Edit mix**: about a third archive, two thirds reenactment, never more than ~3 reenactment shots in a row when evidence exists.
   Archive shots are long and slow (4-8 s) under the lines that state facts; reenactments carry the action and the emotion.
4. **Documents are proof**: `archive(..., { look: 'document', print: true, path: [[u, v, zoom, t], ...], marks: [...] })`:
   the camera drifts down the page to the line the voice quotes, and a `highlight` / `underline` / `circle` / `spot` mark lands on
   that line as it is said (`at` = the word's time in the shot). Portraits: `move: 'push'` to the face, `look: 'sepia'` or `'bw'`.
   Footage: `look: 'film'`, `speed: 0.5-0.8` for weight.
4b. **Glowing diagrams** (`diagram(...)`) where the story has structure: the money trail, who worked for whom, how a scheme
   connected its victims, a chain of events. Cards carry the real archive portraits and documents; numbers on the cards come from
   the fact-check. One chart per idea, 3-7 cards, the camera gliding to the card the voice names.
5. **Honesty**: a credit names what a picture really is (`'Engraving from the 1822 guidebook'`, not a fake caption), a stand-in
   (a similar ship, another year) says so in its credit, and nothing is staged to look like real footage or a real interview.
6. Report the credits list with the final video (the description can carry it).

## Sounding human (the script is spoken, not read)
The best examples here are `reels/HWACHA-SCRIPT.txt` and `reels/YAWN-SCRIPT.txt`; the stiff one is the first draft of Lupanar.
- **Talk, don't report.** Use contractions (it's, wasn't, you'd), plain words (dug up, not "uncovered"; blew, not "erupted"), and
  cut what only writing uses: "served as", "contained", "a piece of ... history", "extraordinary", "would have".
- **A person or "you" in most lines.** "A man paid for a room", "You can still walk in", not "visitors can see".
- **Short beats.** Mix one long line with two-to-four-word punches ("No springs. No wood. Just stone."). One idea a sentence.
- **Concrete numbers and things**, not summaries: "ten tiny rooms", "over a hundred scratched messages", "1862", not "several", "nearly".
- **Ask once, then answer:** "And everywhere else? Graffiti." Use the question as the turn, at most twice a script.
- **No filler openers** ("Interestingly", "In fact", "It is believed") and no closing moral; end on a twist or a callback to line 1.
- **Read it aloud in your head at 2.5 words a second**: if a line makes you take a breath mid-way, split it.
- **Measured on top channels** (ReelPantry, 8 Zack D. Films videos): about 35 s long, 2.8 words a second, 100-110 words,
  a new shot every 2.5 s, no intro and no call to action. Beats: hook (the strangest image, in present tense, "This man is..."),
  setup (one line of where and when), value (the mechanism in 2-3 short steps), twist ("But the weirdest part..."), then stop
  abruptly on a line that calls back to the first so the loop replays. One question, one story, one place.

## The hook line (the script's first words; from 17 spoken openings of top Shorts in 10 niches, 1M-113M views)
Work it out before anything else. The person's words stay as they are: show 3 hook lines made from their own script (different shapes), say which you would pick and wait; they choose or keep theirs.
- **Shapes** (say them about the story, never copy a video's words):
  1. *Act already done:* [someone] did [shocking thing to themselves or against sense] + then "because...". Strongest for true stories.
  2. *You in it:* If you [did / were] ..., [what happens to you]. Body, law, physics, history punishments.
  3. *Impossible claim, then "here's how":* a four-to-ten-word sentence that cannot be true.
  4. *Why here and not there:* If [the obvious], why does everyone [the odd]?
  5. *Normal, then the break:* "When X happens, you always find Y. This time they didn't."
  6. *Nobody dares / they said no:* [a small plain thing] nobody will do, or someone is refused.
  7. *A trap with a clock:* you're put in [danger], it starts in [seconds], what do you do?
  8. *Watch the test:* I'm going to [simple thing]; let's see if they stop me.
- **Line 1** is one sentence, about 4-15 words, with a person (or "you") and a verb you can film. No greeting, no "Did you know", no date or place first, no definition.
- **Line 2 starts the answer, not the biography:** "He did this because", "So he", "Here's how". Who, where and when go at the end of line 1 or after line 2.
- **Open one question and hold it:** the script says what happened, keeps back how or why until the last quarter, and the last line points back to line 1.
- A name is not a hook; a role is ("a doctor", "a German soldier"). Use the name after the hook.
- `reel.py new` prints a verdict on line 1 (a note only, never a reason to change the person's words).

## The hook (measured on top 3D Shorts with 14M-32M views; applies to every video)
- **Cold open on a person, mid-event.** Frame 1 shows the hero doing or suffering the strangest thing in sentence 1: the
  pharaoh collapsing, a man running across lava, water bursting through a tunnel. Not an empty object, a studio, a wide
  establishing shot, a title card or a slow reveal. A big hand doing the thing counts as a person.
- **Moving from frame 1.** The subject itself moves in the first second (falls, runs, grabs, reacts), not just the camera.
- **Change picture by ~1.5 s, at least twice in 3 s** (re-frames on the hero or quick cuts; the most-viewed cut sooner).
- **Show sentence 1 literally**, so the words and the picture land together; the payoff it promises arrives before the end.
- **Then a recurring hero, one place, numbers in the scene, a spectacle beat near the end, and a loop ending** (above).
- `reel.py check` measures all of this (`hook:` line: changes, first change, person h%, action, loops).

Examples to copy from: `reels/batbombs` (acting, hook, studio, hands, dressing), `reels/molasses` (city, liquids),
`reels/hwacha` (lib, armies, lighting looks), `reels/acting-test`, `reels/studio-test`.

## Keep token use low (same quality)
- Read this file, then `CHEATS.md` (one screen: a shot to copy, every action, face, mood, camera, prop kit). Grep API.md only for what they lack. Never read engine source whole: `grep -n "export function x"` then `sed -n`.
- Never read `shots.js` whole after writing it; Edit one or two shots at a time. Never re-read files you just wrote.
- Use `reel.py` for every step: it prints only what matters. Don't run render/node/ffmpeg by hand.
- Pictures cost the most: text check first, then one contact sheet per round; never frames of the final video.
- One video per session: start a fresh session for each new video.
