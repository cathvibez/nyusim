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
| ![Original illustrated fountain, piano and student](game-classic.jpg) | ![Pixel characters on a sunlit stone plaza looking toward the Arch](game-2.5d.jpg) |

The 2.5D view keeps the [original walk cycles](../../public/sprites/student_walk.png). A [fixed perspective camera](../../src/world/three/ThreeWorld.ts) follows the player while [the Arch and fountain](../../src/world/three/landmarks.ts) give the plaza depth. The [tree canopies](../../src/world/three/trees.ts) dip when they would hide a character. Moving the sun changes how shadows fall across the paving.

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
