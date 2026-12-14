// The loading screen lives in index.html so it shows before any script arrives.
// These move its bar and fade it out once the park has drawn its first frame.

const fill = () => document.querySelector<HTMLElement>('#boot .fill');

/** 0..1 of the way to playable. */
export function bootProgress(v: number) {
  const f = fill();
  if (!f) return;
  f.classList.remove('wait');
  f.style.width = `${Math.round(8 + Math.max(0, Math.min(1, v)) * 92)}%`;
}

export function bootDone() {
  const boot = document.getElementById('boot');
  if (!boot || boot.classList.contains('done')) return;
  bootProgress(1);
  boot.classList.add('done');
  setTimeout(() => boot.remove(), 450);
}
