// Heads-up display: clock, money, stamina, objective, action button, phone, joystick.
import { el, uiRoot, isTouch } from './dom';
import { save, session, on, fmtClock } from '../game/state';

export interface HudCallbacks {
  onAction(): void;
  onPhone(): void;
  onZoom(dir: 1 | -1): void;
  onPause(): void;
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
    uiRoot.append(top, el('div', { className: 'hud-right' }, [el('div', { className: 'hud-row' }, [pauseBtn, phoneBtn]), zoom]), this.objective, this.prompt, this.actionBtn);
    if (isTouch()) this.buildJoystick();
    else uiRoot.append(el('div', { className: 'hud-keys', html: '<b>WASD</b> move · <b>Shift</b> sprint · <b>E</b> talk · <b>P</b> phone · <b>Esc</b> pause' }));
    on('state', () => this.refresh());
    this.refresh();
  }

  refresh() {
    this.moneyEl.textContent = `$${save.money.toFixed(0)}`;
  }

  tick() {
    this.clockEl.textContent = fmtClock(session.clock);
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

  setVisible(v: boolean) {
    uiRoot.classList.toggle('hud-hidden', !v);
  }

  private buildJoystick() {
    const base = el('div', { className: 'joy-base' });
    const knob = el('div', { className: 'joy-knob' });
    base.append(knob);
    const sprintBtn = el('button', { className: 'sprint-btn', text: '🏃' });
    uiRoot.append(base, sprintBtn);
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
      this.stick.sprint = d > R * 1.4 || this.stick.sprint;
    };
    base.addEventListener('pointermove', move);
    const end = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      knob.style.transform = '';
      this.stick.x = this.stick.y = 0;
    };
    base.addEventListener('pointerup', end);
    base.addEventListener('pointercancel', end);
    sprintBtn.addEventListener('pointerdown', () => { this.stick.sprint = true; sprintBtn.classList.add('on'); });
    const off = () => { this.stick.sprint = false; sprintBtn.classList.remove('on'); };
    sprintBtn.addEventListener('pointerup', off);
    sprintBtn.addEventListener('pointercancel', off);
    sprintBtn.addEventListener('pointerleave', off);
  }
}
