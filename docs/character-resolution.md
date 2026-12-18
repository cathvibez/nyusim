# Should the student get a 2× redraw?

Proposal for review. No new art or renderer changes are authorized by this plan.

## 1. Establish a baseline

Capture the current student at the fountain, beside Ari under tree shade and sitting on a bench. Use Classic and 2.5D, default and minimum zoom, desktop and a 390 × 844 touch viewport. Include a dusk capture. Record frame times and loaded texture sizes on the same device. Compare the current version with any pending pixel alignment changes before attributing shimmer to the art.

The main branch uses a 256 × 256 sheet with four rows of four 64 × 64 frames. The visible body is about 55 pixels high. Double the source dimensions to 512 × 512 with 128 × 128 frames and a roughly 110-pixel body. Keep world height, footprint, routes, speed and collision geometry fixed.

## 2. Review three poses first

After approval, draw a front idle, a side contact step and a back view with the backpack. Preserve the violet hoodie, silhouette, warm palette, #2e2a3a outline, top-left light and southeast shadow. Spend new pixels on eyes, sleeve separation, shoe contact and strap readability. Keep seams and highlights broad enough to survive downsampling.

Show the original, a nearest-neighbor enlargement as a control and the redraw at actual game size. Include one magnified crop for diagnosis. If the improvement is visible only in the crop, stop here. If the silhouette changes, correct it before animation.

## 3. Prototype one complete walk cycle

After pose approval, finish the 16 frames in south, west, east, north row order. Match the existing timing, idle indexes and planted foot location. Overlay successive frames to catch drifting heads and sliding feet. Test turns, sprinting and bench poses.

Use per-sheet frame dimensions in the loader. Keep the original sheet for ambient recolors during the pilot. Check Phaser display scale, Three.js UVs and billboard dimensions separately. Audit the loading animation, Class Dash and fountain playground for assumptions about frame size. Keep the pilot switch temporary and outside save data.

## 4. Decide whether to expand

- Compare both views while walking, switching views mid-stride and zooming. Check foot alignment, outline flicker, foreground overlap, dialogue portraits and readable expressions on touch.
- Compare compressed transfer size, first frame time and frame time during a crowded walk. A single uncompressed RGBA sheet grows from 256 KiB to 1 MiB before mipmaps or renderer copies. Recoloring all seven student sheets would add 5.25 MiB per copy.
- Reject the rollout if ordinary play shows no clear improvement or if animation, loading or performance regresses. Retain the current sheet for rollback.
- If approved, pilot one recurring NPC beside the player. Review their proportions together before scheduling other characters. Evaluate scenery separately.
