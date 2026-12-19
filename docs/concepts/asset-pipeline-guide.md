# Asset creation, cinematic anti-aliasing and lighting

## Anti-aliasing for cinematics

Use anti-aliasing throughout videos and cutscenes, from the background to the foreground. Keep [gameplay sprite sheets](../sprite-prompts.md) on their original pixel grid. When the same character appears in both, keep one crisp master and smooth the cinematic rendering separately.

### Reusable art prompt

Append this block to the shot description and attach the relevant character or location references.

> Match the NYU Sim references, warm palette, dark violet-brown (#2e2a3a) outlines, top-left light and southeast shadows. Preserve the character proportions and outline weight. Use clean anti-aliased curves and diagonals throughout the frame, including distant scenery, silhouettes, hair, faces, props and foreground effects. Keep small details legible and cel-shaded color boundaries distinct. Avoid stair-stepped edges, colored fringes and overall blur. Leave enough detail for the closest planned camera view.

### Prepare and render the shot

1. **Plan for the closest crop.** Aim for twice the logical width and height of the largest on-screen use. A 640 × 360 shot needs a 1280 × 720 render. If the camera zooms into a window, check the detail available inside that crop.
2. **Prepare transparent edges once.** Prefer transparent layers. For keyed art, remove the solid key color at source resolution before filtering. Inspect edges over light and dark backgrounds. For baked-in stair steps, see [loadPlate](../../src/flight/suite.ts). Skip extra filtering on art that already looks clean.
3. **Render every layer consistently.** Use [native paths](../../src/flight/pixels.ts) via `shapes(c)` for curves, diagonals and overlays. Cache detailed [sky and cloud layers](../../src/flight/sky.ts). Keep fractional camera and object positions during movement. Use a 2× backing canvas with the original logical coordinates, enable image smoothing and use CSS `image-rendering: auto`. Reapply canvas settings after resizing.
4. **Restore the gameplay renderer.** Follow the [JFK handoff](../../src/ui/jfk.ts) when returning to pixel art. Restore logical canvas dimensions, transforms, nearest-neighbor sampling and pointer alignment before the first playable frame.

### Review in motion

Watch the shot at normal speed on desktop and a narrow phone viewport. Pause at the closest zoom and during a transition. Check for shimmering diagonals, halos around transparent edges, smeared details and jumps during slow pans. Rotate the viewport, replay the sequence and check the first interactive frame.

For a reference, open [the standalone flight](../../flight.html) at 7 seconds for wings and clouds, 26 seconds for hair and window edges, and 41 seconds for the skyline and title. Use `?jfk` for the landing and return to gameplay. The [browser tests](../../scripts/views.test.mjs) check render dimensions and the JFK smoothing switch. Visual review covers the edge quality itself.

## Park art and lighting

The next two sections propose art workflows for the [three park concepts](README.md). The full game's [2.5D renderer](../../src/world/three/ThreeWorld.ts) currently builds the park in code and reuses pixel sprites. The last section describes the lighting in the [fountain playground](../../compare.html).

---

## 1. Asset Pipeline by Visual Style

| Stage | 2D Cozy Pixel (in Three.js / Phaser) | 2.5D HD-2D Hybrid | 3D Stylized Cozy Miniature |
| :--- | :--- | :--- | :--- |
| **Characters & NPCs** | 4-direction sprite sheets (`student_walk.png`, `64×64` per frame), drawn in Aseprite or AI-assisted + pixel-grid cleaned. | **Same 2D pixel sprite sheets!** Rendered on alpha-tested quads (`alphaTest: 0.35`, `NearestFilter`) that receive & cast real 3D shadows. | Stylized low-poly `.glb` models (500–2,000 tris) modeled/rigged in **Blender** (or generated via **Meshy / Tripo3D / Rodin** → cleaned & rigged in Blender/Mixamo). |
| **Landmarks (Arch, Fountain, Bobst)** | Large single-sheet pixel art sliced horizontally into depth layers (`lower_piers` + `upper_canopy`). | Modular low-poly `.glb` meshes with **pixel-art or hand-painted textures** (`NearestFilter` or crisp 256–512px textures) + normal/roughness maps. | Modular low-poly `.glb` meshes with soft matte PBR materials (`roughness: 0.75–0.92`, baked ambient occlusion, flat color palette or subtle UV atlases). |
| **Ground & Streets** | Tileable `128×128` or `256×256` seamless pixel textures (hex pavers, grass, asphalt, crosswalks) baked from OSM footprints (`wsp-map.json`). | Same OSM ground footprints extruded into real 3D curbs, stepped fountain rims, and textured stone pavers receiving real-time directional shadows. | Same 3D OSM terrain + beveled curbs, subtle vertex-colored lawns, and animated shader water. |
| **Props & Vehicles** | Cardinal front/side pixel sprites authored at **one locked pixel density** (no tilted isometric sprites). | Mix of 2D standee props (halal cart, piano, pigeons) + 3D architectural props (benches, lampposts, trees). | Lightweight instanced `.glb` props (`THREE.InstancedMesh` for 150+ benches, trees, and lampposts → 1 draw call per prop type!). |
| **Runtime Format** | `.png` sprite sheets / texture atlases (`NearestFilter`, `SRGBColorSpace`). | `.glb` (Draco-compressed) for environment + `.png` sheets for characters. | `.glb` (Draco-compressed) + shared `512×512` color palette atlas for ultra-fast loads. |

---

## 2. Proposed workflow for imported models

```mermaid
flowchart LR
  A["OSM Map Data (wsp-map.json)"] --> B["Procedural Ground, Curbs & Extruded Blocks"]
  C["Concept / Style Ref"] --> D["AI Blockout or Blender Low-Poly"]
  D --> E["Blender Cleanup (1m = 1 unit, Pivot at Feet, UV Palette)"]
  E --> F["Export Draco .glb (Albedo + Emissive Window Map)"]
  F --> G["Three.js Scene + DayNightController"]
  B --> G
```

### Key Rules to Keep Every Asset Clean
1. **Real-world metric scale (`1 Three.js unit = 1 meter`):** Export every `.glb` model with its **origin at ground-center `(0, 0, 0)`**, facing `+Z`, scaled so characters are `~1.8–2.1` units tall, benches `~2.4` units wide, and the Arch `~13` units tall.
2. **Share one palette texture atlas:** In stylized 3D (like *A Short Hike* or *Untitled Goose Game*), dozens of props can share a single tiny `256×256` color palette texture, cutting download size and draw calls dramatically.
3. Group repeated benches, trees and lampposts by geometry and material with `THREE.InstancedMesh`. Check frame times on a phone before adding more detail.

---

## 3. How `setTimeOfDay(hour)` drives the playground

Open `compare.html` on the dev server and move the time slider, or call `window.setTimeOfDay(17.5)` in the console for 5:30 PM. [The playground controls](../../src/compare/compareMain.ts) pass fractional hours to [DayNightController](../../src/compare/dayNight.ts). The full game's 2.5D view takes the hour from its own game clock.

1. The controller wraps hours at midnight and interpolates between nearby lighting stops for the sky, fog, sunlight, hemisphere light and `nightGlow`.
2. The directional light follows the sun from 6 AM to 7 PM and a cooler moonlight arc overnight.
3. The playground uses [`facadeTexture(false)`](../../src/world/three/masonry.ts) for the brick and glass colors and `facadeTexture(true)` for the lit window mask. The controller sets `material.emissiveIntensity = nightGlow * 1.45` without swapping textures.
4. The same glow value drives the lamps, Arch uplights, cart bulb and stars.
5. The playground's 2D mode disables directional shadows and stars. Sprites using lit materials can still pick up the changing light.
