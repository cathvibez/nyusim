# NYU Sim QA

From the repository root, follow the [local setup](../README.md#run-locally), then run `npm run qa` or `npm test`. For a fast check while changing fares or day resets, run `npm run test:rules`.

Each run serves its own temporary production build so concurrent builds cannot replace assets mid-test. Every full run creates a timestamped folder under `qa-results/`. Open **report.md** for the failures first, then the complete list and timings. **results.json** contains the same checks for tooling. **build.log** captures TypeScript and Vite output. Browser failures include a screenshot when the page is still available. The command exits unsuccessfully on a failed check. A failed build skips browser tests so an old bundle cannot pass for the new one.

[Game QA](../.github/workflows/qa.yml) runs on pull requests and manual dispatch. Download the **game-qa** artifact within 14 days. The deployment workflow is separate. CI uses macOS and Chrome to match the reference screenshots and support H.264 playback in the morning scene.

## Identify the build under test

Open **Pause** and expand the build line to see the host and copy the full commit. The summary shows the short SHA, build environment and UTC build time. Compare them to `version.json` next to the game on that host. The JSON fields are `sha`, `environment`, `built` and the full `commit`. Local development uses the commit and time from server startup. Restart the server after switching commits and record any uncommitted edits separately.

For GitHub Pages, follow the run link in [deployment history](https://github.com/cathvibez/nyusim/deployments/github-pages). The [deployment workflow](../.github/workflows/deploy.yml) records the target URL, commit, build time and UTC deployment completion time in the run summary. Its verification job checks that the live metadata matches the uploaded artifact. If the game and host differ, reload and compare the full commit and build time again before starting the playtest.

## Coverage

| Area | Automated checks | Still needs playtesting |
| --- | --- | --- |
| Build and assets | Strict TypeScript, production build, HTTP errors in visited scenes under the Pages path | Slow networks and uncached first visits |
| Story and gameplay | Flight, JFK baggage, enrollment, dorm, first class, subway and DUMBO | Alternate choices, interrupted tasks, difficulty and pacing |
| Economy and saves | Confirmation, repeat payments, seven days of free rides, expiry, insufficient funds, Redo Day, legacy saves and reloads | Balance across a full week and every shop |
| Input and layout | Keyboard, touch emulation, rotation, narrow screens, NPCs, bench and map | Physical phones, browser chrome, one-handed reach and focus order |
| Rendering and audio | Classic and 2.5D transitions, WebGL recovery, animation frames, captions, mute and reduced motion paths | Art and animation quality, audio sync, contrast, screen readers and real-device frame rates |
| Reliability | Page exceptions, console errors, failed HTTP responses and selected loading recovery paths | Long sessions, offline behavior, Safari and Firefox |

## Performance QA

Run `npm run qa:perf` for a production build and both performance profiles. Full QA includes these profiles. A normal run reports performance warnings separately from failed tests. Use `npm run qa:perf -- --strict` on a consistent machine to fail on any warning. Missing measurements, stalled movement, a changed canvas count or browser errors fail either mode.

The performance section of **report.md** shows the results. The linked JSON files include individual frame intervals, transition samples, viewport, browser version and the [thresholds used](../scripts/performance.mjs). The times under **Checks** measure test duration.

| Measurement | How to interpret the initial warning thresholds |
| --- | --- |
| Classic startup | More than 5 seconds from navigation to the loading screen's ready signal in a fresh free-roam context. The opening film is skipped. |
| Walking | Below 30 FPS rounded to one decimal, a 95th percentile frame interval over 50 ms, or any interval over 150 ms. Each view gets a half-second warmup and three seconds of Phaser post-render samples. 2.5D also requires a new Three.js frame. |
| View switches | More than 3 seconds for the first switch to 2.5D or 500 ms for a subsequent switch. Measure from click to the first post-render with the requested view. |
| W 4 St | Over 1 second from the entry or exit key to the new scene's post-render. Travel to the station is excluded. |
| Transition stalls | A gap over 100 ms during the first 2.5D switch or 250 ms during subsequent switches and station trips. Classic should keep drawing while the 3D scene is prepared. |
| Retained JS heap | More than 8 MiB growth after four round trips between views. Chrome collects garbage before each sample in Classic with both renderers cached. |

Repeat warnings with other games and builds closed. Compare runs on the same hardware and browser. Both profiles use keyboard walking for consistency. The 390 × 844 profile uses touch emulation for view changes. Headless frame callbacks measure game rendering cadence, not physical display refresh. These short heap samples exclude GPU memory and cannot establish a leak. Use a longer session and heap snapshots to investigate sustained growth.

## Review visual changes

Run `npm run qa:visual` for just the build and six screenshot comparisons. Full QA runs them too. The [reference images](../scripts/visual-baselines/) show the Washington Square map, phone workshop home screen and JFK trolley at 1280 × 720 desktop and 390 × 844 emulated touch. The tests use one pixel per CSS pixel and reduced motion. They wait for fonts and images and disable CSS animations at capture.

Each visual check links to its capture in **report.md**. If the changed area exceeds 0.2% of the viewport, the report links the reference and a diff with changed pixels in red. [The comparison](../scripts/visual.mjs) uses Pixelmatch with a 0.15 color threshold and ignores detected antialiasing. Missing references and dimension mismatches fail separately. Small defects below the threshold and problems already in a reference can escape detection.

1. Inspect the actual screenshot, expected screenshot and diff. Check the same scene at the other size. The references were captured in Chrome on macOS. OS fonts, emoji and browser differences can cause false positives.
2. If the change is unintended, fix the scene and rerun. If the design change is intentional, copy only the reviewed capture from the run folder to the matching filename in `scripts/visual-baselines/`. For example, replace `Visual-phone-touch.png` with the actual image, never the red diff.
3. Rerun `npm run qa:visual` and include the changed reference in the design review. Normal test runs never update references.

## Investigate a failure

1. Read the first failing assertion and inspect the screenshot. If many checks fail during setup, check the build log, browser installation and local port permissions first.
2. Run `npm run build` to refresh `dist/`, then rerun one case with a unique fragment of its title, for example `node --test --test-name-pattern="a meal charges once" scripts/views.test.mjs`. Rebuild after changing game code.
3. Reproduce in `npm run dev` with a temporary browser profile. Record the view, viewport, day, starting save, actions, expected result and actual result. Prioritize save loss, incorrect charges and blocked progression.
4. Add a regression case to [game rules](../scripts/economy.test.mjs) or [browser scenarios](../scripts/views.test.mjs). Use the shared `newPage` helper for browser isolation and failure capture. Rerun full QA before merging.
