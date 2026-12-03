# The shot ledger: long-form videos as data

For videos of minutes (up to 7-8 min and beyond), from the person's own script. Every shot is one JSON entry in
`episode.json` "shots". No TSX per episode: `defineLedgerEpisode` draws everything from the data. Run every command
from the studio folder; `make.py` runs the tools in order and stops at the two gates.

## The flow (make.py, modelled on stickman-studio's make.mjs)

```bash
python <skill>/scripts/make.py new <slug> <script.txt>   # words kept exactly; "## Title" lines = chapters; drafts a ledger
#   -> review and stage every drafted shot in episode.json "shots" (below)
python <skill>/scripts/make.py plan <slug>               # checks every entry, scene plan + estimate   GATE 1
python <skill>/scripts/make.py voice <slug> --plan-ok    # Gemini voice + Whisper word timings (cents)
python <skill>/scripts/make.py build <slug>              # cuts, cues, auto sound, type check, QA sheets
python <skill>/scripts/make.py preview <slug>            # first 20 s with sound                     GATE 2
python <skill>/scripts/make.py final <slug> --approved "what they approved"
python <skill>/scripts/make.py status <slug>
```

- **GATE 1:** show `out/<slug>/scene-plan.md` and the estimate; wait for the OK before the voice.
- **After build:** read the qa notes (text check and measured review first), then open `out/<slug>/qa/flagged.jpg`
  (a frame per problem) and `qa/overview-01.jpg` (a frame per shot); fix the ledger and build again. The per-minute
  sheets and phone sheets are for the person (CLAUDE.md token rules). Changing the ledger never needs a new voice.
- **GATE 2:** show `out/<slug>/<slug>-preview.mp4` and the sheets; render the full video only after a clear yes.
- Rendering minutes takes a while on the PC (roughly 2-6 min per minute of video); `final` can take `--concurrency N`.

## Editing shots (shot.py)

Every change to the ledger goes through one short command; episode.json keeps one line per shot.
```
python <skill>/scripts/shot.py <slug> --list B                 # chapter B, one line per shot
python <skill>/scripts/shot.py <slug> B3 --show                # one shot as JSON
python <skill>/scripts/shot.py <slug> B3 cam=close on=0 cast.0.act=shock cast.0.at=never props-=0
python <skill>/scripts/shot.py <slug> B3 cast+=who:mo,pos:right,act:wave ui+=kind:label,text:$5,at:five
python <skill>/scripts/shot.py <slug> --add-after B3 id=B3b at=but cam=wide cast+=who:pip,act:shrug
python <skill>/scripts/shot.py <slug> --ok B1,B2,B3            # reviewed: drops "draft"
```
`key=` (empty) removes a field; `list-=N` removes item N. A change the build would reject is not saved; a cue word
that is not in the script is pointed out.

## Reviewing the auto-draft

`make.py new` also runs `draft.py`: every sentence already has a shot (room, camera, the speaker talking on `[mo]`
lines, props named in the sentence, a label or chart for figures, chapter cards, the "What if" title), each with
`"line"` (the words it covers) and `"draft": true`. The draft is mechanical: it gets the logistics right and the
comedy wrong. Review every shot, chapter by chapter, and make it as good as one written from scratch:
- **Stage the joke or the idea**, not just the sentence: the reaction shot, the cutaway, the visual punchline, the
  prop that tells the story. Change sets, add a second character reacting, split or merge shots where the timing
  of a gag needs it. Use the full kit below; the draft only uses a fraction of it.
- **The camera is drafted with a reason** (a walk is tracked, a shouted line gets a crash, a new place is revealed by a
  tilt or a zoom-out); keep the big moves for the beats that earn them, gentle ones between.
- **Check the guesses:** the room, the action and the props come from keywords, the speaker mapping from the tags,
  and the numbers from a simple reader (fill the versus/bars captions it leaves blank).
- **Remove `"draft": true`** from each shot once it is right (`qa.py` lists any left), and delete `"note"`s you
  have handled. Edit chapter by chapter with small Edits; don't rewrite the file.

## Writing the ledger

Work chapter by chapter, adding each chapter's shots with one small edit (one minified line per shot, defaults
left out). One shot per picture in the script, cut on the word that starts the picture: about one shot
every 2-4 s in long-form (15-30 cuts a minute; qa flags slower minutes). Every shot over about 4 s needs something to
happen inside it (an action, a prop popping in, a label on a word) or a split.

