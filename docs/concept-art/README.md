# NYU Sim — Concept Art & Visual Direction

Concept renders of the same **Washington Square Park** spot (Fountain plaza looking north toward the Arch, with NYC green benches, violet-hoodie student, pigeons, street piano, and Sami's halal cart) across **2D**, **2.5D (HD-2D)**, and **3D** styles.

You can also play all three styles live with a dynamic Day-to-Night slider in [`/compare.html`](../../compare.html).

---

## Concept Renders

### 1. 2D Top-Down Cozy Pixel Art (*Eastward / Stardew Valley / EarthBound*)
![2D Cozy Pixel Art — Washington Square Park](./wsp-2d-pixel-art.jpg)

### 2. 2.5D HD-2D Diorama (*Octopath Traveler / Paper Mario*)
![2.5D HD-2D Diorama — Washington Square Park](./wsp-2.5d-hd2d.jpg)

### 3. 3D Stylized Cozy Miniature (*Animal Crossing / A Short Hike / Untitled Goose Game*)
![3D Stylized Cozy Miniature — Washington Square Park](./wsp-3d-cozy.jpg)

---

## Side-by-Side Pros & Cons

| Dimension | 2D Cozy Pixel Art | 2.5D HD-2D Diorama | 3D Stylized Miniature |
| :--- | :--- | :--- | :--- |
| **Visual Vibe** | Nostalgic, hand-crafted, super readable, warm storybook NYC charm. | Prestige indie look — golden-hour 3D lighting + retro pixel soul. | Toy-like, warm, tactile, modern Nintendo-cozy polish. |
| **Arch & Landmark Scale** | Needs hero-scaled 2D sprites (`~310×380 px`) so the Arch towers over characters and trees. | Real 3D Arch, Bobst, and brownstones tower overhead with natural depth. | True 3D height and shadows; walking under the Arch or across bridges feels physical. |
| **Perspective & Alignment** | Must strictly enforce one cardinal 3/4 angle across every sprite. | True 3D world geometry + camera-facing 2D standees. | Zero angle mismatch — benches, buses, bikes, and buildings share one camera. |
| **Codebase Reuse** | ~90% (keeps Phaser 3, OSM map, pixel sheets, portraits, mini-games). | ~50% (keeps pixel characters, portraits, game state & mini-games; Three.js world). | ~35% (keeps OSM data, game state & mini-games; Three.js world + 3D models). |
| **Mobile Performance** | Fastest & lightest; effortless 60 FPS on older devices. | Moderate; optimize shadows & post-processing for mobile Safari. | Moderate; fast with instanced low-poly meshes (`THREE.InstancedMesh`). |
| **Day / Night Lighting** | Requires palette/tint swaps or lighting overlays. | Effortless sun arc + glowing streetlamps, Arch uplights & emissive windows. | Effortless sun arc + glowing streetlamps, Arch uplights & emissive windows. |

---

## Related Visual Docs in This Folder
- [`map-visual-audit.md`](./map-visual-audit.md) — Visual audit of the current 2D map (benches, NYU shuttle, Arch scale) and rebuild options.
- [`asset-pipeline-guide.md`](./asset-pipeline-guide.md) — Asset creation pipeline for 2D, 2.5D, and 3D + how `setTimeOfDay(hour)` works.
