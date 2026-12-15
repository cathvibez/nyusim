import { uiRoot } from './dom';

// The 2.5D cameras frame the same patch of park or station at any window size, so their art grows
// with the window, while the HUD and dialogs are sized in CSS pixels. On a window past 1600×900
// (a big monitor, or a browser zoomed out) they would shrink next to the art. Grow them with it.
// Classic caps its camera zoom, so it keeps the UI at its normal size.
const BASE_W = 1600, BASE_H = 900, MAX = 4;
let on = false;
let zoom = 1;

function apply() {
  const s = on ? Math.min(MAX, Math.max(1, Math.min(innerWidth / BASE_W, innerHeight / BASE_H))) : 1;
  zoom = Math.round(s * 20) / 20;
  uiRoot.style.zoom = zoom > 1 ? String(zoom) : '';
}
addEventListener('resize', apply);

export function scaleUiWithView(active: boolean) {
  on = active;
  apply();
}

/** The same factor, for the lettering the 2.5D overlay draws on its canvas. */
export function uiZoom() {
  return zoom;
}
