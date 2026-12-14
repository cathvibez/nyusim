// Heads-up display: clock, money, stamina, objective, action button, phone, joystick.
import { el, uiRoot, isTouch } from './dom';
import { save, session, on, fmtDayClock, syncClockDay, persist } from '../game/state';

export interface HudCallbacks {
  onAction(): void;
  onPhone(): void;
  onZoom(dir: 1 | -1): void;
  onPause(): void;
  onMap(): void;
}


export class Hud {
  private clockEl = el('div', { className: 'hud-clock' });
  private moneyEl = el('div', { className: 'hud-money' });
  private staminaFill = el('div', { className: 'stamina-fill' });
  private buffIcon = el('img', { className: 'px-icon buff-icon hidden', attrs: { src: 'sprites/item_halal_platter.png', alt: 'Halal buff', title: 'Fueled by Sami\'s halal' } });
  private objective = el('div', { className: 'hud-objective hidden' });
  private actionBtn: HTMLButtonElement;
  private prompt = el('div', { className: 'hud-prompt hidden' });
  readonly stick = { x: 0, y: 0, sprint: false };

  constructor(cb: HudCallbacks) {
    const top = el('div', { className: 'hud-top' }, [
      el('div', { className: 'hud-pill' }, [this.clockEl, this.moneyEl]),
      el('div', { className: 'stamina-row' }, [el('div', { className: 'stamina' }, [this.staminaFill]), this.buffIcon]),
    ]);
    const phoneBtn = el('button', { className: 'hud-btn phone-btn', html: '<img class="px-icon" src="sprites/item_smartphone.png" alt=""><span>Phone</span>', attrs: { 'aria-label': 'Open phone (P)' }, onClick: cb.onPhone });
    const zoom = el('div', { className: 'zoom-btns' }, [
      el('button', { className: 'hud-btn small', text: '+', attrs: { 'aria-label': 'Zoom in' }, onClick: () => cb.onZoom(1) }),
      el('button', { className: 'hud-btn small', text: '−', attrs: { 'aria-label': 'Zoom out' }, onClick: () => cb.onZoom(-1) }),
    ]);
    this.actionBtn = el('button', { className: 'action-btn hidden', text: 'E', onClick: cb.onAction });
    const pauseBtn = el('button', { className: 'hud-btn small pause-btn', html: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><rect x="4" y="3" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="12" y="3" width="4" height="14" rx="1.2" fill="currentColor"/></svg>', attrs: { 'aria-label': 'Pause (Esc)', title: 'Pause (Esc)' }, onClick: cb.onPause });
    const mapBtn = el('button', { className: 'hud-btn map-btn', html: '<i class="hud-ico" aria-hidden="true">🗺️</i><span>Map</span>', attrs: { 'aria-label': 'Map and travel (M)', title: 'Map and travel (M)' }, onClick: cb.onMap });
    uiRoot.classList.toggle('touch', isTouch());
    uiRoot.append(top, el('div', { className: 'hud-right' }, [el('div', { className: 'hud-row' }, [pauseBtn, mapBtn, phoneBtn]), zoom]), this.objective, this.prompt, this.actionBtn);
    if (isTouch()) this.buildJoystick();
    else this.buildControlsCard();
    on('state', () => this.refresh());
    // iOS can leave the page scrolled after the keyboard closes or the toolbar resizes,
    // pushing the top-right buttons off screen; the game never scrolls, so snap back.
    const unscroll = () => { if (window.scrollX || window.scrollY) window.scrollTo(0, 0); document.documentElement.scrollTop = document.body.scrollTop = 0; };
    document.addEventListener('focusout', () => setTimeout(unscroll, 50));
    window.visualViewport?.addEventListener('resize', unscroll);
    window.addEventListener('orientationchange', () => setTimeout(unscroll, 300));
    this.refresh();
  }

  private runBtn?: HTMLButtonElement;

  toggleRun() {
    session.autoRun = !session.autoRun;
    this.paintRun();
  }

  private paintRun() {
    if (!this.runBtn) return;
    this.runBtn.classList.toggle('on', session.autoRun);
    this.runBtn.innerHTML = isTouch()
      ? `<span class="rb-icon">🏃</span><span class="rb-label">${session.autoRun ? 'RUNNING' : 'RUN OFF'}</span>`
      : `🏃 <b>${session.autoRun ? 'Running: ON' : 'Run: OFF'}</b>`;
  }

  /** Desktop: an always-visible keycap legend (collapsible), with the run toggle inside it. */
  private buildControlsCard() {
    const key = (k: string) => `<kbd>${k}</kbd>`;
    const rows: [string, string][] = [
      [`${key('W')}${key('A')}${key('S')}${key('D')}`, 'Move'],
      [`hold ${key('Shift')}`, '<b>Sprint</b>'],
      [`${key('R')}`, 'Toggle run on/off'],
      [`${key('E')}`, 'Talk / play'],
      [`${key('P')} ${key('M')} ${key('Esc')}`, 'Phone · Map · Pause'],
    ];
    this.runBtn = el('button', { className: 'run-btn', attrs: { 'aria-label': 'Toggle run (R)' }, onClick: () => this.toggleRun() });
    const body = el('div', { className: 'cc-body' }, [
      el('table', {}, rows.map(([k, v]) => el('tr', {}, [el('td', { html: k }), el('td', { html: v })]))),
      this.runBtn,
    ]);
    const setOpen = (open: boolean) => {
      save.settings.hints = open;
      uiRoot.classList.toggle('no-hints', !open);
      persist();
    };
    const card = el('div', { className: 'controls-card' }, [
      el('div', { className: 'cc-head' }, [
        el('b', { text: '⌨️ Controls' }),
        el('button', { className: 'cc-toggle', attrs: { 'aria-label': 'Show or hide controls' }, onClick: () => setOpen(uiRoot.classList.contains('no-hints')) }),
      ]),
      body,
    ]);
    uiRoot.append(card);
    this.paintRun();
  }

  refresh() {
    this.moneyEl.textContent = `$${save.money.toFixed(0)}`;
  }

  tick() {
    // self-heal: if a mini-game closed without restoring the HUD, bring the buttons back
    if (!session.busy && uiRoot.classList.contains('hud-hidden')) this.setVisible(true);
    syncClockDay();
    this.clockEl.textContent = fmtDayClock(session.clock);
    this.staminaFill.style.width = `${Math.round(session.stamina * 100)}%`;
    const buffed = performance.now() < session.halalBuffUntil;
    this.staminaFill.classList.toggle('buffed', buffed);
    this.buffIcon.classList.toggle('hidden', !buffed);
  }

  setPrompt(text: string | null) {
    if (!text) {
      this.prompt.classList.add('hidden');
      this.actionBtn.classList.add('hidden');
      return;
    }
    this.prompt.textContent = isTouch() ? text : `[E] ${text}`;
    this.prompt.classList.remove('hidden');
    this.actionBtn.classList.remove('hidden');
    this.actionBtn.textContent = isTouch() ? '💬' : 'E';
  }

  setObjective(html: string | null, urgent = false) {
    if (!html) { this.objective.classList.add('hidden'); return; }
    this.objective.innerHTML = html;
    this.objective.classList.remove('hidden');
    this.objective.classList.toggle('urgent', urgent);
  }

  private walkChip: HTMLElement | null = null;
  private walkFill: HTMLElement | null = null;
  private walkEta: HTMLElement | null = null;

  /** "Walking to X" chip with a cancel button; pass null to hide.
   *  With onSkip (fast-forward walks) the chip reads "⏩ X" and tapping it, not the ✕, skips ahead. */
  setWalking(label: string | null, onCancel?: () => void, onSkip?: () => void) {
    this.walkChip?.remove();
    this.walkChip = this.walkFill = this.walkEta = null;
    if (!label) return;
    const x = el('button', {
      text: '✕', attrs: { 'aria-label': 'Stop walking' },
      onClick: (e: Event) => { e.stopPropagation(); onCancel?.(); },
    });
    this.walkFill = el('div', { className: 'walk-fill' });
    this.walkEta = el('span', { className: 'walk-eta' });
    this.walkChip = el('div', { className: onSkip ? 'walk-chip ff' : 'walk-chip' }, [
      el('span', { text: `${onSkip ? '⏩' : '🚶'} ${label}` }), this.walkEta, x,
      el('div', { className: 'walk-bar' }, [this.walkFill]),
    ]);
    if (onSkip) {
      this.walkChip.title = 'Tap to skip ahead';
      this.walkChip.addEventListener('click', () => onSkip());
    }
    uiRoot.append(this.walkChip);
  }

  /** Fills the walking chip's bar (0..1) and shows the seconds left. */
  setWalkProgress(frac: number, secsLeft: number) {
    if (!this.walkFill || !this.walkEta) return;
    this.walkFill.style.width = `${Math.round(Math.min(1, Math.max(0, frac)) * 100)}%`;
    this.walkEta.textContent = `${Math.max(0, Math.ceil(secsLeft))}s`;
  }

  setVisible(v: boolean) {
    uiRoot.classList.toggle('hud-hidden', !v);
  }

  private buildJoystick() {
    const base = el('div', { className: 'joy-base' });
    const knob = el('div', { className: 'joy-knob' });
    base.append(knob);
    // tap to toggle running (no need to hold a second finger down)
    this.runBtn = el('button', { className: 'sprint-btn', attrs: { 'aria-label': 'Toggle run' }, onClick: () => this.toggleRun() });
    this.paintRun();
    uiRoot.append(base, this.runBtn);
    let id: number | null = null;
    let cx = 0, cy = 0;
    const R = 50;
    base.addEventListener('pointerdown', (e) => {
      id = e.pointerId;
      base.setPointerCapture(e.pointerId);
      const r = base.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
      move(e);
    });
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.stick.x = dx / R;
      this.stick.y = dy / R;
      this.stick.sprint = d > R * 1.25; // pushing past the edge sprints while held
    };
    base.addEventListener('pointermove', move);
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      knob.style.transform = '';
      this.stick.x = this.stick.y = 0;
      this.stick.sprint = false;
    };
    base.addEventListener('pointerup', end);
    base.addEventListener('pointercancel', end);
  }
}
