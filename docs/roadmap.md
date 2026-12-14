# NYU Sim roadmap

Feedback lives in the playtest notes tracker; the detailed plan for the PR #9 playtest is `docs/playtest-plan.md`.

## Now
- **PR #11, Orientation Week must-dos:** behind `?dayretry`, built on the day system already in `main`.
  - A day ends at midnight, or when you sleep at Goddard Hall (your dorm).
  - Unfinished must-dos replay the day.

## Done
- **PR #9, subway:** merged and live. W 4 St at its real 6th Ave entrance, the 3-card unlock that shows it on the map, the interactive station and ride, Polaroids.
- **Day system in `main`:** Day N on the clock, Redo Day and Start Day N+1 in the pause menu, 8:00 AM mornings.
- **PR #10, clarity pass:** short intro, device-aware controls hint, one Run.

## Next
- **Assign tasks to days:** decide which tasks are must-dos on which day, in `src/content/days.ts`. *(Parked by the user, 2026-12-14: "let's do it later".)*
- **Guided first day:** one goal at a time with an arrow to it, and places and mini-games unlocking through the story.
- **Turn on days for everyone:** `FEATURES.dayRetry = true` once the days feel right.

## Later
- **Contacts app (Phase 3):** NPCs give you their number. Tourist Dad reveals the photo spots.
- **Character select (Phase 4):** "$40, cracked phone" becomes one of several backstories. Needs new character art.
- **Photo spots still marked "coming soon":** Brooklyn Bridge, Summer Streets (Park Ave, free Citi Bike), Bethesda.
- **Mini-games on the personal site:** a `?play=<game>&embed=1` mode in an iframe.

## Open questions
- Can players skip the guided first day?
