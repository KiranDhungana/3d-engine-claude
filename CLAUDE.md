# What If animation studio (D:\what-if-animation)

Episodes are made with the skill in `.claude/skills/what-if-animation/` (call it <skill>); every command runs from
`what-if-studio/`. Voice: Kokoro locally by default, or Gemini (`GEMINI_API_KEY`), set in `what-if-studio/voice.json`; sound: local files only. The person's script words are sacred.

## Keep token use low (same output quality)

- **Read only what the mode needs.** Long videos (MAKE-LONG-VIDEO.bat, `## Chapter` lines, over ~1 min): read
  `<skill>/references/ledger.md` only; it has everything. Do NOT read SKILL.md's other sections, the other
  references, the READMEs or engine source (`src/engine/*`) unless ledger.md lacks something; then read only that
  one function or section (grep for it). Short 15-25 s episodes: SKILL.md plus the one reference the step names.
- **Start from the auto-draft:** `make.py new` drafts one shot per sentence; review and restage each shot with small
  Edits rather than writing the ledger from scratch (quality comes from the review: stage every joke and idea).
- **Write the ledger compactly:** one shot per line, minified JSON, defaults left out (`cam` wide, `move` push,
  `act` idle, `pos` spread evenly). Add each chapter's shots with one small Edit; never rewrite or re-read the
  whole episode.json, and never Read words.json, timeline.json, edit.json, ledger.json or sound.json (query a
  value with `python -c` if you must).
- **Let the scripts summarise.** `make.py` prints one-line summaries; details sit in files (`out/<slug>/shotlist.md`,
  `scene-plan.md`, `sfx-plan.txt`). Open a detail file only to answer a specific question, and only the lines you
  need (`grep`, `head`). Pipe any long log through `tail -20`.
- **Images (the biggest cost: each picture is ~1,500 tokens):** after a build, read the text first (the qa notes,
  `qa/textcheck.txt`, `review/review.txt`), then open only `qa/flagged.jpg` (one frame per problem the checks found)
  and, once per build round, `qa/overview-01.jpg` (one small frame per shot: staging and variety). Never open
  `qa/sheet-*.jpg` or `review/phone-*.jpg`: they are for the person, unless they ask you to look. To check one fix,
  render just those shots (`node <skill>/scripts/stills.mjs <slug> S12 S13`) and open that one still.
- **Shots: edit with `shot.py`, never by reading or rewriting episode.json** (`python <skill>/scripts/shot.py <slug> ...`):
  `--list A` to see chapter A's shots one line each, `A3 --show` for one shot, `A3 cam=close cast.0.act=shock` to
  change it, `A3,A4 opts.night=true` for several, `--add-after A3 id=A3b ...`, `--delete`, `--ok A1,A2` to mark
  reviewed. It checks each change like the build does and refuses a bad one. Batch all fixes for a shot in one call.
- **Don't re-read files you just wrote.**
- **Don't repeat work:** the voice is made once (changing shots never needs a new voice); the plan, preview and
  final steps are gated, so don't re-run earlier steps unless the person changed something they depend on.
- Combine the scene plan and the cost estimate in one reply; at GATE 2 show the preview and say what changed.

## Animation skills (/graph, /map-route, /minimalistic-graphics, /breakdown, /stick-figure, /zach-d-films)

From github.com/artemnovitckii/claude-animation-skills (MIT), installed by hand for Windows: skills in `.claude/skills/`,
their shared kit in `.claude/kit/` (`SOURCE.txt` says what was changed). On this PC run `python` wherever their
SKILL.md says `python3`, and `bash` for their `.sh` scripts. Their voice tools live in `.claude/kit/.venv/Scripts/python.exe`.
Playwright's own Chromium (build 1148) failed to download here, so the stick-figure renderer needs
`export CHROME="$(cygpath -w "$LOCALAPPDATA/ms-playwright/chromium-1223/chrome-win64/chrome.exe")"` before `make.sh` or `render.js`. They are separate from the What If engine: they
render with HyperFrames (npx) and Chromium, not Remotion. Their reels go in `reels/`.

zach-d-films hook rules (every video): follow SKILL.md "The hook" (cold open on the hero mid-event, moving from frame 1, first picture change by ~1.5 s, one hero and one place, numbers in the scene, a loop ending, a title checked with `reel.py title`); `reel.py check` flags a weak opening and those flags are never ignored.

zach-d-films landscape (long-form 16:9) videos all use one documentary pipeline (SKILL.md "Landscape documentary"): `reel.py new ... --aspect 16:9`, the narrator picked from the script, archive shots and glowing diagrams in three.js, people in Blender (`blender/shots.py`, `reel.py blender`) spliced in by `reel.py render`. Shorts (9:16) stay as they are.

zach-d-films landscape token rules (same quality): start from `reel.py plan` (read plan.md, not shots.js); write Blender shots as one-line `sets.shot(...)` on the ready sets; one picture per round = `reel.py sheet` (never view single frames unless the sheet shows a problem; never grab YouTube or reference frames); GATE 1 and GATE 2 each one message; one video per session; grep API.md one section, never read engine source.

zach-d-films token rules: read its SKILL.md and CHEATS.md only (short; the full reference is API.md, grep one `## ` section at a time); drive every step with `reels/<name>/reel.py` (new, voice, plan, check, stills, sound, render: one-line outputs); text check before one contact sheet per round; one video per session. Voice: Gemini via `.claude/kit/tts_gemini.py` (called by reel.py voice), Kokoro the free fallback.

## Hard rules

- Never print `GEMINI_API_KEY`. Never change the person's script words.
- Wait for the person's OK at GATE 1 (scene plan) and GATE 2 (preview) before the voice and the full render.
- Indoor places (office, cafe, hospital, shop, gym, living room, library, restaurant, bank, waiting room, lab, cinema) come from recipes in `what-if-studio/src/engine/sets/places.json` (ledger set `place`, opts kind/seed); draft.py picks them from the script. A new place = a new recipe there (no code); keep both engine copies identical. Unmatched places are logged in `what-if-studio/library/missing-places.txt`.
- Objects a line is about (sports car, private jet, helicopter, yacht, mansion) are drawn big in their place (airfield, estate, marina, parking) via scene `opts.add`; draft.py picks them from the script. Things with no drawing yet are logged in `what-if-studio/library/missing-things.txt`.
- Outdoor places (park, street, schoolyard, beach, forest, farm, parking lot, airfield, estate, marina, mountains, snow, desert, underwater, jungle, volcano, moon, mars, alien planet, castle, enchanted forest, prehistoric; `outdoor` as the fallback; a spaceship interior is the indoor place `spaceship`) come from recipes in `what-if-studio/src/engine/sets/scenes.json` (ledger set `scene`, opts kind/seed/time day|dusk|night); draft.py picks them the same way. A new outdoor place = a new recipe there (no code); keep both engine copies identical.
- QA's text check (textcheck.mjs) must come back clean (or each finding allowed in episode.json "textIgnore" with a reason) before GATE 2.
- Before GATE 2, fix every "!" line in out/<slug>/review/review.txt (dead beats, invisible cuts, slow chapters) (open qa/flagged.jpg for them; the phone sheets are for the person); after the final render, report the review's summary to the person.
