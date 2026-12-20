import { outfits } from '../content/dorm';
import { save } from '../game/state';

// Keep all 32 walk frames aligned. Only recolor the cloth, preserving the
// highlights, ink, skin and bag on the original sheet.
export function dressed(sheet: HTMLImageElement, style = save.outfit) {
  if (!style) return sheet;
  const canvas = document.createElement('canvas');
  canvas.width = sheet.width;
  canvas.height = sheet.height;
  const g = canvas.getContext('2d')!;
  g.drawImage(sheet, 0, 0);
  const image = g.getImageData(0, 0, canvas.width, canvas.height);
  const pixels = image.data;
  const color = parseInt(outfits[style].top.slice(1), 16);
  for (let i = 0; i < pixels.length; i += 4) {
    const y = Math.floor(i / 4 / canvas.width) % 128;
    if (!pixels[i+3] || y < 39 || y > 110) continue;
    const r = pixels[i], green = pixels[i+1], b = pixels[i+2];
    if (y < 73 && b > green * 1.45 && b > r && r > 46) {
      const stripe = style === 1 && (y === 52 || y === 53 || y === 57 || y === 58);
      const light = Math.min(1.65, b / 124);
      pixels[i] = (stripe ? 255 : color >> 16) * light;
      pixels[i+1] = (stripe ? 245 : color >> 8 & 255) * light;
      pixels[i+2] = (stripe ? 204 : color & 255) * light;
    } else if (style >= 2 && y >= 72 && b > green && r < b + 6 && b > 49 && b < 145) {
      pixels[i] = b * (style === 2 ? .53 : 1.24);
      pixels[i+1] = b * (style === 2 ? .9 : 1.48);
      pixels[i+2] = b * (style === 2 ? 1.25 : 1.86);
    }
  }
  g.putImageData(image, 0, 0);
  return canvas;
}
