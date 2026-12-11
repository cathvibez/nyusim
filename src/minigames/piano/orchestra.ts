// Sampled orchestra for the Jazz Hands Rhapsody modes.
// Real instrument recordings from VSCO 2 Community Edition by Versilian Studios (CC0, public domain):
// violin section, cello section, French horn and clarinet sustains, a few notes each.
// Each note is played from the nearest recorded pitch, re-pitched with playbackRate.

export type Section = 'vln' | 'vc' | 'hn' | 'cl';

/** Recorded pitches (MIDI note numbers) per section; files are public/audio/orch/<section>_<midi>.m4a. */
const ROOTS: Record<Section, number[]> = {
  vln: [55, 62, 69, 76],
  vc: [36, 43, 50, 57],
  hn: [46, 53, 60],
  cl: [50, 58, 65, 74],
};

/** Raw file bytes are cached per page so replays don't refetch. */
const rawCache = new Map<string, Promise<ArrayBuffer>>();
const fetchRaw = (key: string) => {
  let p = rawCache.get(key);
  if (!p) {
    p = fetch(`audio/orch/${key}.m4a`).then((r) => {
      if (!r.ok) throw new Error(`${key}: ${r.status}`);
      return r.arrayBuffer();
    });
    rawCache.set(key, p);
  }
  return p;
};

export class Orchestra {
  ready = false;
  private buffers = new Map<string, AudioBuffer>();
  constructor(private ctx: AudioContext, private out: AudioNode) {}

  async load() {
    const keys = (Object.keys(ROOTS) as Section[]).flatMap((s) => ROOTS[s].map((m) => `${s}_${m}`));
    await Promise.all(keys.map(async (key) => {
      const raw = await fetchRaw(key);
      this.buffers.set(key, await this.ctx.decodeAudioData(raw.slice(0)));
    }));
    this.ready = true;
  }

  /** Plays one note. `attack`/`release` in seconds; the note holds for `dur`. */
  play(section: Section, midi: number, at: number, dur: number, vel = 0.15, attack = 0.06, release = 0.35) {
    const roots = ROOTS[section];
    const root = roots.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
    const buf = this.buffers.get(`${section}_${root}`);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.pow(2, (midi - root) / 12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vel, at + attack);
    g.gain.setValueAtTime(vel, at + Math.max(attack, dur));
    g.gain.linearRampToValueAtTime(0, at + Math.max(attack, dur) + release);
    src.connect(g).connect(this.out);
    src.start(at);
    src.stop(at + Math.max(attack, dur) + release + 0.05);
  }
}
