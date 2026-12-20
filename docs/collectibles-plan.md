# Collectibles plan: "Lost & Found"

> **v1 shipped with 8 items** (decided 2026-12-11): elm acorn, Garibaldi button, MetroCard (easy, $2);
> arch key, chess pawn (medium, $5); Bobst bookmark, Judson rope, potter's field bone (hard, no glint, $10);
> full set +$25 and the "Park Archivist" title. Emoji placeholders. Code: `src/content/collectibles.ts`,
> `src/world/collectibles.ts`. The table below is the original 12-item brainstorm.

Hidden items around Washington Square that you pick up by walking onto them.
The first time you find each one, a toast says **"Found 3 / 12 · Hangman's Elm Acorn"**.
The backpack holds your belongings. Its Park notebook tracks the eight finds and offers hints for the rest.

## Why it fits
- The map is real (buildings come from the map data and are drawn in 2.5D with depth by
  front edge). So anything *north of* a tall building is drawn behind it. That gives us
  "hidden behind buildings" for free: an item can sit in the blind spot and
  you only notice it from a corner sticking out, or when you walk back there.
- Every item can be a real piece of NYU or WSP trivia, which matches the insider tone.

## The items (12 to start, N is data-driven)
| # | Item | Where (real spot) | How it's hidden |
|---|------|-------------------|-----------------|
| 1 | Hangman's Elm acorn | Under the old English elm, NW corner of the park | Lots of trees around it, small sprite |
| 2 | Potter's field bone | A grass patch away from the paths (the park was a burial ground) | Out in the open, but nobody walks on the grass |
| 3 | Arch key | Behind the Washington Square Arch (north side) | Hidden behind the arch's upper part, which is drawn on top |
| 4 | Garibaldi's lost button | At the base of the Garibaldi statue | Next to the statue, faces away from the path |
| 5 | Holley's spectacles | Holley Monument | Behind the bust |
| 6 | Bobst stacks bookmark | Gap on the north side of Bobst Library | Behind a tall building |
| 7 | Overdue Kimmel ID card | Behind Kimmel Center, between Kimmel and the Judson buildings | Behind a building, in a narrow lane |
| 8 | Judson bell rope | Back of Judson Memorial Church | Behind a building |
| 9 | Chess pawn (a lost one) | Under the last table in the chess corner | Hidden among the chess sets |
| 10 | Wet MetroCard | In the fountain basin, edge of the spray | Under the water particles |
| 11 | Squirrel's stash (gold acorn) | Random bush, chosen each day | Moves daily, so it's a hunt every time |
| 12 | Violet torch pin | On top of the Silver Center or Stern step, only at night | Only shows at night on the game clock |

Optional set of 5 "Stern / Tisch / Steinhardt / Law / CAS" crests for a v2.

## How you find them
- **Pickup:** walk within about 0.8 m. Item pops, small chime, toast `Found N / 12 · <name>`, and a
  one-line insider fact (e.g. *"The elm is ~330 years old, older than the park. The hanging story is
  probably a myth."*).
- **Faint sparkle:** each uncollected item glints every few seconds, so a corner sticking out
  from behind a building gives it away. Turned off when Reduce flashing is on.
- **Hints** appear in the Park notebook. Tap Next clue to cycle through missing finds. Only items you have picked up appear in the bag alongside everyday belongings.
- **Rewards** include cash for each find, a $25 bonus for the full set and the Park Archivist title in the notebook.

## Implementation sketch
1. `src/content/collectibles.ts`: data array `{ id, name, emoji/sprite, at: Pt | 'daily-bush',
   hint, fact, onlyAt?: 'night' }`. Coordinates in map meters, same space as NPC spots.
2. `save.collectibles?: { found: Record<id, timestamp> }`, optional field so old saves load.
3. `WorldScene`: spawn sprites for unfound items with depth = y (so buildings occlude them
   naturally); check distance in `update()` (cheap: 12 items). On pickup: save, toast, chime,
   remove sprite.
4. Open **🎒 Backpack** from the HUD or press B to see progress, inspect finds and read clues.
5. Placement tool (dev only): `window.__drop()` logs the player's current position. Use it to
   place each item by walking there in game, and then confirm it's reachable using the
   existing pathfinder (`findPath` from a park entrance; fail the check if unreachable).
6. Tests: Playwright sim that walks (pathfinds) to every item, checks the toast text
   `Found k / N` increments, and checks that reload keeps the count.

## Open questions for you
- 12 a good number, or fewer (8) for v1?
- Should a few be *really* hard (behind buildings with no sparkle), or keep every one findable
  with patience?
- Reward: cosmetic, cash, or both?
- Sprites: emoji placeholders first, then a Gemini sprite sheet of 12 items (fits the existing
  pipeline)?
