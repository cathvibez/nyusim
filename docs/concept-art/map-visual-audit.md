# Washington Square Park — Visual Audit & Map Rebuild Guide

## 1. Root Causes: What Looks Off Right Now

### 1. The Bench ([prop_bench.png](file:///Users/kld/Projects/nyusim/public/sprites/prop_bench.png) & Park Benches)
There are two distinct issues:
- **Park benches don't use the bench sprite at all:** In [mapRenderer.ts](file:///Users/kld/Projects/nyusim/src/world/mapRenderer.ts#L169-L176), all 394 OSM park benches are baked flat into the ground `RenderTexture` as tiny `20×7 px` solid brown rectangles, all locked horizontally regardless of walkway direction, with no backrests or depth sorting.
- **[prop_bench.png](file:///Users/kld/Projects/nyusim/public/sprites/prop_bench.png) (`56×40 px`) is skewed and muddy:**
  - Drawn at a **~20–25° diagonal/isometric angle** (clashing with the strictly orthographic grid and front-on 3/4 props like [prop_chess_table_set.png](file:///Users/kld/Projects/nyusim/public/sprites/prop_chess_table_set.png)).
  - Downscaled in [slice-sprites.py](file:///Users/kld/Projects/nyusim/scripts/slice-sprites.py#L75-L88) with `Image.BOX` + a hard alpha cutoff, creating blurry mixels and dark outline noise.
  - Registered in `NEAREST` ([sprites.ts](file:///Users/kld/Projects/nyusim/src/world/sprites.ts#L22)) even though it's rendered downscaled (`0.76×` in [SubwayScene.ts](file:///Users/kld/Projects/nyusim/src/scenes/SubwayScene.ts#L776)), which drops ~24% of pixel rows/columns unevenly.

### 2. The NYU Shuttle / School Bus ([vehicle_nyu_shuttle.png](file:///Users/kld/Projects/nyusim/public/sprites/vehicle_nyu_shuttle.png))
- **"Crab-walking" isometric angle on a horizontal street:** The sprite (`85×67 px`) is drawn in **true 2:1 isometric (~30° diagonal)** with a cutaway minibus/short-bus silhouette. [ambient.ts](file:///Users/kld/Projects/nyusim/src/world/ambient.ts#L45) flips it horizontally so the nose aims ~30° down-right toward the south sidewalk, then slides it purely horizontally (`busX += 8 * dt`).
- **Oversized & clips the sidewalk:** Scaled to `1.35×` (`114.8×90.5 px` ≈ `9.6×7.5 m`), its vertical footprint is `1.5×` the width of a lane (`60 px`), overlapping both lanes and clipping onto Washington Square Park's south sidewalk (`parkBounds.maxY = 203.2 m`).
- **Floats & drives through buildings:** It has no ground shadow, uses non-integer `1.35×` `NEAREST` scaling (jagged diagonal outlines), and runs straight from `x = -12` to `MAP_W + 12` at a fixed `Y`, cutting through 5 West Village buildings west of 6th Ave where W 4th St bends northwest ([ambient.ts](file:///Users/kld/Projects/nyusim/src/world/ambient.ts#L25-L126)).

### 3. The Washington Square Arch ([landmark_arch_lower_piers.png](file:///Users/kld/Projects/nyusim/public/sprites/landmark_arch_lower_piers.png) & [landmark_arch_upper_canopy.png](file:///Users/kld/Projects/nyusim/public/sprites/landmark_arch_upper_canopy.png))
- **Undersized relative to characters, trees, and the Fountain:**
  - Characters render at `40.8 px` tall (`CHAR_SCALE = 2.0`, [config.ts](file:///Users/kld/Projects/nyusim/src/config.ts#L4-L8)).
  - The Arch is fitted strictly to its 1× OSM footprint width (`19.1 m × 12 = 229.2 px`, [mapRenderer.ts](file:///Users/kld/Projects/nyusim/src/world/mapRenderer.ts#L441-L449)), resulting in `229×237 px` total — only **5.8× character height** (real life: ~13.8×), **smaller than the flat Fountain** (`316×238 px`, [mapRenderer.ts](file:///Users/kld/Projects/nyusim/src/world/mapRenderer.ts#L473-L476)), and barely taller than surrounding London plane trees (`146 px`).
- **3×–5× chunkier pixels than characters:** Its source art is `76×79 px` total, upscaled `3.02×` with `NEAREST` (`~5×5` screen pixels per art pixel at desktop zoom), while characters underneath render at `0.54–0.74×` (`LINEAR`).
- **Collision & depth mismatch:** `archPiers()` ([mapData.ts](file:///Users/kld/Projects/nyusim/src/world/mapData.ts#L83-L90)) creates a `7 m`-deep collision box even though the drawn base occupies ~15–20 px, and the upper canopy sits at `depth = 1e6` (above player/NPC speech bubbles) without occlusion fading in `WorldScene.updateOcclusion()`.

---

## 2. Systemic Map Mismatches Found

| Category | What's Mismatched | Where |
|---|---|---|
| **4 competing camera projections** | Buildings/roads = vertical oblique; Characters/trees/fountain/lamps/chess = front-on 3/4; Shuttle/bench/halal cart/piano guy/Bobst PC = ~25–30° isometric; Citi Bike = flat 2D side view. | `public/sprites/`, [mapRenderer.ts](file:///Users/kld/Projects/nyusim/src/world/mapRenderer.ts), [ambient.ts](file:///Users/kld/Projects/nyusim/src/world/ambient.ts) |
| **5× pixel-density spread** | Characters (`0.54–0.74×` LINEAR), props (`0.76–0.95×` NEAREST — drops pixels), shuttle/trees (`1.35–1.85×` NEAREST), Arch/Fountain (`3.02–3.36×` NEAREST). Also `roundPixels: false` in [main.ts](file:///Users/kld/Projects/nyusim/src/main.ts#L16). | [sprites.ts](file:///Users/kld/Projects/nyusim/src/world/sprites.ts#L20-L23), [mapRenderer.ts](file:///Users/kld/Projects/nyusim/src/world/mapRenderer.ts) |
| **3 conflicting sun/light directions** | Sprites lit from **top-left**; building facades brightest facing **SE**; ground shadows cast **NE** (implying a **SW** sun). | [mapRenderer.ts](file:///Users/kld/Projects/nyusim/src/world/mapRenderer.ts#L183-L336) |
| **Unused OSM park walkways** | [bake-map.mjs](file:///Users/kld/Projects/nyusim/scripts/bake-map.mjs#L117-L120) exports 46 `footway` + 98 `sidewalk` polylines, but [mapRenderer.ts](file:///Users/kld/Projects/nyusim/src/world/mapRenderer.ts#L162-L166) ignores them—leaving park paths as blank beige space between lawns. | [mapRenderer.ts](file:///Users/kld/Projects/nyusim/src/world/mapRenderer.ts#L131-L166) |
| **Vector ground vs pixel-art sprites** | Smooth anti-aliased flat-shaded vector roads, grass, and uniform extruded boxes clash visually with dark-outlined pixel-art characters and landmarks. | [mapRenderer.ts](file:///Users/kld/Projects/nyusim/src/world/mapRenderer.ts#L131-L437) |
| **Batch 2 slicing blur** | [slice-sprites.py](file:///Users/kld/Projects/nyusim/scripts/slice-sprites.py#L75-L88) box-downscales high-res images with a hard alpha cutoff, softening Batch 2 props compared to crisp Batch 1 art. | [slice-sprites.py](file:///Users/kld/Projects/nyusim/scripts/slice-sprites.py) |

---

## 3. How to Rebuild the Map (Two Concrete Options)

### Option A — Targeted Visual Fix Pack (Fastest, keeps existing OSM renderer)
1. **Redraw the 3 outlier assets in strict cardinal 3/4 oblique view at native 1×/2× resolution:**
   - **NYU Shuttle:** Strict east-facing 3/4 side profile (`~128×64 px` at `1×`), flat horizontal wheelbase parallel to Washington Sq South, matching ground shadow, and real road-polyline pathing so it stays in its lane and never drives through West Village buildings.
   - **Park Benches:** Crisp horizontal (`~36×24 px`) and vertical (`~18×34 px`) front-on 3/4 NYC benches, oriented along the nearest walkway tangent in [bake-map.mjs](file:///Users/kld/Projects/nyusim/scripts/bake-map.mjs) and depth-sorted cleanly.
   - **Washington Square Arch:** Hero scale (`~300–320 px` wide × `360–400 px` tall, ~9–10× player height) drawn at native pixel density so it towers over the Fountain (`238 px`) and trees (`146 px`) without giant 3× blocks; tighten pier collision depth to `~2.5–3 m`, place canopy at `front + 500` (below speech bubbles), and wire Arch fading into `updateOcclusion()`.
2. **Unify lighting & filtering:** Flip building/ground cast shadows to **SE** (`ox = +0.55, oy = +0.35`) to match top-left sprite lighting, and stop applying `NEAREST` to downscaled sprites.

### Option B — Full Cohesive Pixel/Illustrated Map Rebuild (Best long-term look)
Builds on Option A while keeping the real-scale OSM coordinates in `wsp-map.json`:
1. **Single Pixel-Density Contract:** Standardize on one ratio (e.g., `1 art px = 2 world px` with `roundPixels: true`, all world art authored at native resolution and rendered at exact `1×` or `2×` integer scale).
2. **Textured Ground & Real Walkways:** Render the exported OSM `footway` & `sidewalk` paths with warm hex-paver/flagstone textures, stone lawn curbs, concentric Fountain/Arch plaza rings, and subtle grass/asphalt texture tiles instead of flat fills.
3. **Hero Building Facades:** Give signature NYU/Square buildings custom facades (Bobst red sandstone grid + entrance, Silver Center arches, Kimmel balconies, Judson Church tower, Park House) and textured brick/cornices on surrounding blocks.
4. **Cardinal Props & Polyline Traffic:** Re-author remaining isometric props (`prop_halal_cart`, `prop_bobst_computer`, `npc_piano_guy`) in cardinal 3/4 view, upgrade [slice-sprites.py](file:///Users/kld/Projects/nyusim/scripts/slice-sprites.py) to preserve crisp 1px `#2e2a3a` outlines, and route the NYU shuttle (and optional cabs/bikes) along actual street polylines with bus stops.
