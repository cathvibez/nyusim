import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { screenshotName } from './qa-image.mjs';

export async function compareScene(page, name) {
  const dir = process.env.QA_SCREENSHOTS ?? 'qa-results/visual';
  mkdirSync(dir, { recursive: true });
  const file = screenshotName(name);
  const baseline = join('scripts/visual-baselines', file);
  const actual = join(dir, file);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter(img => img.currentSrc).map(img => img.decode()));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const capture = await page.screenshot({ path: actual, animations: 'disabled', scale: 'css' });
  assert.ok(existsSync(baseline), `Missing ${baseline}. Review ${actual} before adopting it.`);
  const reference = readFileSync(baseline);
  writeFileSync(join(dir, 'expected-' + file), reference);
  const expected = PNG.sync.read(reference);
  const current = PNG.sync.read(capture);
  const { width, height } = expected;
  assert.deepEqual([current.width, current.height], [width, height], 'Screenshot dimensions changed');
  const diff = new PNG({ width, height });
  const changed = pixelmatch(expected.data, current.data, diff.data, width, height, {
    threshold: 0.15, alpha: 0.3, aaColor: [210, 210, 210],
  });
  const limit = Math.floor(width * height * 0.002);
  if (changed > limit) {
    writeFileSync(join(dir, 'diff-' + file), PNG.sync.write(diff));
    assert.fail(`${changed} pixels changed (${(changed * 100 / width / height).toFixed(3)}%, limit 0.2%). See ${dir}/diff-${file}`);
  }
}
