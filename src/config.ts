// Global tuning constants. The world is modeled in real meters; S converts to pixels.

/** Pixels per real-world meter. */
export const S = 12;
/** How far a building's roof is shifted up on screen per meter of height (oblique 2.5D). */
export const HEIGHT_K = 0.36;
/** Characters are drawn ~2x real size so they read clearly at street scale. */
export const CHAR_SCALE = 2.0;

export const WALK_SPEED = 7.5; // m/s: way faster than real life, so crossing the park is quick
export const SPRINT_SPEED = 15; // m/s
/** Real-world speeds in m/s. They set how much clock time a map trip costs (not how fast
 *  anything moves on screen), so the same distance costs more on foot than on a bike. */
export const REAL_WALK_SPEED = 1.4;
export const REAL_RUN_SPEED = 3;
export const BIKE_SPEED = 5; // Citi Bike, about 18 km/h
export const PLAYER_RADIUS = 0.38; // m

/** Exploration only. Travel and activities charge their own game minutes. */
export const MORNING = 8 * 60;
export const MIDNIGHT = 24 * 60;
export const REAL_MINUTES_PER_DAY = 25;
export const TIME_SCALE = (MIDNIGHT - MORNING) / REAL_MINUTES_PER_DAY;

export const INTERACT_RANGE = 2.2; // m

export const COLORS = {
  violet: 0x57068c,
  violetLight: 0x8900e1,
  violetSoft: 0xb98ee0,
  ground: 0xe6e0d4, // sidewalks / concrete
  plaza: 0xeee3cc, // park paving
  path: 0xf3e9d2,
  asphalt: 0x5d6270,
  asphaltEdge: 0x4b4f5b,
  laneLine: 0xf2d16b,
  grass: 0x9ccc7a,
  grassDark: 0x86b964,
  flowerbed: 0xb7d68f,
  shrub: 0x6fa657,
  water: 0x7fc8e8,
  waterRim: 0xd8d2c4,
  sand: 0xead7a4,
  playground: 0xe8b98f,
  dogrun: 0xcdbf9f,
  pitch: 0x8fbf7a,
  shadow: 0x000000,
  outline: 0x2e2a3a,
};
