import { ariItems } from '../content/backpack';
import { formatMoney } from '../game/money';
import { unreadCount } from '../game/contacts';
import { localize } from './language';
// Heads-up display: clock, money, stamina, objective, action button, phone, joystick.
import { el, uiRoot, isTouch } from './dom';
import { nextGoal, todoLeft, daysOn } from '../game/days';
import { save, session, on, fmtDayClock, persist, viewUnlocked, type WorldView } from '../game/state';

export interface HudCallbacks {
  onWait(): void;
  onAction(): void;
  onBackpack(): void;
  onPhone(): void;
  onZoom(dir: 1 | -1): void;
  onPause(): void;
  onMap(): void;
  onGoal(pin: string): void;
  onView(view: WorldView): void;
}


export class Hud {
  private clockEl = el('div', { className: 'hud-clock' });
  private moneyEl = el('div', { className: 'hud-money' });
  private staminaFill = el('div', { className: 'stamina-fill' });
  private buffIcon = el('img', { className: 'px-icon buff-icon hidden', attrs: { src: 'sprites/item_halal_platter.png', alt: 'Halal buff', title: 'Fueled by Sami\'s halal' } });
  private story = el('button', { className: 'story-chip hidden' });
  private objective = el('div', { className: 'hud-objective hidden' });
  private waitBtn: HTMLButtonElement;
  private actionBtn: HTMLButtonElement;
  private prompt: HTMLButtonElement;
  readonly stick = { x: 0, y: 0 };
  private campus = '';
  private looking = false;
  private lookButton = el('button', {
    className: 'hud-btn campus-view hidden',
    onClick: () => { this.looking = !this.looking; this.lookButton.blur(); },
  });
  private viewSwitch = el('div', { className: 'view-switch', attrs: { role: 'group', 'aria-label': 'Park view' } });

