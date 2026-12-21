// Flat-topped hexagonal pavers. The last column and row wrap to the
// first so even the small variations in stone colour repeat without a seam.
export function parkPavers() {
  const tile = document.createElement('canvas');
  tile.width = 324;
  tile.height = 336;
  const c = tile.getContext('2d')!;
  let seed = 419;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const tones = ['#e5d6bf', '#e9dac2', '#e8d8bf', '#e4d3ba', '#e5d4be', '#eddec6', '#e2d1bb'];
  c.fillStyle = '#c5b19e';
  c.fillRect(0, 0, c.canvas.width, c.canvas.height);
  const hex = new Path2D('M-9 0 L-4.5 -7 H4.5 L9 0 L4.5 7 H-4.5 Z');
  const bevel = new Path2D('M-8 0 L-4 -6.2 H4');
  for (let i = 0; i < 24; i++) for (let j = 0; j < 24; j++) {
    const x = i * 13.5, y = j * 14 + (i % 2) * 7;
    const tone = tones[Math.floor(rand() * tones.length)];
    for (const dx of i ? [0] : [0, c.canvas.width]) for (const dy of y ? [0] : [0, c.canvas.height]) {
      c.save();
      c.translate(x + dx, y + dy);
      c.fillStyle = tone;
      c.fill(hex);
      c.lineWidth = 0.85;
      c.strokeStyle = '#cdbba7';
      c.stroke(hex);
      c.strokeStyle = '#fff2d989';
      c.stroke(bevel);
      c.restore();
    }
  }
  for (let i = 0; i < 1800; i++) {
    c.fillStyle = i % 3 ? '#966e4a18' : '#fffce65e';
    c.fillRect(Math.floor(rand() * c.canvas.width), Math.floor(rand() * c.canvas.height), 1 + Math.floor(rand() * 3), 1);
  }
  return tile;
}
