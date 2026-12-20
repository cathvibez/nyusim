// Both the Playwright hook and the report use this filename.
export function screenshotName(name) {
  return name.replace(/[^a-z0-9]+/gi, '-').slice(0, 100) + '.png';
}
