// Feature switches. Everything here is OFF for players until we flip it.
// Try a feature on any preview by adding it to the link, e.g. …vercel.app/?dayretry
// ?dayretry=demo also tags one task as today's must-do and jumps the clock to 11:30 PM, to see a day end fast.
const params = new URLSearchParams(location.search);

export const FEATURES = {
  /** Orientation Week days: at midnight (or sleeping at Goddard), unfinished must-do tasks replay the day. */
  dayRetry: false,
};

export const feature = (name: keyof typeof FEATURES): boolean =>
  FEATURES[name] || (params.has(name.toLowerCase()) && params.get(name.toLowerCase()) !== '0');

export const featureMode = (name: keyof typeof FEATURES): string | null => params.get(name.toLowerCase());
