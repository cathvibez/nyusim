import type { Course } from '../content/courses';
import type { WorldScene } from '../scenes/WorldScene';
import type { Pt } from '../world/geometry';
import { openClassDash } from '../minigames/dash/classDash';

// The runner owns its own modal. Park interactions never run on the dash clock.
export class RaceController {
  readonly active = false;
  constructor(private scene: WorldScene) {}

  start(course: Course) {
    this.scene.runModal(done => openClassDash((place, result) => {
      if (place) this.scene.arriveAtClass(place);
      done();
      if (result) this.scene.enterClass(course, result.grade, result.onTime);
    }, course));
  }

  spend(_sec: number) {}
  targetPoint(): Pt | null { return null; }
  promptOverride(): string | null { return null; }
  tryInteract(): boolean { return false; }
  update(_dt: number) {}
}
