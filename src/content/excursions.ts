// Arcade excursions unlocked by the first Brooklyn Polaroid. Stops are abridged.
export const EXCURSIONS = {
  chinatown: { name:'Chinatown', line:'E', dir:'down', min:9, walk:38, stops:['W 4 St','Spring St','Canal St'], activity:'Dumpling rush' },
  market: { name:'Union Square', line:'M', dir:'up', min:10, walk:21, stops:['W 4 St','14 St'], activity:'Greenmarket hunt' },
  tandon: { name:'Tandon', line:'B', dir:'down', min:21, walk:67, stops:['W 4 St','Grand St','DeKalb Av'], activity:'Brooklyn class dash' },
  boardwalk: { name:'Coney Island', line:'D', dir:'down', min:58, walk:235, stops:['W 4 St','Grand St','Atlantic Av','Bay Pkwy','Stillwell Av'], activity:'Boardwalk arcade' },
  central: { name:'Central Park', line:'A', dir:'up', min:18, walk:75, stops:['W 4 St','14 St','34 St','59 St'], activity:'White squirrel encounter' },
} as const;
export type Excursion = keyof typeof EXCURSIONS;
export const excursions = Object.keys(EXCURSIONS) as Excursion[];
