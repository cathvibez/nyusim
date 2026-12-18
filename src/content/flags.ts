// Feature flags: switched per environment in the Vercel dashboard (Flags tab) without a redeploy.
// Each key must match the flag's key on Vercel. The value here is what players get when the
// flag service can't be reached (GitHub Pages, `npm run dev`, offline) or the flag is archived.
export const FLAG_DEFAULTS = {
  /** Day 1 is Classic only; the 2.5D switch appears after the first night. */
  'day1-classic-only': true,
} satisfies Record<string, boolean>;

export type FlagKey = keyof typeof FLAG_DEFAULTS;
export type FlagValues = Record<FlagKey, boolean>;