```json
{"id": "A3", "at": "Two", "set": "stage", "cam": "close", "on": 0, "move": "push",
 "cast": [{"who": "pip", "pos": "center", "act": "point", "at": "each", "face": "smug"}],
 "props": [{"kind": "cash", "pos": "left", "n": 6, "at": "dollars"}],
 "ui": [{"kind": "label", "text": "$2 EACH", "pos": "top", "at": "Two"}]}
```

| Field | Values |
|---|---|
| `id` | short and unique: `A1`, `A2`... per chapter reads well |
| `at` | the cut: the word the shot starts on. **Counted from the previous cut**: `"sell"` is the next "sell" after the last cut, `"sell#2"` the one after that. Also `"+18"` (frames after the previous cut), `"s:12.4"`. The first shot needs none |
| `set` | `place` (a generated indoor place, see Places below), `scene` (a generated outdoor place, see Outdoor scenes below), `stage` (plain dusk studio: any topic), `city` (street at dusk), `kitchen`, `study`, `classroom`, `bedroom`, `stairwell`, `rooftop`, `schematic` (blueprint for numbers, charts, diagrams), `chapter` (a chapter card: `"opts": {"n": 2}`) |
| `opts` | per set: `night` (stage, study), `hue` (stage wall colour), `red` 0..1 (kitchen, rooftop, city), `veil`, `desk` and `lamp` (study), `desk` (classroom), `lamp` and `clock` (bedroom), `sunX`/`sunY`/`lightsOut`/`blackout` (rooftop) |
| `cam` | `wide` (the set's own framing), `medium` (the cast, waist up), `close` (a head), `xclose`, or `{"x", "y", "z"}`. `on`: which cast member a close/medium frames (index) |
| `move` | gentle: `push` (default), `pull`, `pan-l`, `pan-r`, `still`. Big: `zoom-in` / `zoom-out` (about 1.5x over the shot; zoom-out reveals a place), `tilt-down` (from the sky down to the cast: outdoor reveals) / `tilt-up`, `track` (follows cast `on` as they walk or run: give them `"from": "far-left"`), `crash` (slams in on cast `on`'s face at `moveAt`, a cue word: shouted lines), `whip` (enters with a fast blurred swing: a scene change). Moving shots get a blurred foreground (grass, a plant) that slides fastest; `opts.fore` true/false forces it. Outdoor scenes have parallax: sky and hills drift, near things slide |
| `trans` | how this shot arrives, both shots drawn together for a few frames centred on the cut, so the cut stays on its word and the length doesn't change: `whip` (a sudden turn), `push` (next item, next place), `zoom` (through the old shot: a jump in time or going inside), `wipe` (`"trans": {"kind": "wipe", "shape": "circle"\|"diagonal"\|"star"}`), `match` (a 6-frame dissolve: give both shots the same `cam` and cast `pos`). Object form also takes `len` (frames) and `dir` (left, right, up, down). Most cuts stay hard: keep transitions for changes of place or time. draft.py picks them; a transition cut gets a whoosh |
| `dim` | 0..1 darkens the picture under the UI (for a label over a busy set) |
| `fx` | impact effects on the shot: `[{"kind": "rain", "what": "cash"\|"bills"\|"confetti", "at": "word"}]`, `{"kind": "sparkles", "pos": [x, y], "w", "h"}` (or around cast `on`), `speedlines`, `shock` (a ring from cast `on`), `flash`. A `crash` adds speedlines and a shock on its own (`{"kind": "none"}` first in `fx` turns that off). draft.py rains cash on money words, bills on debts, confetti on a win, and sparkles a hero object; they get their own sounds |
| `dof` | medium and close shots soften the set behind the cast, more the tighter the shot; `false` keeps it sharp (when the background is the joke) |

**Light** follows the place by itself: a warm rim at dusk, pale in daylight, cool blue at night, teal under water and on alien worlds, soft lamp light in rooms, red under a `red` look; everyone gets a contact shadow, with a pool of light at their feet except by day.

**Cast** (`cast`: up to about 3 per shot): `who` `pip` (the hero, "you"), `mo` (friend), `sis` (little sister: add
`"s": 0.7`), `mom`, `suit` (man in a suit). `pos` `far-left`, `left`, `center-left`, `center`, `center-right`, `right`,
`far-right` or a number 0..1 across the set; `facing` `left`/`right`/`front` (default: toward the others).
`act` and its default face:

| act | what | act | what |
|---|---|---|---|
| `idle` | breathing | `talk` | gestures while speaking |
| `point` | points ahead (smug) | `hold` | arm out, something in the hand (a prop with `"on": i`) |
| `wave` | waves (happy) | `phone` | hand at the ear |
| `cheer` | both arms up, a hop (happy) | `think` | hand to chin, looks up |
| `shrug` | palms up (oops) | `facepalm` | hand to face (tired) |
| `shock` | jumps back, arms out (shock) | `sad` | head and shoulders drop (worried) |
| `jump` | jumps for joy (happy) | `sleep` | eyes shut, head drops (tired) |
| `cool` | shades on (cool) | `dizzy` | sways (dizzy) |
| `walk` / `run` | enters from the side (or from `from`, a pos) to `pos` between `at` and `until` | `look` | turns to look |

`at` (word inside the shot), `face` (override: neutral, happy, smug, shock, worried, oops, cool, dizzy, tired),
`faces` `[[cue, face], ...]` for changes, `look` -1..1 eyes, `glint` 0..1 eyes light up.

**Dialogue:** a script line written `[mo] Can I copy your homework?` is a beat with `"who": "mo"`, read in Mo's own
Kokoro voice (`what-if-studio/voice.json` "cast"); untagged lines are the narrator. Show the speaker on screen while
they talk: cut to them (`cam` medium or close, `on` that cast member) with `"act": "talk"`, the listener reacting.

**Props**: `kind` one of mug, cookie, cookies (`n`), plate, paper (`text` = a grade), papers (`n`), clock (`text`),
calendar (`n` crossed days), book, books (`n`), laptop, phone (`text` = caller, lights up), paperball, pizza,
pizzabox, cat (`text` sleep/alert/peek), coin, cash (`n` bills), box (`text`), sign (`text`), bulb (an idea), heart,
trophy, question, exclaim. `pos`: a place on the set's surface (`left`... or 0..1: the kitchen island, the desk, the
floor), `"hand"` with `"on": i` (in cast member i's hand), `"above"` with `"on": i` (over their head: bulb, question,
heart, coin), or `[x, y]` in the world. `at` pops it in on a word (with a pop sound); `s` scale.

**UI** (screen space, on top): `kind` with `at` and `pos` (`top`, `bottom`, `left`, `right`, `center`, `top-left`,
`top-right` or `[x, y]`):
`label` (`text`, `size`, `font` title/hand/mono, `color`), `title` (`line1`, `line2`, `accent`), `tag` (`text`,
`mark` x/check), `toast` (`text`), `chip` (`text`, `icon`), `gauge` (`text`, `p` 0..1), `dial` (`text`, `p`),
`count` (`to`, `dur` frames, `suffix`, `size`), `bars` (`items` `[["2010", 3], ["2020", 9]]`, `unit`, `hi` index of
the orange bar), `versus` (`a` `["$15", "SPENT"]`, `b` `["4", "SOLD"]`), `list` (`items` `["one", "two"]`, `x`, `y`),
`text` (small mono line), `icon` (`icon` tower/wind/solar/dam/factory), `arrow` (`from`, `to` screen points),
`float` (`text` rising from cast `on`), `rings`, `stars`, `sparkle` (at cast `on`'s head).
Numbers, charts and comparisons read best on `schematic`; one idea per shot, 1-3 words of text.

## Portrait (Shorts, Reels, TikTok)

`"format": "portrait"` in episode.json renders 1080 x 1920 (engine/frame.tsx; landscape is the default). The same
sets are seen through a tall window: a wide shot shows the set's full height and its middle third, medium and close
zoom in less than in landscape, and cast `pos` values are squeezed toward the middle (keep 1-2 people per shot, 3 at
most). UI `pos` names map to portrait places clear of a phone's top bar and bottom captions (`top` y 360, `bottom`
y 1500, `center`); `[x, y]` is in the 1080 x 1920 frame. Charts (bars, versus, list, count...) are drawn centred at
0.9 size. Place signs sit near the top of wide shots: put labels at `bottom` or `center` there. QA sheets keep the
portrait shape.

**Captions** (on by default in portrait, `"captions": true/false` in episode.json for either shape): the script's
words as written, 1-3 at a time, big outlined capitals with the word being said in yellow, at two thirds of the height;
they move clear of faces on their own. Don't repeat a spoken word in a `label` at the same moment: keep labels for
numbers and things the words don't say.

## Chapters, looks, sound

- **Chapters:** `## Title` lines in the script become `chapters` (each starts on the first word of its beat). Every
  shot in a chapter shows the title at the top and an `n/N` badge; a `{"set": "chapter", "opts": {"n": N}}` shot is
  the big card (give it 1.2-2 s: cue the next shot a few words in). Keep UI below the header (`top` already is).
  Aim for 20-60 s per chapter.
- **Looks** (a power's or a mood's grade): `"looks": {"pause": {"preset": "freeze", "chip": "PAUSED", "icon": "pause"}}`,
  presets `freeze`, `tape` (rewind), `cool`, `warm`, `red`, `glitch`; then `"look": "pause"` on shots.
- **Sound is automatic** (`autosfx.py` in build): ambience per set, a whoosh on set changes, a sound for actions and
  pop-ins, a boom on chapter cards and titles, the counter on counts, the music bed looped under the whole video.
  Extra hits: `"sound_extra": [["f:840", "sfx/glitch-", 0.3]]` in episode.json. A busy mix (mixcheck.py lists many
  moments): `"levels": {"sfx_lu": -13, "music_lu": -16}` in episode.json (default -4 / -12). An untrimmed voice
  (the person wants every pause kept): `"gaps": {"word": 99, "comma": 99, "sentence": 99, "question": 99}`. The plan itself goes to `sound.json` and
  the cuts to `edit.json` (both written by the scripts, never read or edited by hand), so episode.json stays small;
  `out/<slug>/sfx-plan.txt` lists every sound in words.
- **Text check** (runs inside `qa.py`, or `node <skill>/scripts/textcheck.mjs <slug>`): renders a frame every 1/3 s
  and lists text cut off by the frame, two texts overlapping, a label over a face, and a sign hidden behind someone
  (`out/<slug>/qa/textcheck.txt`). Fix every line before the preview. A deliberate case:
  `"textIgnore": [["A3", "why"]]` in episode.json. Set dressing (menu prices, shelf labels) is not checked.
- **Measured review** (inside `qa.py`; on the finished file in `make.py final`; or `make.py review <slug> [--video f.mp4]`):
  dead beats (over 3 s of near-still picture), cuts nobody sees, picture jumps that are not cuts, pacing per chapter
  (visible cuts/min, average shot, motion, loudness, words/s), the loudest moment and the dip before it, dips before
  chapter turns, LUFS/true peak. `out/<slug>/review/review.txt` ("!" = fix), `phone-*.jpg` (one frame a second at
  phone size: judge the video there), `timeline.png` (motion, loudness, cuts, chapters, dead beats on one strip).
- **Facts:** every number in the script gets its working and source in `science`, as in short mode.

## Places (the generator)

`"set": "place", "opts": {"kind": "cafe", "seed": 30}` builds an indoor room from a recipe in
`src/engine/sets/places.json`: office, cafe, hospital, shop, gym, living, library, restaurant, bank, waiting, lab,
cinema, generic. Same camera, cast and prop rules as the other rooms (cast stands mid-room; `wide`/`medium`/`close`).
- `seed` picks the wall colours, mirrors the layout and keeps/drops optional pieces: keep ONE seed per place per
  episode (continuity), use another seed for the same kind of place in another video (variety).
- `night: true` (dark window, the room's own lights), `sign: "POST OFFICE"` (the main sign's text), `near`: what
  stands in front of the cast (`counter`, `desk`, `table`, `cloth`, `labbench`, `checkout`, `reception`, `none`;
  default from the recipe; it spans the whole cast), `items: ["mug", "laptop"]` (things on it), `crowd: 0..1`
  (background people; 0 for none), `veil` (darkness between the lights).
- Props on the surface sit on the `near` piece beside the first cast member; if `near` is `none` they would be on
  the floor, so give the shot a `near` (draft.py does this). Use `near: "none"` for walk/run/jump shots.
- **Auto-detection** (draft.py): each recipe's `words` mark a chapter's place ("barista", "treadmill", "teller" ...).
  A named place with no recipe ("at the post office") is drawn with the nearest recipe and its name on the sign,
  and logged in `out/<slug>/missing-places.txt` and `library/missing-places.txt`; review the draft's choice.
- **Adding a place** = adding a recipe to places.json (no code): walls, floor, veil, near, ambience, words, and
  `items` from the pieces in place.tsx: win, shelf, counter, board (white/menu/screen/notice/mirror/poster/film/
  brick/panel), door, sign, frames, clock, string, panels, pendants, spots, lamps, sideShelf, sideBoard, sideDoor,
  table, desk, sofa, rug, tvunit, bed, ward, curtain, aisle, chiller, cart, treadmill, weightbench, mat, rope, seats,
  cooler, vending, popcorn, hood, plant, floorlamp, extra (a background person: stand/sit/back/walk/run/talk).
  Coordinates: `u` across the back wall 0..1, `v` down 0..1, `w` depth 0 (back wall) to 1; the cast stands at w 0.45.
  `"p": 0.6` = kept in 60% of seeds, `"alt": [...]` = one of these. Render one shot of each new place before use.

## Outdoor scenes (the generator)

`"set": "scene", "opts": {"kind": "park", "seed": 12}` builds an open-air place from a recipe in
`src/engine/sets/scenes.json`: park, street, schoolyard, underwater, beach, forest, farm, parking, airfield, estate,
marina, mountains, snow,
desert, jungle, volcano, moon, mars, alien, castle, enchanted, prehistoric, outdoor (plain fallback). (A spaceship
interior is an indoor place: `"set": "place", "opts": {"kind": "spaceship"}`, stars in its window.)
Same camera, cast and prop rules as `city` (the cast stands on the ground at the front; props sit at their feet).
- `seed` mirrors the layout, picks colours and keeps/drops optional pieces (one seed per place per episode).
- `time`: `day`, `dusk` (default, the house look) or `night` (also `night: true`): sky, sun or moon and stars, lit
  windows, lamps and car lights. `sign: "ZOO"` puts a name on the recipe's empty sign. `crowd: 0..1` background people.
  `weather`: `snow`, `rain`, `ash`, `bubbles` or `none` (the recipe's own by default: snow falls in snow, ash in volcano).
  `underwater` has water for a sky (light shafts, bubbles, fish), `moon` outer space (stars, nebula, Earth) and
  `alien` a two-moon sky; these three ignore `time`. Weather also has `fireflies` (enchanted).
- Items deeper than the cast (d > 0.55) are drawn in front of them, but never where a cast member stands.
- **Show the thing the line is about.** `opts.add` drops objects into any scene, placed exactly (never mirrored):
  `"opts": {"kind": "parking", "add": [{"k": "sportscar", "u": 0.58, "d": 0.5}]}`. Hero objects: `sportscar`, `jet`
  (`fly: true` in the air), `helicopter` (`fly`), `yacht` (in a water band), `mansion`, plus `hangar`, `controltower`,
  `fountain`, `pool`. Places built around them: `airfield` (runway, hangar, tower, a jet with its steps down),
  `estate` (mansion, fountain, drive), `marina` (yacht, harbour). draft.py does this on its own: "Lamborghini",
  "Ferrari", "supercar", "private jet", "plane", "helicopter", "yacht", "mansion", "villa" put the shot where the thing
  lives with the thing beside the cast. "Buy a ___" for something with no drawing yet is listed in
  `library/missing-things.txt`: add it as an item in scene.tsx and to THINGS in draft.py.
- **Auto-detection** (draft.py): each recipe's `words` mark a chapter's scene ("picnic", "crosswalk", "sandcastle").
  An unnamed outdoor place ("at the zoo", "the lake", "the stadium") is drawn as the closest scene with its name on a sign.
- **Adding a scene** = adding a recipe to scenes.json (no code): words, time, sky (`underwater`, `space` with
  `planet` earth|ringed|red, `alien`), weather, amb, clouds,
  `layers` on the horizon (hills, mountains, treeline, skyline, roofs, dunes, volcano), `ground` bands back to front
  (grass, dirt, sand, road, lot, pave, field, water, snow, rock, moon (craters); `d0`..`d1`), and `items` (tree pine (snow) bush
  flowers rock log bench lamp car house shop fence swing slide hoop goal parasol towel sandcastle ball lifeguard boat
  barn silo hay tractor cone hydrant bin mailbox trafficlight busstop sign tent campfire cactus palm tumbleweed
  snowman cabin sled flag fern vines coral seaweed fish (h height, n school) shell chest rocket (fire) ufo (h, beam)
  rover crystal mushroom (glows) castle dragon (h, flies; fire) dino (walks) cave torch extra). Coordinates: `u` across 0..1 (the frame shows about 0.12..0.88), `d` depth 0
  (horizon) to 1 (frame bottom), the cast at 0.55; `s` scales a big thing (a school: 3). Render one shot first.

## When the kit lacks something

Stay code-drawn: an indoor place is usually a `place` (a recipe, or `generic` with a `sign`); outdoors use
`stage`/`city`/`rooftop` with the closest props, a `sign` or `label` naming it, or `schematic` as a diagram. An object
that comes back in many videos is worth adding to the engine properly (a prop in `ledger.tsx`, a piece in place.tsx).
