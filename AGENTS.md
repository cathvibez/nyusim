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
- Reuse existing pixel-art sprites and match the game's warm palette + crisp `#2e2a3a` outlines.
- Keep camera perspective (front-on 3/4 oblique), lighting (top-left light, SE shadows), pixel density, and landmark proportions consistent — avoid tilted isometric sprites sliding on straight streets or undersized hero landmarks.
