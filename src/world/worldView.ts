import { save, persist, viewUnlocked, type WorldView } from '../game/state';
import { toast } from '../ui/dom';
import { scaleUiWithView } from '../ui/uiScale';
import type { WorldScene, Npc } from '../scenes/WorldScene';
import type { SubwayScene } from '../scenes/SubwayScene';
import type { Pt } from './geometry';

/** Explicit playground links choose the initial view. Normal visits use the save. */
export function initialView(): WorldView {
  if (!viewUnlocked()) return 'classic';
  const mode = new URLSearchParams(location.search).get('view');
  if (mode === '2d') return 'classic';
  return mode === '2.5d' || save.settings.view === 'perspective' ? 'perspective' : 'classic';
}

export interface Direction {
  target: Pt;
  urgent: boolean;
  main?: boolean;
}

export interface ParkRenderer {
  element: HTMLElement;
  render(direction: Direction | null): void;
  pick(x: number, y: number): Npc | null;
  openStation(scene: SubwayScene): StationRenderer;
  dispose(): void;
}

export interface StationRenderer {
  render(): void;
  pick(x: number, y: number): Pt;
  dispose(): void;
}

/** Phaser owns input, saves and the simulation in both views. Only the visible
 * park camera changes. Keep one lazy Three renderer across switches and station trips. */
export class WorldViews {
  private renderer?: ParkRenderer;
  station?: StationRenderer;
  private closeStation?: () => void;
  private requested: WorldView = 'classic';
  private disposed = false;
  private pending?: AbortController;

  constructor(private world: WorldScene) {
    const sleep = () => { if (this.renderer) this.renderer.element.hidden = true; };
    const wake = () => this.showRequested();
    const restore = () => {
      world.map.invalidateGround();
      if (this.requested === 'classic') world.map.ensureGround();
    };
    const releasePage = (event: PageTransitionEvent) => {
      if (!event.persisted) dispose();
    };
    const dispose = () => {
      window.removeEventListener('pagehide', releasePage);
      world.game.renderer.off('restorewebgl', restore);
      this.disposed = true;
      this.pending?.abort();
      world.events.off('sleep', sleep);
      world.events.off('wake', wake);
      world.events.off('shutdown', dispose);
      world.events.off('destroy', dispose);
      this.closeStation?.();
      this.renderer?.dispose();
      scaleUiWithView(false);
    };
    window.addEventListener('pagehide', releasePage);
    world.game.renderer.on('restorewebgl', restore);
    world.events.on('sleep', sleep);
    world.events.on('wake', wake);
    world.events.once('shutdown', dispose);
    world.events.once('destroy', dispose);
    if (initialView() === 'perspective') {
      world.cameras.main.setAlpha(0);
      // A pending chunk request never reaches the import's error handler.
      // Let the player cancel it without reloading or losing other URL flags.
      const skip = document.getElementById('loading-classic')!;
      const timer = window.setTimeout(() => { skip.hidden = false; }, 5000);
      const cleanup = () => {
        clearTimeout(timer);
        skip.hidden = true;
        skip.onclick = null;
        world.events.off('shutdown', cleanup);
      };
      skip.onclick = () => {
        cleanup();
        void this.select('classic');
      };
      world.events.once('shutdown', cleanup);
      void this.select('perspective').finally(cleanup);
    } else this.showRequested();
  }

  get ready() {
    return this.requested === 'classic' || !!this.renderer;
  }

  get active() {
    return this.requested === 'perspective' ? this.renderer : undefined;
  }

  /** Lend the park canvas to W 4 St. Hide it during the Phaser train ride,
   * and keep the Classic station ready in case the context is lost mid-trip. */
  enterStation(scene: SubwayScene) {
    const renderer = this.active;
    if (!renderer) return;
    try {
      this.station = renderer.openStation(scene);
    } catch (error) {
      this.fallback(error);
      return;
    }
    const sleep = () => { renderer.element.hidden = true; };
    const wake = () => { renderer.element.hidden = false; };
    const close = () => {
      scene.events.off('sleep', sleep);
      scene.events.off('wake', wake);
      scene.events.off('shutdown', close);
      scene.cameras.main?.setAlpha(1);
      renderer.element.classList.remove('station-view');
      this.station?.dispose();
      this.station = undefined;
      this.closeStation = undefined;
    };
    this.closeStation = close;
    scene.events.on('sleep', sleep);
    scene.events.on('wake', wake);
    scene.events.once('shutdown', close);
    scene.cameras.main.setAlpha(0);
    renderer.element.classList.add('station-view');
    wake();
  }

  async select(view: WorldView) {
    if (this.disposed || this.requested === view) return;
    this.pending?.abort();
    this.requested = view;
    if (view === 'perspective' && !this.renderer) {
      // Remember the click even if Vite reloads during the lazy import.
      this.rememberView();
      this.world.hud.setView(view, true);
      const pending = this.pending = new AbortController();
      try {
        const { ThreeWorld } = await import('./three/ThreeWorld');
        if (pending.signal.aborted) return;
        const renderer = await ThreeWorld.create(this.world, () => {
          if (!pending.signal.aborted) this.fallback('WebGL context lost');
        }, pending.signal);
        if (pending.signal.aborted) {
          renderer.dispose();
          return;
        }
        this.renderer = renderer;
        this.world.game.canvas.parentElement!.append(renderer.element);
      } catch (error) {
        if (!pending.signal.aborted) this.fallback(error);
        return;
      } finally {
        if (this.pending === pending) this.pending = undefined;
      }
    }
    this.showRequested();
  }

  private showRequested() {
    if (this.requested === 'classic') this.world.map.ensureGround();
    if (this.renderer) this.renderer.element.hidden = !this.active || this.world.sys.isSleeping();
    // An alpha-zero camera still ticks its effects and receives pointer input.
    this.world.cameras.main.setAlpha(this.active ? 0 : 1);
    scaleUiWithView(!!this.active);
    this.world.hud.setView(this.requested);
    this.rememberView();
  }

  private rememberView() {
    const url = new URL(location.href);
    const mode = this.requested === 'perspective' ? '2.5d' : '2d';
    if (url.searchParams.has('view') && url.searchParams.get('view') !== mode) {
      url.searchParams.set('view', mode);
      history.replaceState(history.state, '', url);
    }
    if (save.settings.view !== this.requested) {
      save.settings.view = this.requested;
      persist();
    }
  }

  fallback(error: unknown) {
    this.pending?.abort();
    console.warn('Could not render the 2.5D view', error);
    this.closeStation?.();
    this.renderer?.dispose();
    this.renderer = undefined;
    if (this.requested === 'classic') return;
    this.requested = 'classic';
    this.showRequested();
    toast('3D view unavailable. Continuing in Classic.', 'info');
  }
}
