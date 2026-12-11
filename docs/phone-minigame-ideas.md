# Phone mini-games: ideas for later

Parked so we can focus on polishing what already exists. Nothing here is built yet.

## The rule: one input path for both devices

- Every game is driven by a few big on-screen buttons or a single gesture. A tap on a phone and a click on a laptop are the same pointer event, so one code path covers both.
- Keyboard keys are just shortcuts that press those same buttons (a few lines, not a second version).
- One flexible layout that reflows from an upright phone to a wide laptop. No separate phone and desktop layouts.

## Current games, checked against the rule

| Game | Phone today | Notes |
|---|---|---|
| Lunch Rush | OK, all buttons | none |
| Look-alikes | OK, tap a face | none |
| Chess | OK, tap a square | make the board fill the width on phones |
| Squirrel Whisperer | OK, one button | none |
| Squirrel Heist | OK, joystick | none |
| Class Dash | check | swipe = arrow keys |
| Jazz Hands lanes | mostly OK | make the lanes bigger on phones |
| The Big Opening | too small | see the phone pads below |

## The Big Opening: phone pads

- Problem: the 15-key piano (C4–C6) gives each key about 26 px on an upright phone, which is too narrow to hit.
- Idea: each combo only uses 6–8 distinct notes. On narrow screens, show **only the keys the next combo needs** as 6–8 big pads (2 rows of 4), labelled with the note name. Before each combo, the pads relabel themselves (the clarinet's statement is in B♭, Gershwin's two answers are a step and two steps lower).
- On a laptop, keep the full piano with the keyboard letters.
- Shared: the same falling notes, the same timing data from the 1924 recording, the same judging. Only the key layout changes, about a 30-line change in `src/minigames/piano/bigOpening.ts`.
- Alternative: ask the player to turn the phone sideways for this game only.

## New mini-game ideas (all one-gesture or button-only)

1. **Swipe the MetroCard** 🚇: swipe at just the right speed ("Please swipe again"). Mouse drag or finger. Very NYC.
2. **Bobst Elevator Roulette** 🛗: pick floor buttons and dodge the packed floors. All taps.
3. **Dodge the Clipboard** 📋: slip past the petitioners and canvassers in the park by switching lanes (left, middle, right). Tap the screen sides, or use the arrow keys.
4. **Fountain Busker** 🎸: a 4-pad rhythm game for the street performers. Reuses the Jazz Hands engine, so it's a new setlist, not new code.
5. **Pigeon Standoff** 🐦: hold to guard your bagel, let go when the pigeon blinks. Press-and-hold works the same everywhere.
6. **Washington Square Photo Op** 📸: tourists hand you their phone. Drag to frame the Arch, tap to shoot. Scored on centering and no cut-off heads.
7. **Course Registration Panic** 💻: Albert opens at 8:00:00. Tap your classes in priority order before seats vanish. Pure buttons, and it ties into the chapters idea.

## Suggested order, when we come back to this

1. Big Opening phone pads (the game already exists).
2. MetroCard Swipe and Pigeon Standoff (the quickest, one gesture each).
3. Fountain Busker (reuses the rhythm engine).
4. The rest, as chapters and personas land.
