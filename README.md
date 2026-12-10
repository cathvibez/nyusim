# NYU Sim: Survive the Square

A lightweight browser game set in Washington Square Park, mapped at real street scale from OpenStreetMap.
Flat 2.5D "illustrated map" style: the map (streets, buildings, lawns) is drawn in code from real data,
and characters, trees, landmarks and props use a custom pixel-art sprite pack (`public/sprites`, generated with Nano Banana).
Characters without a sprite yet (Officer Reggie, the chess hustlers, the tourist dad) are drawn procedurally.

Fan-made and unofficial. Not affiliated with New York University. All characters are fictional.
Map data © OpenStreetMap contributors (ODbL).

## Play

**https://cathvibez.github.io/nyusim/** (auto-deploys from `main` via GitHub Actions)

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/ (deploy anywhere)
```

## Controls

WASD / arrows move · Shift sprint · E talk · P phone · M map · mouse wheel or +/− zoom.
Mobile: on-screen joystick, 🏃 sprint, 💬 talk.

## What's in it

| Thing | Where |
|---|---|
| ♟️ Chess hustlers (Teddy $5, Miss Vee $10, The Professor $20, with time odds) | SW corner chess tables |
| ⏱️ 15-Minute Dash: race to class before :00 | Phone → Next Class |
| 🗓️ Albert registration rush | Bobst computer, or Phone → Albert |
| 🥙 Sami's halal cart (sprint buff) | Washington Sq South & LaGuardia |
| 🛡️ Officer Reggie (friendship unlocks a stairs tip) | Silver Center entrance |
| Piano guy, TikTok interviewer, tourist dad, lost first-year | Around the park |

## Code map

- `scripts/bake-map.mjs`: turns raw OSM XML into `src/data/wsp-map.json` (meters, rotated so the grid is axis-aligned)
- `src/world/`: map rendering (`mapRenderer.ts`), collision geometry, procedural characters
- `src/scenes/WorldScene.ts`: player, NPC behavior, camera, interaction
- `src/content/`: NPC dialogue + course catalog (edit these to add jokes)
- `src/game/race.ts`, `src/minigames/chess/`, `src/minigames/albert/`: the three mini-games
- Scale/speed tuning: `src/config.ts`

To re-download map data: see the header of `scripts/bake-map.mjs`, then `npm run bake-map`.
