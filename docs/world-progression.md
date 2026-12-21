# How the world opens up

## Seven-stage story arc · working outline

This outline records the first four stages recalled by the author. Stage 5 is a playable draft. Stages 6 and 7 remain open. The existing playable route below predates this outline.

1. **Arrival.** A wealthy international student flies first class to New York and lands at JFK. At JFK she replies to her family, matches the flight number on her phone’s boarding pass to a randomly assigned carousel on the baggage claim board and collects three bags with red ribbons. She can help June find her cello, then balance seven bags on a trolley, ask June for a hand or hire a porter. Find the LIN sign, get into the black sedan and reply to Dad during the drive to Washington Square. The $20,000 living allowance and any porter fee are applied once on entry to the park. Preview the scene with `./?jfk`.
2. **Day 1 at NYU.** At Goddard, untie the ribbon and switch off the lamp. In her dream she finds a photograph of her 抓周 (zhuā zhōu). Her whole family is there, asking what she wants to be when she grows up. As a baby, she reaches for an object. The player makes the choice.
3. **Days 2–9.** Orientation Week opens up into park life. Her family's wealth lets her explore with virtually unlimited resources.
4. **The news from home.** Her family tells her the family business is in trouble.

5. **Our first week (draft).** After the call, June checks whether to order prints for everyone. The player can pay $48, tell June what happened and make a zine together, or keep it private and start a shared album. The next day they meet at the Arch, Bobst or the piano respectively. Their chosen photo stays in Phone → Polaroids.

   On Day 13, the campus paper finds her through the print, zine or album. At the fountain, drag the camera or use the slider to frame a shot. Retake it freely until you send one photo. The following day, go to Bobst to see the exact crop in *The Square Daily*. Send the first copy home, send it to June or keep it. The $65 fee is paid once and the issue stays in Polaroids. If you took longer to finish an earlier scene, each new step waits until the following day.

   On Day 15 at the fountain, plan two commitments for tomorrow. After class, record June’s audition under the Arch or take a $35 photo shift at Bobst. Later, call Mom from Goddard or work a $45 copy shift at Bobst. The planner shows potential pay. The wallet changes only when each shift is finished.

   On Day 16, follow the gold star to each commitment in order. Compare June’s two microphone tracks using the Welcome Week tune, choose the photo or headline for the weekend paper, or ask Mom about Dad or tuition. Phone → To-do keeps the decisions. Paid routes save a weekend proof in Polaroids alongside the first issue.

   On Day 17 at the fountain, look through Dad’s last photo of the old office. Select the red chair, order book or brass key to preview a question, then ask Dad. His reply becomes the basis of the next day’s photo essay.

   On Day 18 at Bobst, compare two layouts. Send a private copy with the birthday picture to the family or publish an anonymous essay with the park photo for $90. The chosen spread stays in Phone → Polaroids. Both choices are entirely in-game.

   From Day 19, listen for people calling out in the Square. Hazel lends her paints. Miss Vee turns her chessboard into a dispatch problem. Recovering Ari’s belongings leads to a lost-and-found prototype. Serve a customer at Sami’s cart or finish a song with a hit at the fountain and someone in the crowd notices. These encounters can overlap. Later visits to Tourist Dad, the Professor, Reggie, Maya and Professor Ivory open conversations about showing a painting, a summer analyst interview, a startup pilot, cooking a floor dinner or playing a set. No choice commits the player to a career.

Preview the ride with `./?jfk=driver` or the dream with `./?night`. Both previews leave the park save alone. During a regular story, choose an object and then decide where to keep the print. Phone → Polaroids shows the picture without counting it toward the NYC photo challenge. The concert and the family call continue below.

## Playable route in PR #19

