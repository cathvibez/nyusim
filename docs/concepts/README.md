# Washington Square Park art directions

Three concept renders look north from the fountain toward the Arch. Follow the student in the violet hoodie past the pigeons, green benches, street piano and Sami's cart. Notice how the scale of the Arch and the light on the plaza change.

## Try the views

After [starting the game locally](../../README.md#run-locally), open these paths from the server root.

| Path | What you can play |
| --- | --- |
| `./?view=2d` | The full game with the original [Phaser map](../../src/world/mapRenderer.ts). |
| `./?view=2.5d` | The same game with the [fixed-angle Three.js camera](../../src/world/three/ThreeWorld.ts). Switch views in the HUD without restarting. |
| [`./compare.html`](../../compare.html) | A separate [fountain playground](../../src/compare/) with all three styles, a time slider and links to the full game. Try the 3D tab to orbit the miniature. |

## In the game

These screenshots show the same student at the fountain on Day 1. Switch views to compare how the trees frame the plaza and how much of the path to the Arch you can see.

| Classic | 2.5D |
| --- | --- |
| ![Illustrated fountain with eight inward jets, piano and student](game-classic.jpg) | ![Pixel characters beside the stepped fountain looking toward the Arch](game-2.5d.jpg) |

The [Park Conservancy’s plaza photo](https://www.washingtonsqpark.org/) and [NYC Parks’ overhead view](https://www.nycgovparks.org/pagefiles/94/fountains-washington-sq-park-cr-da.jpg) show the steps descending into the water and the eight capped posts around the rim. [NYU’s close-up](https://events.nyu.edu/live/image/gid/3/width/1260/height/630/crop/1/103_nyu_wsp_059.jpg) shows the tall central spray. Both game views use the [same layout](../../src/world/fountainDesign.ts) for the steps, posts and water jets.

Walk north from the fountain and stop just south of the Arch. Pull back one or two zoom steps to see the whole inscription.

| Classic | 2.5D |
| --- | --- |
| ![The park-facing Arch with shield panels and a coffered passage](arch-classic.jpg) | ![The modeled Arch framing Fifth Avenue, with the eagle above the keystone](arch-2.5d.jpg) |

The [view from the park](https://commons.wikimedia.org/wiki/File:Washington_Square_Arch_%2840430304445%29.jpg) and [close-up of the carvings](https://commons.wikimedia.org/wiki/File:Washington_Square_Arch,_New_York.jpg) guided the [shared drawing](../../src/world/archArt.ts). The [Fifth Avenue photo](https://blog.looktour.net/5-8/) shows the two [Washington figures](https://culturenow.org/site/washington-square-arch) beneath the north inscription. Both views leave the passage between the piers open.

The 2.5D view keeps the [original walk cycles](../../public/sprites/player_walk_2x.png). A [fixed perspective camera](../../src/world/three/ThreeWorld.ts) follows the player while [the Arch and fountain](../../src/world/three/landmarks.ts) give the plaza depth. The [tree canopies](../../src/world/three/trees.ts) dip when they would hide a character. Moving the sun changes how shadows fall across the paving.

In this [2× close-up of the park](game-trees-2.5d.jpg), broad clusters of olive and gold leaves frame the dark forks of the trees. The renderer draws the park and its labels at the same resolution, up to 3× display density and six million pixels per canvas.

## Concept gallery

### 2D · Cozy pixel art

The Arch frames Fifth Avenue head-on. Dark outlines and a repeating pattern of hexagonal pavers keep the paths clear even at a small size. Style references include *Eastward*, *Stardew Valley* and *EarthBound*.

![Top-down pixel art of the fountain, with the street piano to the left and Sami's umbrella to the right](wsp-2d-pixel-art.jpg)

### 2.5D · HD-2D diorama

Pixel characters stand like cutouts in a lit 3D park. Low sunshine casts the Arch's shadow across the plaza, while the student stays crisp against the softly focused trees. Style references include *Octopath Traveler* and *Paper Mario*.

![Pixel characters around a stepped fountain with golden light coming through the Arch](wsp-2.5d-hd2d.jpg)

### 3D · Cozy miniature

Rounded low-poly trees, modeled characters and a grand piano give the park a toy-like scale. The benches curve around the plaza, each facing the fountain. Style references include *Animal Crossing*, *A Short Hike* and *Untitled Goose Game*.

![A miniature park with rounded autumn trees, a hooded student and two pigeons beside the fountain](wsp-3d-cozy.jpg)

## Comparing the approaches

| Design choice | 2D pixel art | 2.5D diorama | 3D miniature |
| --- | --- | --- | --- |
| Landmark scale | Draw the Arch as a large layered sprite, about 310 × 380 px in the proposed redesign. | Model the Arch and buildings so distance changes their apparent size. | Model the undersides and backs too, so players can walk around them. |
| Camera alignment | Draw every sprite from a consistent front three-quarter angle. | Face pixel characters toward a fixed camera. Align their feet with the ground. | Characters, benches and vehicles share one camera and can be viewed from any side. |
| Reuse | Keep the Phaser map and pixel sheets. | Keep pixel characters and portraits. Build the environment in Three.js. | Model characters and props. Reuse map data, game rules and mini-games. |
| Mobile cost | Budget for ground textures and sprite scaling. | Profile shadows, transparency and blur on phones. | Share meshes and materials across repeated trees, benches and lamps. |
| Day and night | Tint sprites or overlay a palette. | Light the park and keep pixel characters legible at dusk. | Move the sun and light windows, lamps and the Arch after dark. |

The original planning estimates for code reuse were roughly 90%, 50% and 35% respectively. These estimates predate the full-game 2.5D view.

## Production notes

- [2D map audit and rebuild options](map-visual-audit.md) records the original bench, shuttle and Arch issues and tracks the bench replacement.
- [Asset pipeline and lighting](asset-pipeline-guide.md) compares sprite and model workflows and explains `setTimeOfDay(hour)` in the playground.

[All documentation](../README.md)
