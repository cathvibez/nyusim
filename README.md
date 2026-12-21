# NYU Sim: Survive the Square

[Play the published game](https://cathvibez.github.io/nyusim/) · [Run locally](#run-locally) · [Art gallery](docs/concepts/README.md) · [Documentation](docs/README.md)

The [29-second opening flight](https://nyusim.vercel.app/?intro) plays whenever you open the homepage. Tap the picture for sound. Select **Skip** or press Escape to continue to JFK or your saved game. An in-progress JFK arrival resumes directly on reload. Reloading during playback restarts it from the beginning. On a fresh save, watch touchdown, reply to your family, then check your phone’s boarding pass and match the flight number to the JFK baggage claim board. Match three baggage tags, time your lifts, then balance seven pieces on the trolley. Strap one bag and steer through arrivals. Brake before the floor seam. You can meet June by baggage service, ask her to carry the shopping bag or hire a porter. Playtest the [baggage hall](./?jfk=claim) or [trolley puzzle](./?jfk=trolley) separately without changing your save. Reloading in the same tab keeps your completed airport steps. Play [driver pickup through Washington Square](./?jfk=driver) or [the first night at Goddard](./?night) without changing your park save. Open `./?jfk` to try the arrival directly. Open `./?intro` to replay it before continuing your save. [Watch the standalone flight](flight.html) to replay it on its own.

New students start in Classic. Follow the gold star or Phone → To-do through move-in, sleep at Goddard, then attend your first class at Silver to discover the Brooklyn photo trip. See the [playtest route](docs/world-progression.md). Existing saves keep free roam.

It's orientation week. Free roam starts with $40 by the Washington Square Park fountain. In a new story, Dad sends an additional $20,000 on the drive from JFK. Run to class, work a lunch shift at Sami's cart, or risk five bucks against Teddy at the chess tables.

![The playable 2.5D view from the fountain toward Washington Square Arch](docs/concepts/game-2.5d.jpg)

## Room 4B

[Wake up in Room 4B](./phone.html?screen=morning) or [try the dorm at night](./phone.html?screen=dorm) with a disposable save. Each new morning starts at home. Get up, open Calendar to check your schedule, and choose a class to attend or **Head outside** to explore. Closing Calendar keeps you in the dorm. After check-in, enter Goddard Hall to walk around at home. Tap the moon over the purple bed to sleep, the wardrobe to change outfits or the speech bubble to talk to Noor. Your first chat each day builds friendship. Finish a lecture to unlock that course’s notebook at the desks in Room 4B and Bobst.

## Phone workshop

Try the [homework](./phone.html?screen=homework) and [exam](./phone.html?screen=exam) previews. In the game, finish a lecture and open **Calendar → Homework & exams**. Homework is open-note and due by midnight two days later. Choose a desk in Room 4B or enter Bobst and choose **Study**. Tap the floor to walk or use the arrow keys. Pick a desk and work alone or invite up to two friends. They walk in and sit beside you to quiz you on your notes and give homework hints. Use **Change seats** to move to another table. Each new card takes five minutes and earns a second try on the matching exam topic. The first scheduled class at least six days after the lecture becomes the exam. Travel to class from Calendar, take a seat and finish before the bell. A missed or unfinished exam earns zero. Each answer saves automatically. Lectures, homework and exams count for 30%, 20% and 50% of the course grade once all three have scores.

Try [booking an advising appointment](./phone.html?screen=advising). In the park, open the Academic Advising email after registering, book a time, then use Calendar to find Bobst. Enter Bobst to meet Mr. Rivera and save his advice.

Open [the phone workshop](./phone.html) to try Home, Maya’s conversation and the JFK family chat side by side. Open [Albert on the phone](./phone.html?screen=albert) to practice registration. Change the viewport to check narrow or landscape layouts. Reset previews starts all three over. The workshop uses disposable sample data and leaves the game save untouched.

New phone screens should use `openHandset` in [handset.ts](src/ui/handset.ts). Conversations share `phoneThread` and `bubble`. Add new preview cases to [phonePreview.ts](src/phonePreview.ts) and check the phone workshop test in `npm test`.

## Explore the Square

After the first morning, use **Classic / 2.5D** at the top of the screen to change views, even while walking or sitting on a bench. Both views share your route, wallet, clock and progress. The game remembers your choice in this browser.

- **Classic** starts new players on the original illustrated map.
- **2.5D** puts the same pixel characters in a Three.js park. The camera follows your student at a fixed angle facing north. Shadows move as the day passes, and the lamps switch on at dusk. If WebGL 2 is unavailable, play continues in Classic.

In 2.5D, stop near Goddard Hall, Silver, Kimmel or Bobst and choose **View** followed by the building name. The camera looks across the street from the park. Zoom in for a closer look. Start walking or choose **Back to park** to return to the north-facing camera.

In either view, walk along the sidewalk near a campus entrance. Press **E** or tap the door icon when **Enter** appears. Goddard takes you to Room 4B after check-in, Silver brings you to Reggie, Kimmel has the ID desk and Bobst has the public computer.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Walk | WASD or arrow keys | Drag the joystick or tap a character to approach |
| Run | Hold Shift | Tap the runner to toggle |
| Talk, sit, stand or interact | E or Space | Tap the speech bubble |
| Advance dialogue or choose an answer | E, Enter or Space, then 1–9 for a choice | Tap the text or an answer |
| Open the backpack | B | Tap 🎒 Backpack |
| Open the phone or map | P or M | Tap Phone or Map |
| Zoom | Scroll or use + and − | Pinch |
| Pause | Esc | Tap the pause button |

Open **Map** and pick a destination to compare travel times on foot, running or by Citi Bike. Trips use the in-game clock.

- **At the fountain**, meet Piano Guy or chase the squirrel that stole Ari’s AirPods. Catching it puts the AirPods in your backpack. Follow the purple arrow to Ari and give them back to earn the reward.
- **Open 🎒 Backpack** to inspect your belongings, cards, park finds and items you’re carrying for friends. Tap the stack of books for the Park notebook and clues to missing finds.
- **At the Arch**, enter the look-alike contest and take your first Polaroid.
- **At W 4 St station**, look for the green globe lamps. Your view follows you underground. Get through the turnstiles, check the arrivals board and walk or tap through an open train door to hunt for your DUMBO photo.
- **On the phone**, use **Calendar** to attend class and **Albert** to register. A dash is available when walking would make you late. The Bobst computer also runs Albert.

### A day in the Square

New games start at 8 AM. Exploring until midnight takes about 25 real minutes, with sunset around minute 16. Conversations, the backpack, the phone, the map and pause menu stop the clock. Travel and completed activities have their own time costs.

Sit on a park bench and choose **Wait** (T) to watch the light change until noon, sunset or night. Choose **Goddard Hall** on the map to sleep early, or use **Pause → Start Day**. At midnight, finish your active game or trip, review your day and wake up outside Goddard at 8 AM. Your wallet, MetroCard and unfinished reminders carry over.

Progress saves automatically in this browser's local storage. Reload to resume. **Pause → Redo Day** restores the day's starting clock, wallet and MetroCard. **Phone → Settings → Reset save data** erases the whole save.

## Run locally

Use Node.js 22.12 or newer and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the URL Vite prints, usually [localhost:5173](http://localhost:5173/). The map and sprites are checked in, so you can play without fetching map data or generating art.

Open `./?view=2.5d` or `./?view=2d` on that server to start in a particular view. On a full reload, the loading window fades out after the selected view draws its first frame. If the 2.5D download stalls, choose **Continue in Classic** after five seconds. Saves are specific to the browser, host and port.

For a quick lighting study, open [the fountain playground](compare.html) at `./compare.html`. Its time slider works independently of your save. The link under the style tabs launches the full game in Classic or 2.5D. The orbit camera is exclusive to the playground.

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Check TypeScript without generating files |
| `npm run build` | Type-check and build the static site into `dist/` |
| `npm run preview` | Serve the last production build locally |
| `npm run qa` or `npm test` | Build, check game rules and run isolated browser tests. See [QA coverage and reports](docs/qa.md). |
| `npm run qa:perf` | Measure startup, walking FPS, frame gaps, view and station transitions, and JS heap growth |
| `npm run qa:visual` | Build and compare desktop and touch screenshots of the map, phone and trolley |
| `npm run test:rules` | Check the MetroCard and Redo Day without launching a browser |

The tests use Playwright's Chromium or an installed copy of Google Chrome. If neither is installed, run `npx playwright install chromium` once. The suite serves the build under `/nyusim/` and checks switching views, a station visit, touch input, loading recovery, WebGL recovery and the fountain playground.

[GitHub Actions](.github/workflows/deploy.yml) builds and deploys `main` to GitHub Pages on push. The relative Vite base keeps assets working under `/nyusim/`.

## Where to make changes

| Area | Start here |
| --- | --- |
| Movement, interactions and cameras | [WorldScene](src/scenes/WorldScene.ts) and [tuning constants](src/config.ts) |
| Shared geography and character art | [Map data](src/world/mapData.ts), [collision geometry](src/world/geometry.ts) and [sprites](src/world/sprites.ts) |
| Playable views | [View switching](src/world/worldView.ts), [Classic](src/world/mapRenderer.ts) and [2.5D](src/world/three/ThreeWorld.ts) |
| Lighting and visual references | [Day and night](src/compare/dayNight.ts), [playground](src/compare/) and [concepts](docs/concepts/README.md) |
| Characters, dialogue, courses and collectibles | [Content](src/content/) |
| Saves, the clock and game rules | [State](src/game/state.ts) and [game logic](src/game/) |
| HUD, phone, pause menu and travel map | [DOM controls](src/ui/) and [styles](src/styles.css) |
| Mini-games and subway | [Mini-games](src/minigames/), [station](src/scenes/SubwayScene.ts) and [ride](src/scenes/SubwayCutscene.ts) |

The game uses TypeScript and Vite. Phaser runs the simulation and draws the illustrated view. Three.js draws the park in 3D. Both views use the same street layout and game state.

To refresh the map, create `data/raw/` and use the download command in [the map script](scripts/bake-map.mjs) to save `wsp.osm` there. Run `npm run bake-map` to regenerate [the map JSON](src/data/wsp-map.json). Coordinates are in meters, rotated to align the streets with the game axes. Check landmarks, entrances and saved positions after a rebake.

See the [documentation index](docs/README.md) for design notes and [AGENTS.md](AGENTS.md) for development, playtesting and commit guidelines.

## Credits

Fan-made and unofficial. NYU Sim is unaffiliated with New York University. All characters are fictional.

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL).
- [Pixel art](public/sprites/) generated with Nano Banana. See the [sprite prompts](docs/sprite-prompts.md).
- *Rhapsody in Blue* performed by the Paul Whiteman Concert Orchestra with George Gershwin, 1924. Recording from the Library of Congress National Jukebox.

- Park music by Kevin MacLeod ([George Street Shuffle](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1300035), [Bossa Antigua](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1700069)) and Jason Shaw ([Sideways Samba and Standard Jazz Bars](https://audionautix.com/free-music/JAZZ)). All four recordings are unchanged and licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Open **Phone → Credits** to choose a track or turn park music off.
