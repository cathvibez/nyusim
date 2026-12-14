# NYU Sim roadmap

Feedback lives in the playtest notes tracker; the detailed plan for the PR #9 playtest is `docs/playtest-plan.md`.

## Now
- **PR #11, Orientation Week Days 1 and 2:** behind `?dayretry`, built on the day system already in `main`.
  - Jess (orientation leader) hands you the checklist; the phone gets a ✅ To-do app with a badge.
  - Day 1: get your NYU ID (Kimmel), check in at Goddard, lunch at Sami's. Day 2: find Silver, register on Albert at Bobst.
  - Missed must-dos replay the day, with in-character "dang it" lines that name the next step.
  - A replay undoes that day's must-dos too (eat lunch again, get the ID and check in again). What you learned stays: Lost & Found finds, photos, friendships. Money, clock and position go back to the start of the day.
  - The pause menu's Start Day N+1 checks today's must-dos like going to bed does.

## Done
- **PR #9, subway:** merged and live. W 4 St at its real 6th Ave entrance, the 3-card unlock that shows it on the map, the interactive station and ride, Polaroids.
- **Day system in `main`:** Day N on the clock, Redo Day and Start Day N+1 in the pause menu, 8:00 AM mornings.
- **PR #10, clarity pass:** short intro, device-aware controls hint, one Run.

## Next
- **Days 3 to 5:** park life and joining a student club (Day 2 or 3), the city (Day 4), and a CAS welcome speech at Madison Square Garden (Day 5).
- **Day 5 speaker:** an original, fictional famous alum, e.g. a Tony-winning musical-theater CAS grad with their own name, look and voice. Not a real person, and not a parody of a real person's name, likeness or signature lines.
- **Hide things until the story reaches them:** the map, map pins, phone apps and mini-game badges, per the Day 1 design doc.
- **Time of day and seasons:** morning to night shading; spring, summer, fall and winter plants.
- **Real classes:** only listed on Albert once they're built.
- **Guided first day:** one goal at a time with an arrow to it, and places and mini-games unlocking through the story.
- **Turn on days for everyone:** `FEATURES.dayRetry = true` once the days feel right.

## Later
- **Contacts app (Phase 3):** NPCs give you their number. Tourist Dad reveals the photo spots.
- **Character select (Phase 4):** "$40, cracked phone" becomes one of several backstories. Needs new character art.
- **Photo spots still marked "coming soon":** Brooklyn Bridge, Summer Streets (Park Ave, free Citi Bike), Bethesda.
- **Mini-games on the personal site:** a `?play=<game>&embed=1` mode in an iframe.

## Open questions
- Can players skip the guided first day?
