# Asset Creation Pipeline & Day-to-Night Architecture (Three.js)

The first two sections propose art workflows for the [three park concepts](README.md). The full game's [2.5D renderer](../../src/world/three/ThreeWorld.ts) currently builds the park in code and reuses pixel sprites. The last section describes the lighting in the [fountain playground](../../compare.html).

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
