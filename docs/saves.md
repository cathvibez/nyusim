# Save compatibility

## What resumes

The main game reads and writes one JSON object under `nyusim.save.v1` in `localStorage`. A reload or deployment at the same origin keeps that record in the same browser profile. The origin includes the scheme, host and port. A page path, query string or build SHA alone does not create a new storage area. Localhost, GitHub Pages and Vercel each have separate progress. Check the profile and address before diagnosing a reset.

| Entry point | Storage and lifetime |
| --- | --- |
| Normal play, including `?free` and `?view=` | The main save. [WorldScene](../src/scenes/WorldScene.ts) restores the clock and position, checkpoints periodically and saves on page exit. |
| In-progress JFK arrival | `nyusim.jfk.v1` in the tab’s `sessionStorage` keeps completed steps through a reload. `nyusim.flightSeen.v1` in `localStorage` tracks the opening. The JFK handoff applies the transfer once, then removes the airport checkpoint. |
| `?jfk` previews and `phone.html` | The airport preview skips the normal arrival checkpoint and transfer. The phone workshop uses disposable state. |
| `?week=2` through `?week=19` | Separate `nyusim.weekPreview.<day>` keys in `sessionStorage`. |
| Development `?story` and `playtest.html` | Separate `nyusim.storyPreview` and `nyusim.practice` keys in `sessionStorage`. |

Use an isolated profile or a dedicated preview key for test checkpoints. A regular play link can update the main save. If the main save fails to load, the park intro marks the session as temporary. Automatic checkpoints leave the original record intact so a subsequent reload can retry. An explicit save reset erases it.

## Migration contract

[SaveData and the loader](../src/game/state.ts) define the schema. Keep the key stable across builds. Give new fields defaults or handle their absence, and migrate changed representations on load. Keep the clock and position in `spot`, the day’s starting values in `dayStart`, and the orientation task baseline in `dayTasks`. Keep input, renderer and UI objects in memory.

- A missing map version means the original layout. Version 2 moves saved positions 150 meters east. `calendarTimes` marks reminders and saved contact times converted to absolute game minutes.
- Legacy minute-based passes become inclusive start and end days. Live and morning cards use their own clock and balance. Redo Day restores the morning clock, wallet and card.
- Grade-only saves gain a coursework unit for each recorded course. Older units gain an exam slot, preserving completed and past exam dates. Migrate the morning’s lecture records independently so a replay can undo today’s class.

## Retest an upgrade

1. Start an older build in a disposable profile. Record the build identity, origin, day, story goal, wallet, pass dates and balance, class schedule and a homework draft. Reload and check them.
2. Serve the next build at the same origin. Reuse the same profile, check the new build identity and compare progress. Reload again to catch migrations applied twice. Check Redo Day against the original morning values.
3. Open a separate profile or change ports and check that each origin retains its own record. Return to the original profile and origin to verify the first save.

`npm run test:rules` exercises the loader against stored JSON and checks replay and migration behavior. [Browser QA](qa.md) also checks the JFK handoff, reloads, coursework drafts and preview isolation.
