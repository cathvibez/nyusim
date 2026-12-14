# Playtest feedback plan (PR #9 playtest, 2026-12-13)

Source: the playtest notes tracker (notes #9-1 … #9-7). Each phase is one PR unless noted, and it must pass the six design lessons:
- one idea per screen
- guide gradually
- device-aware controls
- one concept per mechanic
- real places where they are
- findable from a fresh save

| Phase | What | Notes | Size |
|---|---|---|---|
| 0 | Make the subway findable (inside PR #9, approved) | #9-2, #9-5, #9-7 | S–M |
| 1 | Clarity pass: short intro, device-aware controls, one "Run" | #9-1, #9-6 | S |
| 2 | Orientation Week: guided progression | #9-3 | L (design doc + 2 PRs) |
| 3 | Contacts app, with Tourist Dad driving the photo quest | #9-4 | M |
| 4 | Character select (later) | #9-1 (the "$40, cracked phone" line) | M |

## Phase 0: Make the subway findable (before PR #9 merges)
- **Map reaches 6th Ave.**
  - Re-download OpenStreetMap with a wider box to the west (about 120 m more) and re-bake `wsp-map.json`.
  - Move the W 4 St entrance to its real corner: 6th Ave & W 3rd St, by the basketball courts.
  - The camera bounds, the drawn map and the travel pins all follow.
- **Unlock as 3 short cards:**
  1. "🚇 Subway unlocked!"
  2. "$5.80 left on it. That's one ride."
  3. "Show me →": closes the cards, opens the map centered on the station, with a pulsing ring.
- **The 🚇 pin pulses** on the map until your first visit.
- **Acceptance test:** from a fresh save (no teleporting), pick up the MetroCard, follow the cards, walk to the station and get in. Repeat once without the MetroCard, using only the map.

## Phase 1: Clarity pass
- **Intro:** one beat.
  - It reads: "It's orientation week. You just got to NYU. The park is the middle of everything."
  - It has one button.
  - It drops the mini-game list and the controls line.
- **Controls hint:**
  - A small card in the bottom left.
  - It shows keyboard keys on a laptop (WASD · Shift run · E talk · M map) and "Drag to move · tap 💬" on touch.
  - It switches on the last input used, fades after you've moved a bit, and stays in "How to play".
- **One "Run":**
  - Hold Shift on a keyboard; on touch, the Run button toggles it.
  - Remove the hidden "push the joystick past the edge" sprint.
  - Rename "sprint" to "run" everywhere: HUD, help, tips.
  - Keep one energy bar.

## Phase 2: Orientation Week (progression)
Start with a design doc for the user to review, then build in two PRs: the framework, then content.
- **Framework:**
  - A `quest` state: day plus step.
  - One objective at a time in the HUD, with an arrow or a map ring to the target.
  - Places and mini-game badges stay hidden until introduced (an NPC mentions them, or you walk by).
  - Existing saves skip ahead with everything unlocked.
- **Draft days** (open for discussion):
  - **Day 1, Arrival:** intro, then Maya at Kimmel ("you look lost"). Get the map, find Silver for check-in (Officer Reggie), then lunch at Sami's (Lunch Rush unlocks).
  - **Day 2, Registration:** Albert at Bobst, then your first race to class (Next Class unlocks).
  - **Day 3, Park life:** chess, Piano Guy, squirrels and look-alikes are discovered by exploring. Badges appear as you approach.
  - **Day 4, The city:** the MetroCard and subway, Tourist Dad's tips, and the photo album.
- **Decided (2026-12-14):**
  - **A day ends with the in-game clock.**
  - **Must-do tasks** have to be finished that day. If the clock runs out, you replay that day from its start, like retrying a boss fight.
  - **Optional tasks**, like the photos, can be done any time.
- **Still open:** can players skip the tutorial?

## Phase 3: Contacts
- A **📇 Contacts** phone app. NPCs share their number once you've earned it, through friendship or a quest step.
- **Tourist Dad:** his contact reveals the five photo spots (the album shows them, and the map marks them) instead of the album listing them up front.
- **Hints by text:** contacts send short texts as hints ("Sami: cart's open till 3 🥙"), replacing walls of pop-up text.

## Phase 4: Character select (later)
- Choose a starting student: name, look, and a backstory line. For example, "$40 and a cracked phone" is one of several backstories.
- This needs art from the sprite pipeline, so it's parked until there are character sheets.
