// Entry point for the interactive Three.js 2D / 2.5D / 3D + Day-to-Night Fountain Sandbox (compare.html).
import '@fontsource-variable/fredoka';
import { FountainPlayground, VisualMode } from './FountainPlayground';
import { fmtHour } from './dayNight';

const stage = document.getElementById('stage')!;
const promptEl = document.getElementById('prompt')!;
const toastEl = document.getElementById('toast')!;
const timeSlider = document.getElementById('time-slider') as HTMLInputElement;
const timeLabel = document.getElementById('time-label')!;
const autoBtn = document.getElementById('auto-btn') as HTMLButtonElement;
const modeHint = document.getElementById('mode-hint')!;
const playLink = document.querySelector<HTMLAnchorElement>('.play-link')!;

let toastTimer = 0;
const showToast = (text: string) => {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2800);
};

const app = new FountainPlayground(stage, {
  onPrompt: (t) => {
    if (!t) { promptEl.classList.add('hidden'); return; }
    promptEl.textContent = t;
    promptEl.classList.remove('hidden');
  },
  onToast: showToast,
});

// Expose setTimeOfDay globally so you can also call it from DevTools!
(window as unknown as { setTimeOfDay: (h: number) => void; __playground: FountainPlayground }).setTimeOfDay = (h: number) => {
  setHour(((h % 24) + 24) % 24);
};
(window as unknown as { __playground: FountainPlayground }).__playground = app;

// ---- Mode Switcher (2D / 2.5D HD-2D / 3D)
const HINTS: Record<VisualMode, string> = {
  '2d': 'Pixel art · fixed overhead camera',
  '2.5d': 'Pixel characters · fixed perspective in a 3D park',
  '3d': 'Drag to orbit · scroll to zoom · playground only',
};

const modeBtns = [...document.querySelectorAll<HTMLButtonElement>('[data-mode]')];
const pickMode = (m: VisualMode) => {
  app.setMode(m);
  modeBtns.forEach((b) => {
    b.classList.toggle('on', b.dataset.mode === m);
    b.setAttribute('aria-pressed', String(b.dataset.mode === m));
  });
  modeHint.textContent = HINTS[m];
  playLink.href = m === '3d' ? './' : `./?view=${m}`;
  playLink.textContent = m === '3d' ? 'Back to the full game →' : `Play the full game in ${m === '2d' ? 'Classic' : '2.5D'} →`;
};
modeBtns.forEach((b) => b.addEventListener('click', () => pickMode(b.dataset.mode as VisualMode)));
pickMode('2.5d');

// ---- Day-to-Night Slider, Presets & Auto-Cycle
let hour = 16.2;
let autoCycle = false;
const setCycle = (enabled: boolean) => {
  autoCycle = enabled;
  autoBtn.classList.toggle('on', enabled);
  autoBtn.textContent = enabled ? '⏸ Pause' : '▶ Cycle';
};
const setHour = (h: number) => {
  // The slider rounds to 0.05 h. Keep sub-step frame increments separately.
  hour = h;
  app.setTimeOfDay(h);
  timeSlider.value = String(h);
  timeLabel.textContent = fmtHour(h);
};
timeSlider.addEventListener('input', () => {
  setCycle(false);
  setHour(parseFloat(timeSlider.value));
});
document.querySelectorAll<HTMLButtonElement>('[data-hour]').forEach((b) => {
  b.addEventListener('click', () => {
    setCycle(false);
    setHour(parseFloat(b.dataset.hour!));
  });
});

autoBtn.addEventListener('click', () => setCycle(!autoCycle));

let lastNow = performance.now();
const tickCycle = (now: number) => {
  const dt = Math.min(0.1, (now - lastNow) / 1000);
  lastNow = now;
  if (autoCycle) setHour((hour + dt * 1.4) % 24);
  requestAnimationFrame(tickCycle);
};
setHour(hour);
requestAnimationFrame(tickCycle);

promptEl.addEventListener('click', () => app.interact());
