/** Reserve a stack of captions in the renderer's own coordinates. Keep the
 * stack close to its speaker, dropping lower-priority captions in a crowd. */
export class CaptionLayout {
  private boxes: { left: number; right: number; top: number; bottom: number }[] = [];

  reset() { this.boxes.length = 0; }

  place(x: number, bottom: number, width: number, height: number, maxLift: number, gap = 4) {
    const left = x - width / 2, right = x + width / 2;
    let y = bottom;
    for (;;) {
      const hit = this.boxes.find(b => left < b.right + gap && right > b.left - gap &&
        y > b.top - gap && y - height < b.bottom + gap);
      if (!hit) break;
      y = hit.top - gap;
      if (bottom - y > maxLift) return null;
    }
    this.boxes.push({ left, right, bottom: y, top: y - height });
    return y;
  }
}
