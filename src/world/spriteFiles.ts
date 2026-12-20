// The sprite files the park loads at startup. Shared with vite.config.ts, which adds a
// <link rel="preload"> for each to index.html so they download alongside the game's code.

/** Single-image sprites: key → file (without extension). */
export const IMAGES = [
  'npc_priya', 'npc_dev', 'npc_marcus', 'npc_aaliyah',
  'npc_swipe', 'npc_local', 'npc_tourist_mom', 'npc_tourist_dad',
  'npc_jess', 'npc_ivory', 'npc_sami', 'npc_maya', 'npc_brayden', 'npc_piano_guy',
  'npc_teddy', 'npc_vee', 'npc_professor', 'npc_reggie', 'npc_host', 'npc_ari', 'npc_hazel',
  'prop_bobst_computer', 'item_earbuds', 'item_camera', 'item_iced_coffee', 'fx_speed_puff', 'item_coin',
  'pin_halal', 'pin_chess', 'pin_fountain', 'pin_arch', 'pin_silver', 'pin_bobst', 'pin_kimmel',
  'prop_halal_cart', 'prop_chess_table_set', 'prop_nyu_lamppost', 'prop_bench', 'prop_trash_can',
  'tree_london_plane', 'tree_oak', 'tree_autumn_maple',
  'landmark_fountain', 'landmark_arch_lower_piers', 'landmark_arch_upper_canopy',
  'critter_pigeon', 'critter_squirrel', 'vehicle_nyu_shuttle',
] as const;

/** Walk-cycle sheets: key → file (without extension). */
export const SHEETS = { player_walk: 'player_walk_2x', npc_tourist_dad_walk: 'npc_tourist_dad_walk' } as const;

export const STARTUP_SPRITE_FILES = [...Object.values(SHEETS), ...IMAGES].map((f) => `sprites/${f}.png`);
