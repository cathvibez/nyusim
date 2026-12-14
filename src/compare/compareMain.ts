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
  app.setTimeOfDay(h);
  timeSlider.value = String(((h % 24) + 24) % 24);
  timeLabel.textContent = fmtHour(h);
};
(window as unknown as { __playground: FountainPlayground }).__playground = app;

// ---- Mode Switcher (2D / 2.5D HD-2D / 3D)
const HINTS: Record<VisualMode, string> = {
  '2d': '2D Pixel: Orthographic front-on camera · flat crisp pixel sprites · zero perspective warp',
  '2.5d': '2.5D HD-2D: Pixel-art sprites inside a 3D lit Washington Square diorama with soft depth-of-field',
  '3d': '3D Cozy: Full stylized 3D models · drag to orbit camera · scroll to zoom',
};

const modeBtns = [...document.querySelectorAll<HTMLButtonElement>('[data-mode]')];
const pickMode = (m: VisualMode) => {
  app.setMode(m);
  modeBtns.forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  modeHint.textContent = HINTS[m];
};
modeBtns.forEach((b) => b.addEventListener('click', () => pickMode(b.dataset.mode as VisualMode)));
pickMode('2.5d');

// ---- Day-to-Night Slider, Presets & Auto-Cycle
const setHour = (h: number) => {
  app.setTimeOfDay(h);
  timeSlider.value = String(h);
  timeLabel.textContent = fmtHour(h);
};
timeSlider.addEventListener('input', () => setHour(parseFloat(timeSlider.value)));
document.querySelectorAll<HTMLButtonElement>('[data-hour]').forEach((b) => {
  b.addEventListener('click', () => {
    autoCycle = false;
    autoBtn.classList.remove('on');
    setHour(parseFloat(b.dataset.hour!));
  });
});

let autoCycle = false;
autoBtn.addEventListener('click', () => {
  autoCycle = !autoCycle;
  autoBtn.classList.toggle('on', autoCycle);
  autoBtn.textContent = autoCycle ? '⏸ Pause' : '▶ Cycle';
});

let lastNow = performance.now();
const tickCycle = (now: number) => {
  const dt = Math.min(0.1, (now - lastNow) / 1000);
  lastNow = now;
  if (autoCycle) {
    const next = (parseFloat(timeSlider.value) + dt * 1.4) % 24;
    setHour(next);
  }
  requestAnimationFrame(tickCycle);
};
setHour(16.2);
requestAnimationFrame(tickCycle);

promptEl.addEventListener('click', () => app.interact());
