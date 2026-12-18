import { parkTracks } from '../content/parkMusic';
import { persist, save } from './state';

/** One streaming player for both park views. Keep the playback position across interruptions. */
export class ParkMusic {
  private audio = new Audio();
  private listeners = new AbortController();
  private unlocked = false;
  private suspended = false;
  private index = 0;
  onChange?: () => void;

  constructor() {
    this.audio.volume = 0.22;
    this.audio.onended = () => this.select((this.index + 1) % parkTracks.length);
    this.audio.onplaying = this.audio.onpause = this.audio.onerror = () => this.onChange?.();
    const options = { signal: this.listeners.signal, capture: true };
    const unlock = () => {
      if (this.unlocked || !save.seenIntro) return;
      this.unlocked = true;
      this.sync();
    };
    for (const event of ['click', 'pointerup', 'keydown']) window.addEventListener(event, unlock, options);
    document.addEventListener('visibilitychange', () => this.sync(), options);
  }

  get playing() {
    return this.audio.paused || this.audio.error ? -1 : this.index;
  }

  select(index: number) {
    this.index = index;
    this.audio.src = `audio/${parkTracks[index].file}.mp3`;
    this.sync();
  }

  enable(enabled: boolean) {
    save.settings.music = enabled;
    persist();
    this.start();
  }

  start() {
    this.unlocked = true;
    this.sync();
  }

  suspend(value: boolean) {
    this.suspended = value;
    this.sync();
  }

  private sync() {
    if (!this.unlocked || !save.settings.music || this.suspended || document.hidden) {
      this.audio.pause();
      return;
    }
    if (!this.audio.src) this.audio.src = `audio/${parkTracks[this.index].file}.mp3`;
    void this.audio.play().catch(error => {
      // A browser may still require a direct gesture after a tab switch.
      if (error.name === 'NotAllowedError') this.unlocked = false;
    });
  }

  destroy() {
    this.listeners.abort();
    this.onChange = undefined;
    this.audio.onended = this.audio.onplaying = this.audio.onpause = this.audio.onerror = null;
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
  }
}