  constructor(cb: HudCallbacks) {
    const top = el('div', { className: 'hud-top' }, [
      el('div', { className: 'hud-pill' }, [this.clockEl, this.moneyEl]),
      el('div', { className: 'stamina-row' }, [el('div', { className: 'stamina' }, [this.staminaFill]), this.buffIcon]),
    ]);
    const phoneBtn = this.phoneBtn = el('button', { className: 'hud-btn phone-btn', html: '<img class="px-icon" src="sprites/item_smartphone.png" alt=""><span>Phone</span>', attrs: { 'aria-label': 'Open phone (P)' }, onClick: cb.onPhone });
    const zoom = el('div', { className: 'zoom-btns' }, [
      el('button', { className: 'hud-btn small', text: '+', attrs: { 'aria-label': 'Zoom in' }, onClick: () => cb.onZoom(1) }),
      el('button', { className: 'hud-btn small', text: '−', attrs: { 'aria-label': 'Zoom out' }, onClick: () => cb.onZoom(-1) }),
    ]);
    const viewButton = (key: WorldView, label: string, title: string, path: string) => el('button', {
      attrs: { 'data-view': key, title, 'aria-pressed': String(key === 'classic') },
      html: `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>${label}`,
      onClick: (e) => {
        if (e.detail) (e.currentTarget as HTMLElement).blur();
        cb.onView(key);
      },
    });
    this.lookButton.addEventListener('keydown', e => {
      if (e.key === ' ' || e.key === 'Enter') e.stopPropagation();
    });
    this.viewSwitch.append(
      viewButton('classic', 'Classic', 'Illustrated park', 'M2 5l5-2 6 2 5-2v12l-5 2-6-2-5 2z M7 3v12 M13 5v12'),
      viewButton('perspective', '2.5D', 'Fixed-angle 3D park', 'M10 1l8 4.5v9L10 19l-8-4.5v-9z M2 5.5l8 4.5 8-4.5 M10 10v9'),
    );
    this.viewSwitch.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') e.stopPropagation();
    });
    this.waitBtn = el('button', { className: 'hud-btn bench-wait hidden', text: isTouch() ? '⏳ Wait' : '⏳ Wait (T)', onClick: cb.onWait });
    uiRoot.append(this.waitBtn, this.story);
    this.story.onclick = () => {
      const pin = nextGoal()?.pin;
      if (pin && !session.busy) cb.onGoal(pin);
    };
    this.prompt = el('button', { className: 'hud-prompt hidden', onClick: cb.onAction });
    this.actionBtn = el('button', { className: 'action-btn hidden', text: 'E', onClick: cb.onAction });
    const pauseBtn = el('button', { className: 'hud-btn small pause-btn', html: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><rect x="4" y="3" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="12" y="3" width="4" height="14" rx="1.2" fill="currentColor"/></svg>', attrs: { 'aria-label': 'Pause (Esc)', title: 'Pause (Esc)' }, onClick: cb.onPause });
    const backpackBtn = el('button', { className: 'hud-btn backpack-btn', html: '<i class="hud-ico" aria-hidden="true">🎒</i><span>Backpack</span>', attrs: { 'aria-label': 'Open backpack (B)', title: 'Open backpack (B)' }, onClick: cb.onBackpack });
    backpackBtn.append(this.returnItem);
    const mapBtn = el('button', { className: 'hud-btn map-btn', html: '<i class="hud-ico" aria-hidden="true">🗺️</i><span>Map</span>', attrs: { 'aria-label': 'Map and travel (M)', title: 'Map and travel (M)' }, onClick: cb.onMap });
    uiRoot.classList.toggle('touch', isTouch());
    uiRoot.append(top, el('div', { className: 'hud-right' }, [
      el('div', { className: 'hud-row' }, [pauseBtn, backpackBtn, mapBtn, phoneBtn]),
      el('div', { className: 'hud-row' }, [this.viewSwitch, zoom]), this.lookButton,
    ]), this.objective, this.prompt, this.actionBtn);
    if (isTouch()) this.buildJoystick();
    this.buildHint();
    on('state', () => this.refresh());
    on('todo', () => this.refreshTodo());
    this.refreshTodo();
    // iOS can leave the page scrolled after the keyboard closes or the toolbar resizes,
    // pushing the top-right buttons off screen; the game never scrolls, so snap back.
    const unscroll = () => { if (window.scrollX || window.scrollY) window.scrollTo(0, 0); document.documentElement.scrollTop = document.body.scrollTop = 0; };
    document.addEventListener('focusout', () => setTimeout(unscroll, 50));
    window.visualViewport?.addEventListener('resize', unscroll);
    window.addEventListener('orientationchange', () => setTimeout(unscroll, 300));
    this.refresh();
  }

  private runBtn?: HTMLButtonElement;

  campusView(name = '') {
    if (this.campus !== name) {
      this.campus = name;
      this.looking = false;
      this.lookButton.classList.toggle('hidden', !name);
    }
    const label = this.looking ? 'Back to park' : 'View ' + name;
    if (name && this.lookButton.textContent !== localize(label)) this.lookButton.replaceChildren(el('span', { text: label }));
    return this.looking;
  }

  setView(view: WorldView, loading = false) {
    if (view === 'classic') this.campusView();
    uiRoot.classList.toggle('classic-light', view === 'classic');
    this.viewSwitch.setAttribute('aria-busy', String(loading));
    for (const button of this.viewSwitch.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.view === view));
    }
  }

  toggleRun() {
    session.autoRun = !session.autoRun;
    this.paintRun();
  }

  private paintRun() {
    if (!this.runBtn) return;
    this.runBtn.classList.toggle('on', session.autoRun);
    this.runBtn.innerHTML = `<span class="rb-icon">🏃</span><span class="rb-label">${session.autoRun ? 'RUNNING' : 'RUN OFF'}</span>`;
  }

  /** Bottom-left one-line controls hint for the device in use (keyboard or touch).
   *  Switches on the last input, fades after you've moved for a few seconds, and stays gone after that. */
  private hint = el('div', { className: 'controls-hint hidden', attrs: { role: 'note' } });
  private hintMode: 'keys' | 'touch' = isTouch() ? 'touch' : 'keys';
  private movedFor = 0;

  private buildHint() {
    uiRoot.append(this.hint);
    if (save.settings.hints && !save.flags.controlsHintDone) this.hint.classList.remove('hidden');
    this.paintHint();
    window.addEventListener('keydown', () => this.setHintMode('keys'), true);
    window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.setHintMode('touch'); }, true);
  }

  private setHintMode(m: 'keys' | 'touch') {
    if (m === this.hintMode) return;
    this.hintMode = m;
    this.paintHint();
  }

  private paintHint() {
    const key = (k: string) => `<kbd>${k}</kbd>`;
    this.hint.innerHTML = this.hintMode === 'keys'
      ? `${key('WASD')} move · hold ${key('Shift')} run · ${key('E')} talk · ${key('P')} phone · ${key('M')} map`
      : 'Drag the stick to move · tap 💬 to talk';
  }

  /** Called every frame with the player's movement; fades the hint once they've got the hang of it. */
  noteMoving(dt: number) {
    if (save.flags.controlsHintDone || this.hint.classList.contains('hidden')) return;
    this.movedFor += dt;
    if (this.movedFor < 4) return;
    save.flags.controlsHintDone = true;
    persist();
    this.hint.classList.add('fading');
    setTimeout(() => this.hint.classList.add('hidden'), 700);
  }

  /** Settings toggle: turning hints back on shows the hint again. */
  private hintsOn = save.settings.hints;
  setHintsOn(on: boolean) {
    const was = this.hintsOn;
    this.hintsOn = on;
    if (on === was) return; // only react to the player flipping the setting, not to startup
    if (on) { save.flags.controlsHintDone = false; this.movedFor = 0; this.hint.classList.remove('fading', 'hidden'); }
    else this.hint.classList.add('hidden');
  }

  private returnItem = el('img', { className: 'pack-return hidden', attrs: { alt: '' } });
  private phoneBtn!: HTMLButtonElement;
  private phoneBadge = el('b', { className: 'phone-badge hidden' });
  /** Orientation Week to-do: how many must-dos are left, and a glow until the phone is opened after Jess's intro. */
  refreshTodo() {
    if (!this.phoneBadge.parentElement) this.phoneBtn.append(this.phoneBadge);
    const goal = nextGoal();
    this.story.dataset.goal = goal?.id ?? '';
    this.story.classList.toggle('hidden', !goal);
    if (goal) this.story.textContent = '★  ' + goal.text + '  ›';
    this.viewSwitch.classList.toggle('hidden', !viewUnlocked());
    const left = todoLeft();
    this.phoneBtn.classList.toggle('has-unread', unreadCount() > 0);
    this.phoneBadge.textContent = String(left);
    this.phoneBadge.classList.toggle('hidden', !left);
    this.phoneBtn.classList.toggle('glow', !!save.flags.todoIntro && !save.flags.phoneSeen && daysOn());
  }

  refresh() {
    this.refreshTodo();
    const carry = save.squirrel.carry;
    this.returnItem.classList.toggle('hidden', !carry);
    if (carry && this.returnItem.dataset.item !== carry.id) {
      this.returnItem.dataset.item = carry.id;
      this.returnItem.src = `sprites/${ariItems[carry.id].sprite}.png`;
    }
    this.moneyEl.textContent = `$${formatMoney(save.money, 0)}`;
  }

  tick() {
    // self-heal: if a mini-game closed without restoring the HUD, bring the buttons back
    if (!session.busy && uiRoot.classList.contains('hud-hidden')) this.setVisible(true);
    if (daysOn() && !session.busy && this.story.dataset.goal !== (nextGoal()?.id ?? '')) this.refreshTodo();
    const hour = session.clock / 60;
    const icon = hour < 6 || hour >= 20 ? '🌙' : hour < 9 ? '🌅' : hour < 17 ? '☀️' : '🌇';
    const clock = `${icon} ${fmtDayClock()}`;
    if (this.clockEl.textContent !== localize(clock)) {
      this.clockEl.textContent = clock;
      const night = Math.min(1, Math.max(0, (hour - 18) / 3, (8 - hour) / 3));
      const dusk = Math.max(0, 1 - Math.abs(hour - 18) / 2);
      uiRoot.style.setProperty('--night', String(night * 0.48));
      uiRoot.style.setProperty('--dusk', String(dusk * 0.22));
    }
    this.staminaFill.style.width = `${Math.round(session.stamina * 100)}%`;
    const buffed = performance.now() < session.halalBuffUntil;
    this.staminaFill.classList.toggle('buffed', buffed);
    this.buffIcon.classList.toggle('hidden', !buffed);
  }

  setWaiting(visible: boolean) {
    this.waitBtn.classList.toggle('hidden', !visible);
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
    this.actionBtn.textContent = isTouch() ? (text.startsWith('Enter ') ? '🚪' : '💬') : 'E';
    this.actionBtn.setAttribute('aria-label', text);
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
  }
}
