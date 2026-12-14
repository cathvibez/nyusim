// The loading screen lives in index.html so it shows before any script arrives.
// This moves its bar; src/main.ts fades the screen out once the park has drawn its first frame.

const fill = () => document.querySelector<HTMLElement>('#loading .fill');

/** 0..1 of the way to playable. */
export function bootProgress(v: number) {
  const f = fill();
  if (!f) return;
  f.classList.remove('wait');
  f.style.width = `${Math.round(8 + Math.max(0, Math.min(1, v)) * 92)}%`;
}
