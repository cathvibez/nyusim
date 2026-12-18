// Next Class: launches the arcade dash (src/minigames/dash/classDash.ts).
// The old open-world race was replaced by a short lane runner; this keeps the small API
// the world scene and NPC scripts already use. "active" stays false because the dash
// runs in its own modal, so nothing in the world needs race-specific behavior anymore.
import type { WorldScene } from '../scenes/WorldScene';
import { Pt } from '../world/geometry';
import { openClassDash } from '../minigames/dash/classDash';

export class RaceController {
  readonly active = false;

  constructor(private scene: WorldScene) {
    // "Another class" on the results screen re-opens a fresh dash
    window.addEventListener('nyusim:race', () => this.start());
  }

  start() {
    this.scene.runModal((done) => openClassDash((arrivedAt) => {
      // you leave class at its door; the dash already moved the clock to when class ends
      if (arrivedAt) this.scene.arriveAtClass(arrivedAt);
      done();
    }));
  }

  spend(_sec: number) {}
  targetPoint(): Pt | null { return null; }
  promptOverride(): string | null { return null; }
  tryInteract(): boolean { return false; }
  update(_dt: number) {}
}
