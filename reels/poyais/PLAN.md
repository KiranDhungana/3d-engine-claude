# Poyais: long-form plan (GATE 1)

Script: 157 spoken lines, 1,259 words (not ~1,700), so about **8.5-9 min** spoken, plus 7 chapter cards of about 3 s each.
The script is in `reels/POYAIS-SCRIPT.txt`. The chapter titles are kept out of the voice in `chapters.json`.

## Hook (line 1)
- **Theirs (recommended):** "A man once invented an entire country… and convinced hundreds of people to move there." It passes the hook check, and line 2 ("He created maps…") follows straight on from "A man".
- A. *Act already done:* "A man sold land in a country that didn't exist… and hundreds of people moved there."
- B. *You in it:* "Imagine selling your house to move to a new country… and finding nothing but jungle."
- C. *Impossible claim:* "Hundreds of people sailed to a country that never existed."

## Sets (built once, reused across chapters)
1. **London hall:** panelled walls, chandelier, a giant Poyais map on the wall and a lectern.
2. **Bond office:** a counter, ledgers, coin stacks, Poyais bonds and a big 3D "£200,000".
3. **Desk close-ups:** the map, the Poyais banknotes, the promotional book and a seal.
4. **Dock:** a pier, a two-mast brig, crates, and families boarding.
5. **Ship deck at sea:** rail, mast, ocean, and families looking out.
6. **Mosquito Coast:** an empty beach and jungle edge, in day, dusk and rain, with lean-to shelters added in chapter 5.
7. **Rescue ship** offshore (this reuses set 4's brig).
8. **Teal studio** for explainer beats: big numbers (1822, 70, 200, 150+, 1845), "no internet" and the travel time.

## Cast
- **MacGregor:** a new Blender person in an 1820s officer coat with epaulettes, a sash and sideburns, built with people.py.
- **Settler family:** joe, maya and kid.
- **Investors:** poisson, dealer and walt.
- **Clerk:** ken.
- **Crowds:** far-away figures.

Every body moves with mocap. The camera on moving shots is the operator camera. Light comes from world.js sky light and scanned surfaces.

## Per chapter (shots last 4-8 s; about 105 shots in all)
| Part | Lines | ≈ length | Sets | Notes |
|---|---|---|---|---|
| Intro | 18 | 1:05 | 1, 3, 4, 6 | Cold open on MacGregor slamming the map onto the table, reframed. Then a montage: map, notes, land deed, investors. Settlers on the empty shore. Title card "Gregor MacGregor". |
| 1 A Country Nobody Had Heard Of | 19 | 1:10 | 1, 8, 6 | MacGregor arrives in London. A "paradise" fantasy version of the shore (bright, golden). The title on a big 3D card. |
| 2 The Perfect Fake Country | 24 | 1:25 | 3, 1 | Close-ups of the props. St. Joseph as a fake painted city on the map. A "you" shot: the businessman's point of view at the table. |
| 3 The Money Starts Pouring In | 17 | 1:00 | 2, 3 | A big £200,000 counter. A queue of farmers and families. Money swapped for Poyais notes. |
| 4 The Journey to Paradise | 23 | 1:20 | 4, 5, 6 | The Honduras Packet with "70" in the scene. A storm or long sea. The coast reveal: wilderness. |
| 5 The Terrifying Discovery | 21 | 1:20 | 6, 7 | Sombre: rain, shelters, an empty supply crate, sick people seen lying under cover (no bodies, no comedy). The rescue ship. "150+". MacGregor still in Europe. |
| 6 The Most Unbelievable Part | 16 | 0:55 | 1, 8 | Newspapers. MacGregor walks free. A Paris version of the hall. "1845, Caracas". |
| 7 How Did Anyone Believe Him? | 21 | 1:10 | 8, 3 | Studio explainers. Ends on the fake map; the loop. |

## Long-form adaptations
- 16:9 works in the `reels/poyais` copy, tested with a 1280x720 still. Shots are about 4-8 s long.
- A chapter card is shown on screen over a 2-3 s pause in the voice.
- The YouTube chapter timestamps come from the voice timings.

## Render estimate (about 9 min, so about 15,900 frames at 30 fps; rendered at 1280x720, scaled to 1920x1080)
| Setting | Per frame | Total |
|---|---|---|
| Full motion blur (MB=6) | ~1.2 s | **~5.3 h** |
| Lighter blur (MB=3), recommended | ~0.7 s | ~3 h |
| Draft, no blur (MB=1) | ~0.35 s | ~1.5 h |
| Native 1920x1080 render, MB=6 | ~2.7 s | ~12 h |
| CPU (swiftshader) | many times slower | not practical |

Rendering chapter by chapter (`render.mjs video` takes from and to) saves each finished chapter at about 20-50 min each, and they are joined at the end.
**The GPU is full right now** (5.9 of 6 GB, a Python process, likely filter_subtitles.py). Please free it before rendering.

## Cost
- Gemini voice: about $0.10-0.15, in 8 calls (one per chapter).
- Authoring the shots is a big job (about 105 shots), done chapter by chapter: one check and one contact sheet per chapter.

## Facts (checked; no errors found)
| Claim | Finding |
|---|---|
| £200,000 loan, 1822 | Raised in London in October 1822. ✔ |
| Honduras Packet, about 70 aboard | It sailed from London in September 1822 with about 70. ✔ |
| "Nearly two hundred more" from Scotland | The Kennersley Castle left Leith in January 1823 with about 180-200. ✔ |
| "More than 150 died" / "more than a hundred" | Most sources say at least 180 of about 250 died, so the script's figures are conservative but true. ✔ |
| Rescue from British Honduras | The Mexican Eagle from Belize took survivors there. ✔ |
| France | The Nouvelle Neustrie company (1824). He was tried in Paris in 1826 and acquitted. ✔ |
| Died in Venezuela, 1845 | He died in Caracas, 4 December 1845. ✔ |
