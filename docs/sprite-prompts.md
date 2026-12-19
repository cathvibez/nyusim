# Nano Banana prompts: NYU Sim sprite pack, batch 2

Use this sheet workflow for **gameplay sprites**. For cutscenes, video backgrounds and close-ups, use the [cinematic prompt and anti-aliasing guide](concepts/asset-pipeline-guide.md#anti-aliasing-for-cinematics). If an asset appears in both, keep the sprite master crisp and smooth its cinematic copy at render time.

How to use:
- Start every chat by attaching these existing sprites as style references:
  `npc_sami.png`, `portrait_maya.png`, `student_walk.png`, `prop_chess_table_set.png`.
- Paste the STYLE BLOCK first, then ONE sheet prompt. One sheet per generation works better than everything at once.
- If a sheet comes back off-style, reply: "Match the attached reference sprites more closely: same outline weight, same pixel density, same chibi proportions."

---

## STYLE BLOCK (gameplay sprite sheets only)

You are making sprites for a cozy top-down pixel-art game set in Washington Square Park, New York City. Match the attached reference sprites exactly in style:

- Pixel art with hard, crisp pixel edges. No anti-aliasing, no blur, no gradients, no painterly texture, no vector smoothness.
- Every sprite has a 1-pixel dark outline (very dark brown/navy, not pure black), with simple 2–3 tone cel shading. Light comes from the top-left.
- Characters are chibi-proportioned, about 3 heads tall, with big heads, small bodies and friendly expressions. Seen from a 3/4 top-down front view (camera slightly above, character facing the viewer).
- Warm, slightly saturated palette. NYU violet (#57068C) is the accent color of the world.
- Background: solid flat magenta #FF00FF filling the whole canvas, with NO shadows, NO ground, NO floor line, NO gradient, so it can be keyed out to transparency. Do not use magenta inside any sprite.
- Lay sprites out in a clean grid with generous empty magenta space between them. Nothing may touch or overlap. No text, labels, numbers, captions, watermarks or signatures anywhere on the image.
- No real logos or brand names: no NYU torch, no Citi Bike, Apple, Starbucks or police insignia. Use plain shapes or blank patches instead.
- Characters are fictional and must not resemble any real person.

---

## SHEET 1: Chess hustlers (full-body sprites)

A row of 3 standing full-body character sprites, each about 72 pixels tall on a 1:1 pixel grid (draw them at that small pixel resolution, then upscale with nearest-neighbor so pixels stay square). Same scale as the attached npc_sami.png.

1. **Teddy "Two Clocks"**: a lively older Black man in his 60s, short gray beard, flat cap, green zip-up windbreaker over a cardigan, a chunky wristwatch on EACH wrist. Grinning, one hand raised as if slapping a chess clock.
2. **Miss Vee**: a sharp, confident woman in her 50s, big round sunglasses pushed up on her head, purple long coat, gold hoop earrings, a scarf, arms crossed, knowing smirk.
3. **The Professor**: a thin, serious older man, white hair, round wire glasses, tweed blazer with elbow patches, sweater vest, a paperback tucked under one arm, chin raised, unimpressed expression.

## SHEET 2: Chess hustlers (portraits)

A row of 3 bust portraits (head and shoulders, facing forward, slight 3/4 turn), each about 51×62 pixels, same style and framing as the attached portrait_maya.png. Same three characters as Sheet 1 with identical outfits and colors:
1. Teddy "Two Clocks", big grin, flat cap.
2. Miss Vee, smirk, sunglasses on head, gold hoops.
3. The Professor, raised eyebrow, round glasses.

## SHEET 3: Park regulars (full-body sprites)

A row of 4 standing full-body sprites, about 72 pixels tall, same scale as npc_sami.png:

1. **Officer Reggie**: a friendly, burly campus security guard in his 40s, navy blue uniform with a plain gold patch (no real insignia), radio on his shoulder, holding a clipboard, patient tired smile.
2. **Tourist Dad**: a sunburned dad in his 40s, bucket hat, loud Hawaiian shirt, cargo shorts, white sneakers with tall socks, a fanny pack, a big camera on a neck strap, raised up to his face.
3. **Contest Host**: an energetic 20-something with a bright orange bomber jacket and curly hair, holding a megaphone up in one hand, mouth open mid-shout.
4. **Ari**: a stressed college student with bare ears (their earbuds were just stolen), messy bun, beige hoodie, tote bag, hands on head in disbelief.

## SHEET 4: Park regulars (portraits)

A row of 5 bust portraits, about 51×62 pixels each, same framing as portrait_maya.png:
1. Officer Reggie, tired kind smile.
2. Tourist Dad, beaming, bucket hat.
3. Contest Host, shouting into the megaphone.
4. Ari, horrified, hands touching their empty ears.
5. **Brayden**: match the attached npc_brayden.png exactly (same hair, outfit and colors), holding an iced coffee and a phone, cocky selfie face.

## SHEET 5: Hazel + Bobst computer

1. **Hazel** full-body sprite, about 72 pixels tall: a gentle older woman in her 70s, silver braid, brown quilted vest over a cream sweater, long skirt, holding a paper bag of peanuts, a squirrel perched on her shoulder.
2. **Hazel** bust portrait, about 51×62 pixels, same framing as portrait_maya.png, warm smile, the squirrel peeking over her shoulder.
3. **Bobst public computer** prop, about 50 pixels tall: a beige, bulky old desktop computer with a CRT monitor on a small wooden library desk, with a rolling chair. The screen shows a frozen blue loading screen.
4. **Bobst computer "portrait"**, about 51×62 pixels: a close-up of that same CRT monitor, front-on, with a sad pixel face (two dots and a frown) drawn on the blue screen, as if the computer is the speaker.

## SHEET 6: World props

Separate props, same scale and pixel density as prop_chess_table_set.png:
1. **Registration kiosk**, about 70 pixels tall: a free-standing violet (#57068C) touchscreen kiosk with a white glowing screen showing a spinning loading wheel, a small "out of order" paper taped to its side (blank, no readable text).
2. **Park bench**, about 56 pixels wide: a classic NYC park bench with green wooden slats and black wrought-iron armrests, seen in 3/4 top-down view.
3. **Trash can**, about 28 pixels tall: a NYC park wire-mesh green trash basket, slightly overflowing with a coffee cup.
4. **Bike-share bike**, about 60 pixels wide, side view facing right: a sturdy blue city rental bike with a front basket, chunky frame and fenders. Plain blue, no logos or text.
5. **Street piano**, about 60 pixels wide: a worn black baby grand piano on wheels with chipped paint, like a street performer's.

## SHEET 7: Items and icons

Small item sprites, each about 24–40 pixels, same style as the attached item icons, evenly spaced:
1. A pair of white wireless earbuds in an open charging case.
2. A single unshelled peanut.
3. A small paper bag of peanuts.
4. A dollar bill folded in half.
5. A gold coin with a star on it (no real currency marks).
6. A vintage camera with a red "recording" dot light.
7. A small white puff of speed dust (motion cloud).
8. A chess king piece (white).
9. A chess king piece (black).
10. A stack of textbooks.

## SHEET 8: Lunch Rush customers (portraits)

A grid of 6 bust portraits, about 51×62 pixels each, same framing as portrait_maya.png. All are hungry customers at a halal cart:
1. **Dan the regular**: a construction worker in his 50s, backwards baseball cap, hi-vis vest, mustache, big friendly grin.
2. **Tourist mom**: sun visor, rolling suitcase handle visible, holding a folded city map, curious.
3. **First-year student**: a nervous freshman with a huge backpack and a violet lanyard, holding a phone.
4. **Business guy**: suit and loosened tie, AirPod in one ear, checking his watch impatiently.
5. **Grad student**: tired, big glasses, messy hair, oversized cardigan, holding a laptop.
6. **Skater kid**: beanie, graphic tee (no readable text), skateboard over the shoulder, chill expression.

## SHEET 9: Tourist Dad walk cycle (optional)

A 4×4 sprite sheet of the Tourist Dad from Sheet 3, exactly matching the layout of the attached student_walk.png: 256×256 pixels total, 16 frames of 64×64 pixels each, character centered in each frame with feet at the same baseline.
- Row 1: walking toward the viewer (south), 4 frames
- Row 2: walking left (west), 4 frames
- Row 3: walking right (east), 4 frames
- Row 4: walking away (north), 4 frames
Frames 1 and 3 of each row are mid-stride with opposite legs forward, frames 2 and 4 are the passing pose. Keep the outfit, colors and proportions identical in every frame. Use the same solid magenta background.

## SHEET 10: Map pin icons

A row of 7 small round map-pin icons, each about 20×20 pixels, white circle with a dark outline and a tiny pixel symbol inside:
1. A halal food platter
2. A chess pawn
3. A fountain splash
4. A stone triumphal arch
5. A modern office building
6. A stack of books
7. A graduation cap
