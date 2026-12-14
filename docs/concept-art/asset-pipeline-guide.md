# Asset Creation Pipeline & Day-to-Night Architecture (Three.js)

A practical guide to creating assets for **2D**, **2.5D (HD-2D)**, and **3D** in Three.js, and structuring materials so a single **`setTimeOfDay(hour)`** function renders every scene seamlessly from dawn to midnight.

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

## 2. Recommended Modern Indie Workflow (Fastest Solo/Small-Team Path)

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
3. **Instancing for park density:** Washington Square Park has ~150+ benches, ~100 trees, and ~50 lampposts — render repeated props via `THREE.InstancedMesh` so mobile phones stay locked at 60 FPS.

---

## 3. How `setTimeOfDay(hour)` Drives Day → Night Automatically

The prototype's [dayNight.ts](file:///Users/kld/Projects/nyusim/src/compare/dayNight.ts) demonstrates the exact architecture you can reuse across your whole game (`WSP`, `DUMBO`, `Central Park`):

1. **Keyframe Table (`0:00 → 24:00`):** Define lighting stops for **Midnight, Dawn, Morning, Noon, Golden Hour, Twilight, and Night** (`skyColor`, `fogColor`, `sunColor`, `sunIntensity`, `hemiSky`, `hemiGround`, `nightGlow`). Calling `setTimeOfDay(hour)` smoothly interpolates between neighboring stops.
2. **Sun/Moon Orbit Arc:** Map `6:00 → 19:00` to an east-to-west semicircular arc for the primary `DirectionalLight` (moving shadows naturally across the plaza throughout the day), then switch to a soft cool-blue moonlight angle after sunset.
3. **Separate Albedo + Emissive Maps (the secret to cozy NYC nights!):**
   - Author every building facade with **two tiny textures**:
     - **Albedo map** (brick, limestone, dark daytime window glass)
     - **Emissive mask** (pure black everywhere except warm golden rectangles on ~65% of apartment windows — see `makeFacadeTextures` in [textures.ts](file:///Users/kld/Projects/nyusim/src/compare/textures.ts))
   - At runtime, `setTimeOfDay(hour)` simply scales `material.emissiveIntensity = nightGlow * 1.45` — zero texture swaps, zero frame drops, and the entire Greenwich Village skyline glows to life at dusk!
4. **Night-Only Point Lights:** Lampposts, Washington Square Arch vault uplights, and Sami's Halal Cart bulb are registered with `DayNightController` and stay at `intensity = 0` during daylight, then ramp up smoothly between `5:30 PM` and `7:30 PM`.
5. **Works Across 2D, 2.5D, and 3D:** Even 2D pixel sprites rendered on `MeshStandardMaterial` (instead of `MeshBasicMaterial`) automatically receive warm golden-hour sunset tints, cool twilight hues, and golden streetlamp pools when `setTimeOfDay(hour)` runs!