Start a fresh game or open [the isolated story preview](http://localhost:5182/?story) with the dev server on port 5182. The preview uses a tab-local save. Existing normal saves keep free roam. The gold star and Phone → To-do both open the current map destination. Discovered side quests are optional.

1. Pick up the ID at Kimmel and order lunch at Sami’s. Before moving in, use Albert at Bobst or on the phone to choose at least one course. Compare the lesson previews and time commitments. The first registration is untimed. Confirming the selection uses 30 game minutes and saves the schedule to Calendar. Check the one-time welcome class under **See my schedule**, then check in at Goddard and enter again to sleep.
2. Tap the linen shade, swipe up or press Enter to reveal the west-facing view of the fountain and Arch from Goddard. Choose **Keep looking** when you’re ready to see the park gain depth. **Head outside** returns to the north-facing walking view. At Silver, attend the first session with Reggie. Even a Monday-only schedule gets a welcome meeting there. The professor assigns the DUMBO photo.
3. Enter W 4 St and take the downtown F to York St. The short first-person walk compresses the route to the river. Tap to pause, drag to look or use the movement keys. Choose **Raise camera**, drag to frame the view and tap the shutter. Save the shot, return to the park and check Phone → Polaroids.
4. For just the waterfront, open [arrival practice](http://localhost:5182/playtest.html?game=subway). On the first visit, pause at the stairs until you choose **Walk to the river**, then take in the view until you choose **Raise camera**. The first walk and morning reveal can be skipped. Reduced motion starts at the overlook. If WebGL is unavailable, the camera uses a still rendered from the same scene.

[Replay the shade scene](http://localhost:5182/playtest.html?game=morning) without changing your story save. The sash and lock stay fixed. A silent eight-second film combines an original 180 × 240 pixel drawing with a render of the game’s own 2.5D park. Playback runs at 80% speed. The blind follows the first 4.2 seconds of the film. It holds at 1.4 seconds and again on the completed view until you advance. From 1.55 to 5.7 seconds, the picture gains depth from the lawn up to the sky. Reduced motion or a failed video load reveals a still instead.

![The park gaining depth](concepts/goddard-reveal.jpg)
![Goddard morning](concepts/goddard-morning.jpg)
![The 3D DUMBO overlook](concepts/dumbo-overlook.jpg)

## Original design exploration

The ideas below include possible later interactions. The playable route uses existing activities and a single class assignment. Music remains a shortlist.

Design proposal for a first playthrough. The four opening activities and the three visual stages are the direction. The specific story choices, shots and music cues below are ideas to playtest.

Each chapter gives the student a new reason to look around. Carry one familiar object through each change in perspective. Let the player cause the reveal.

## Day 1 · Move in, in Classic 2D

Keep the route small and the art simple. Four short interactions fit the target of three to five mini-games. Show one next action at a time. No high score required.

1. **Kimmel** — line up your ID portrait. Keep the pixel photo on your card.
2. **Sami’s cart** — pick your first lunch, confirm the price and eat. A student sharing the bench mentions registration.
3. **Bobst** — fit a first class into your schedule on Albert. Circle the time and room at Silver for tomorrow.
4. **Goddard Hall** — swipe the same ID, drop your suitcase and pin your schedule beside the bed. Turn off the lamp to sleep.

**Morning reveal.** Once all four are done, waking up puts the player beside a glowing window. Pull the curtains. The flat Arch outside stays aligned while the trees separate into layers, morning light spills across the sidewalk and the camera settles behind the familiar pixel student in 2.5D. The alarm gives way to the fountain and a few live piano notes. The circled class on the wall becomes the next phone reminder.

## Day 2 · Find your people, in 2.5D

Walk through the Square to **Silver** and attend the class you picked. Inside, a classmate shows two pictures of the same bridge taken years apart. The assignment is to bring back a picture of a place you want to remember.

Choose one way to follow up. Both lead to the same first trip, with different reasons to go.

- **Bobst reading room** — find the old bridge photo, turn it over for the location and try to match its framing on your own.
- **Kimmel student lounge** — meet the photo club, accept a sunset invitation and take a picture for the club wall.

First class plus either lead reveals the route to York St. Keep park arcade games optional. Let the student linger or go another day. Keep the trip available if they decline the fare or need to earn it first.

## First Brooklyn trip · Discover depth in 3D

**Arrival reveal.** Take the downtown F from W 4 St to York St. Keep the subway ride underground. At the exit, follow the light up the steps. The rectangle of daylight echoes the dorm window. As the player crosses the last step, the camera drops to eye level. Give control back for the first look around DUMBO. Let the player turn toward the river and walk to the Brooklyn Bridge overlook.

**First photograph.** Raise the camera at the overlook. Keep the player’s viewing angle as the 2.5D waterfront opens in the viewfinder. Drag or zoom to compose the shot. The shutter freezes it into a dated Polaroid that slides beside the pixel ID portrait. On return, compare it with the archive print or see it pinned on the club wall. Later visits go straight to exploration.

The first walkable section covers the stairs and one overlook. Test the first turn and the moment the player raises the camera before expanding the map.

## Music shortlist

Listening references only. No music is bundled. Save the strongest musical change for the first unobstructed view.

| Cue | Track | Direction |
| --- | --- | --- |
| Brooklyn Bridge from DUMBO | [Ice Cream — Scott Buckley](https://www.scottbuckley.com.au/library/ice-cream/) | First choice. Start with footsteps and waterfront sound. Bring in the playful piano as the bridge comes into view. Leave space for the shutter. |
| Williamsburg at dusk | [Origami — Scott Buckley](https://www.scottbuckley.com.au/library/origami/) | First choice for the walk toward a music venue. Let the groove grow clearer as the player approaches the door. Save a heavier beat for inside. |
| Dorm window or looking back through the album | [Childhood — Scott Buckley](https://www.scottbuckley.com.au/library/childhood/) | Try a few quiet piano and string phrases for a reflective moment. |
| Optional waterfront stroll | [Local Forecast (Slower) — Kevin MacLeod](https://incompetech.com/music/royalty-free/index.html?Search=Search&isrc=USUAN1300011) | Alternate laid-back jazz loop for a return visit. |

All four are listed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). When selecting an excerpt, retain the title, artist, source and license links in accessible credits and note edits.

## Continuity checks for implementation

- Move Albert registration from Day 2 to Day 1 in the proposed story. Use the actual scheduled class on Day 2. Reconcile the existing three-card subway unlock with the new story route so players never need unrelated wins.
- Preserve existing saves and unlocked destinations. Keep previously available views accessible. Share one simulation, clock, wallet and route across views. Respect pass validity and paid trip confirmation.
- Skip or shorten reveals for reduced motion. Offer the same story beats with stills in Classic if WebGL or video fails. Reloading after a reveal should restore control without replaying it.
- Playtest both paths. At the dorm window, can players tell where they are going tomorrow? At the waterfront, do they remember who the picture is for?

## Welcome Week and the call home

After the first class, June’s rehearsal appears in Phone → To-do alongside the Brooklyn assignment. Days 3–9 show the day’s optional invitation on the gold star. Walk or bike to the marked spot. Choose Later to keep exploring. Tap the star again nearby to return. Sleeping skips any remaining invitation for that day.

| Day | Place | What carries forward |
| --- | --- | --- |
| 2 | Fountain piano | Join June onstage or work behind the scenes. |
| 3 | Arch | Pick the echo under the Arch or the fountain for the show. |
| 4 | Piano | Play and save a four-note phrase. |
| 5 | Chess corner | Listen to two tempos and set the pulse. |
| 6 | Bobst | Make a poster for a small ensemble or an open jam. |
| 7 | Sami’s cart | Invite Maya on percussion or rehearse with June. |
| 8 | Goddard | Share a live link or promise a recording. |
| 9 | Chosen venue | Hear the arrangement and play along. |
| 10 | Phone | Hear about the family business. The existing balance stays in the wallet. |

The concert notebook lives in Phone → To-do. On Day 10, close the incoming call to postpone it or answer and choose a response. Phone → Call home brings back a missed call. The first birthday photograph and the melody return during the conversation.

For isolated playtests, append `?week=4`, `?week=9`, `?week=10` or `?week=11` to the game URL. Days 2–19 each start with their own sample history and save progress in the current tab. Use `?week=13` for the camera or `?week=14` for a sample issue at Bobst. Use `?week=15` to plan both slots or `?week=16` to start with June and the call home. Open `?week=17` for Dad’s photo or `?week=18` for a sample red-chair story. Open `?week=19` to wander the park after either edition. Stay on one URL and use Pause → Start Day to carry personal choices forward.
