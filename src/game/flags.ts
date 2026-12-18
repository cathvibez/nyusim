// Reads feature flags without slowing the boot: the game starts with the last values this
// browser saw (or the defaults), then refreshes from /api/flags. A changed flag takes effect
// right away where it can (the HUD view switch) and fully on the next load.
// Testers can force a value with ?flag=day1-classic-only:off (comma-separate several).
import { FLAG_DEFAULTS, type FlagKey, type FlagValues } from '../content/flags';

const STORE = 'nyusim.flags';
const listeners = new Set<() => void>();

function known(raw: unknown): Partial<FlagValues> {
  const out: Partial<FlagValues> = {};
  if (raw && typeof raw === 'object') {
    for (const key of Object.keys(FLAG_DEFAULTS) as FlagKey[]) {
      const v = (raw as Record<string, unknown>)[key];
      if (typeof v === 'boolean') out[key] = v;
    }
  }
  return out;
}

function cached(): Partial<FlagValues> {
  try { return known(JSON.parse(localStorage.getItem(STORE) ?? 'null')); } catch { return {}; }
}

function fromLink(): Partial<FlagValues> {
  const out: Record<string, boolean> = {};
  for (const part of new URLSearchParams(location.search).getAll('flag').flatMap((s) => s.split(','))) {
    const [key, v = 'on'] = part.split(':');
    if (key in FLAG_DEFAULTS) out[key] = !/^(off|false|0)$/i.test(v);
  }
  return known(out);
}

const forced = fromLink();
let values: FlagValues = { ...FLAG_DEFAULTS, ...cached(), ...forced };

export const flag = (key: FlagKey): boolean => values[key];

/** Call fn whenever a refresh changes a flag. Returns an unsubscribe function. */
export function onFlagsChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Fetch the current flags. Keeps the current values if the service is missing or slow. */
export async function refreshFlags() {
  try {
    const res = await fetch('api/flags', { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    if (!res.ok || !res.headers.get('content-type')?.includes('json')) return;
    const remote = known(await res.json());
    localStorage.setItem(STORE, JSON.stringify(remote));
    const next = { ...FLAG_DEFAULTS, ...remote, ...forced };
    const changed = (Object.keys(next) as FlagKey[]).some((k) => next[k] !== values[k]);
    values = next;
    if (changed) listeners.forEach((fn) => fn());
  } catch { /* offline, GitHub Pages or dev server: keep what we have */ }
}
