import { WALK_SPEED } from '../config';
import type { Pt } from '../world/geometry';
import { findPath } from '../world/pathfind';

// The hall is a fixed shot. Convert its responsive layout to meters once per resize.
const height = 20;
const top = height * .48;
const bottom = height * .97;

export function baggageHall(room: HTMLElement, direction: () => readonly [number, number], reduced: boolean) {
  const hero = room.querySelector<HTMLElement>('.traveler')!;
  const student = room.querySelector<HTMLElement>('.student')!;
  const belts = Array.from(room.querySelectorAll<HTMLButtonElement>('.carousels button'));
  let width = 1;
  let x = .43, y = .86 * height;
  let row = 0, stride = 0;
  let frame = 0, last = 0;
  let path: Pt[] = [];
  let decks: ReturnType<typeof footprint>[] = [];
  let juneX = 0, juneY = 0, juneSize = 0;

  function footprint(button: HTMLButtonElement, floor: DOMRect) {
    const rect = button.getBoundingClientRect();
    const scale = height / floor.height;
    // Only the deck blocks the player's feet. The sign and chute rise above it.
    return {
      button,
      left: (rect.left - floor.left) * scale,
      right: (rect.right - floor.left) * scale,
      top: (rect.top - floor.top + rect.height * .35) * scale,
      bottom: (rect.bottom - floor.top) * scale,
    };
  }

  // Leave space for June and the coffees without blocking the aisle behind her.
  function overlapsJune(px: number, py: number) {
    return Math.abs(px - juneX) < juneSize * .45 && Math.abs(py - juneY) < juneSize * .3;
  }

  function free(px: number, py: number) {
    return px >= width * .04 && px <= width * .96 && py >= top && py <= bottom &&
      !overlapsJune(px, py) &&
      !decks.some(d => px > d.left && px < d.right && py > d.top && py < d.bottom);
  }

  function draw() {
    hero.style.left = x / width * 100 + '%';
    hero.style.top = y / height * 100 + '%';
    const column = reduced ? 0 : Math.floor(stride * 10) % 8;
    hero.style.backgroundPosition = column * 100 / 7 + '% ' + row * 100 / 3 + '%';
    // Sort travelers and decks by their feet on the floor.
    hero.style.zIndex = String(Math.round(y * 100));
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    path = [];
    stride = 0;
    draw();
  }

  function resize() {
    const floor = room.getBoundingClientRect();
    if (!floor.width || !floor.height) return;
    const scale = height / floor.height;
    const nextWidth = floor.width * scale;
    x *= nextWidth / width;
    width = nextWidth;
    const rect = student.getBoundingClientRect();
    juneSize = rect.width * scale;
    juneX = (rect.left + rect.width / 2 - floor.left) * scale;
    juneY = (rect.bottom - floor.top) * scale;
    student.style.zIndex = String(Math.round(juneY * 100));
    if (overlapsJune(x, y)) x = juneX - juneSize * .46;
    decks = belts.map(button => footprint(button, floor));
    for (const deck of decks) {
      deck.button.style.zIndex = String(Math.round(deck.bottom * 100));
      if (x > deck.left && x < deck.right && y > deck.top && y < deck.bottom) y = deck.bottom;
    }
    // A rotation can replace the row of belts with a staggered arrangement.
    path = [];
    draw();
  }

  function step(dt: number) {
    let [dx, dy] = direction();
    const goal = path[0];
    if (goal) {
      dx = goal[0] - x;
      dy = goal[1] - y;
    }
    const distance = Math.hypot(dx, dy);
    if (!distance) {
      if (goal) path.shift();
      return false;
    }
    const travel = WALK_SPEED * dt;
    const factor = (goal ? Math.min(travel, distance) : travel) / distance;
    const px = x + dx * factor, py = y + dy * factor;
    const oldX = x, oldY = y;
    if (goal) {
      // The shared pathfinder routes taps through the aisles around the belts.
      x = px;
      y = py;
      if (distance <= travel) path.shift();
    } else {
      // Slide along the deck when a diagonal keypress meets its edge.
      if (free(px, y)) x = px;
      if (free(x, py)) y = py;
    }
    if (x === oldX && y === oldY) return false;
    row = Math.abs(x - oldX) > Math.abs(y - oldY) ? x < oldX ? 1 : 2 : y < oldY ? 3 : 0;
    return true;
  }

  function tick(now: number) {
    const dt = Math.max(0, Math.min(.05, (now - last) / 1000));
    last = now;
    stride = step(dt) ? stride + dt : 0;
    draw();
    const [dx, dy] = direction();
    frame = dx || dy || path.length || stride ? requestAnimationFrame(tick) : 0;
  }

  function schedule() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function walkTo(fractionX: number, fractionY: number) {
    const end: Pt = [width * Math.max(.04, Math.min(.96, fractionX)),
      Math.max(top, Math.min(bottom, fractionY * height))];
    path = findPath([x, y], end, free, width, height) ?? [];
    schedule();
  }

  function approach(button: HTMLButtonElement, returning = false) {
    const deck = decks.find(d => d.button === button)!;
    let px = (deck.left + deck.right) / 2;
    const py = deck.bottom + .4;
    // In portrait, the middle carousel overlaps the two rear approach points.
    if (!free(px, py)) px += (px < width / 2 ? -1 : 1) * (deck.right - deck.left) * .35;
    if (returning) {
      x = px;
      y = py;
      row = 3;
      draw();
    } else walkTo(px / width, py / height);
  }

  resize();
  return {
    resize, stop, walkTo, approach,
    nearby: () => decks.find(d => x >= d.left && x <= d.right && y >= d.bottom && y - d.bottom < 1.4)?.button,
    steer() {
      path = [];
      // A tap can finish before the next animation frame.
      if (!frame) step(1 / 60);
      schedule();
    },
  };
}
