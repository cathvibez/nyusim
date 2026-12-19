# NYU Sim — Workspace Design & UX Preferences

Always follow these user design preferences across all scenes, mini-games, and UI work in this repository:

## 1. Visual-First, Diegetic Game Design (Not Text Menus or Form Buttons)
- Prefer **interactive visual scenes and diegetic game boards** over text-based menus or grids of standard UI buttons.
- For cooking/serving/counter mini-games (inspired by *Good Pizza, Great Pizza*, *Cooking Fever*, and *Papa's Pizzeria*):
  - The physical workspace (steam-table hotel pans, stainless-steel counter, squeeze bottles, ice cooler, foil platter) **is** the UI — make interactive stations look like physical dishes/containers you scoop from or squeeze, NOT generic clickable buttons.
  - Make food and dish artwork **large, appetizing, and immediately readable** inside its container/pan.
  - Give tactile feedback on interaction (scooping animation, bottle tilt & sauce drizzle, platter slide-up, subtle audio/visual pop).
  - Do **not** stamp dollar amounts (`$9`, `$10`, `$1`, etc.) onto ingredient/food prep stations; keep pricing where payment happens (register / menu / checkout).

## 2. Minimal Text Instructions & Zero Shortcut Clutter on Tutorials
- Avoid walls of text rules in briefings or tutorials. Use **short visual icon strips** and **in-context visual guides** (e.g., gentle glow/pointing cue on the first action) so players learn by doing.
- Do **not** show confusing keyboard shortcut strings (like `1–4 · W · H · D · Enter`) on tutorial/briefing screens or stamp key numbers onto visual game objects. Keyboard shortcuts may still work silently in the background if helpful.

## 3. Economy, Purchases & Day Consistency
- **Confirm before purchasing:** Always ask the player to confirm (showing total cost and remaining wallet) before deducting money in vending machines, shops, or paid interactions.
- **Day tracking & passes:** Track the current in-game day consistently across HUDs; time-limited passes (such as the 7-Day Unlimited MetroCard) must be day-based and deduct **$0.00** when used while active.
- **Redo Day:** Redoing a day must restore the clock, wallet, and MetroCard back to their exact original start-of-day values.

## 4. Visual Polish & Art Consistency
- Before generating art, choose the [anti-aliasing workflow](docs/concepts/asset-pipeline-guide.md#anti-aliasing-for-cinematics). Default to smooth edges across every layer of cutscenes and videos, including scenery, characters, effects and transitions. Check moving shots on desktop and touch.
- Keep shared gameplay sprite sheets pixel-crisp. Apply cinematic filtering to a separate render or copy and restore nearest-neighbor sampling when pixel-art gameplay resumes.
- Reuse existing pixel-art sprites and match the game's warm palette + crisp `#2e2a3a` outlines.
- Keep camera perspective (front-on 3/4 oblique), lighting (top-left light, SE shadows), pixel density, and landmark proportions consistent — avoid tilted isometric sprites sliding on straight streets or undersized hero landmarks.

## 5. Working in this repository

- Read the [game README](README.md), check `git status --short` and preserve unrelated changes. Use the [documentation index](docs/README.md) for plans and references. Compare the [park concepts](docs/concepts/README.md) before changing the art.
- Give players one clear next action. Use the same names across the HUD and phone. Make actions discoverable on touch as well as keyboard.
- Follow the existing strict TypeScript style. Keep dialogue and definitions in `src/content/`, game rules in `src/game/` and DOM controls in `src/ui/`.
- Keep one simulation in [WorldScene](src/scenes/WorldScene.ts). Both views share movement, collisions, the clock and NPC state. Keep the player's position and route intact when switching views. Keep the [fountain playground](compare.html) separate from saved gameplay.
- Use meters for movement and travel. Phaser converts meters to pixels with `S` from `src/config.ts`. Three.js maps the ground to the XZ plane with Y up.
- Preserve the save key, supply defaults for older saves and migrate changed fields in `src/game/state.ts`. Keep transient UI and renderer objects out of saves.
- Restore input and HUD visibility on exit. Release owned listeners, timers, textures and graphics resources when a feature shuts down.
- Use relative asset URLs for GitHub Pages. Update `scripts/bake-map.mjs` for map import changes, review the generated JSON diff and preserve attribution.

## 6. Verification

- Use Node 22.12+ and `npm ci` for a clean install. Run `npm run typecheck` while iterating and `npm run build` before handing off code changes. The build includes the type check.
- Run `npm test` for changes to rendering, loading or input. It builds the game and runs the [browser tests](scripts/views.test.mjs). See the [setup instructions](README.md#run-locally) for browser installation.
- Play through the affected flow in `npm run dev`. Use a temporary browser profile for a fresh save, then reload to verify progress.
- For rendering and input changes, test both views on desktop and a narrow touch viewport. Switch views while walking, zoom, tap an NPC, sit on a bench, open the map and return from the subway. Check for stuck keys, hidden controls, duplicate canvases and console errors.
- Reload once in each view. The loading window should stay up until the selected view has drawn its first frame. Check that the last choice survives a normal visit without a `view` parameter and that losing WebGL restores Classic.
- For asset or loading changes, use `npm run preview` after building. Verify the game and `compare.html` load their assets. Report what you tested and any gaps.

## 7. Commits and reviews

- Keep each commit focused on one change that can be reviewed and reverted independently. Stage files deliberately and check `git diff --cached` and `git diff --cached --check`.
- Write a short imperative subject naming the behavior and where it changes. Examples include `Keep NPC taps aligned when zooming the park camera` and `Restore the park HUD after leaving W 4 St`. Avoid vague subjects like `Fix bugs` or lists of unrelated edits.
- For nontrivial work, leave a blank line after the subject. Explain the problem, why the approach works and any save compatibility or performance tradeoffs. Include the checks that passed.
- Give reviewers reproduction steps and before and after screenshots for visual changes when possible. Pushes to `main` deploy to GitHub Pages.
