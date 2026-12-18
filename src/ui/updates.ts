// Build number, and a "new version" prompt when a newer build is deployed.
// Saves live in localStorage, so reloading into a new build keeps all progress.
import { el, uiRoot } from './dom';
import { persist } from '../game/state';

declare const __BUILD__: { sha: string; built: string };
export const BUILD = __BUILD__;

/** "Build 1a2b3c4 · Dec 17" for the Pause menu and bug reports. */
export function buildLabel() {
  const day = new Date(BUILD.built).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `Build ${BUILD.sha} · ${day}`;
}

const RELOAD_PARAM = 'build';

/** Check now, whenever the tab comes back, and every 10 minutes. */
let watching = false;
export function watchForUpdates() {
  if (watching) return;
  watching = true;
  // Drop the cache-busting parameter a reload added, keeping every other flag in the link.
  const url = new URL(location.href);
  if (url.searchParams.has(RELOAD_PARAM)) {
    url.searchParams.delete(RELOAD_PARAM);
    history.replaceState(history.state, '', url);
  }
  if (import.meta.env.DEV) return;
  let found = false;
  const check = async () => {
    if (found || document.hidden) return;
    try {
      const res = await fetch('./version.json', { cache: 'no-store' });
      if (!res.ok) return;
      const latest = await res.json() as { sha?: string };
      if (latest.sha && latest.sha !== BUILD.sha) {
        found = true;
        offerReload(latest.sha);
      }
    } catch {
      /* offline: try again later */
    }
  };
  setTimeout(check, 3000);
  setInterval(check, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void check(); });
}

function offerReload(sha: string) {
  uiRoot.append(el('button', {
    className: 'update-chip',
    html: '<span aria-hidden="true">✨</span> New version · tap to reload',
    onClick: () => {
      persist();
      // A new query string skips a cached copy of the page (GitHub Pages keeps it ~10 minutes).
      const next = new URL(location.href);
      next.searchParams.set(RELOAD_PARAM, sha);
      location.replace(next);
    },
  }));
}
