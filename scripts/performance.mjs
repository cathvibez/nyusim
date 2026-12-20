import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

// These are investigation thresholds for headless Chrome. Only strict runs gate on timing.
export const budgets = {
  loadMs: 5000, minFps: 30, p95Ms: 50, stallMs: 150,
  firstSwitchMs: 3000, firstGapMs: 100, warmSwitchMs: 500, sceneMs: 1000, transitionGapMs: 250, growthMiB: 8,
};

export function findings(result, limits = budgets) {
  const warnings = [];
  function check(label, value, limit, minimum = false) {
    if (minimum ? value < limit : value > limit)
      warnings.push(`${label} ${value.toFixed(1)} ${minimum ? '<' : '>'} ${limit}`);
  }
  check('Classic startup ms', result.loadMs, limits.loadMs);
  for (const [view, frames] of Object.entries(result.frames)) {
    check(view + ' FPS', Number(frames.fps.toFixed(1)), limits.minFps, true);
    check(view + ' p95 ms', frames.p95Ms, limits.p95Ms);
    check(view + ' worst frame ms', frames.maxMs, limits.stallMs);
  }
  check('First 2.5D switch ms', result.switches[0].ms, limits.firstSwitchMs);
  check('Slowest warm switch ms', Math.max(...result.switches.slice(1).map(s => s.ms)), limits.warmSwitchMs);
  for (const s of result.scenes) check(s.view + ' ms', s.ms, limits.sceneMs);
  check('First 2.5D frame gap ms', result.switches[0].gapMs, limits.firstGapMs);
  check('Largest warm switch frame gap ms', Math.max(...result.switches.slice(1).map(s => s.gapMs)), limits.transitionGapMs);
  for (const s of result.scenes) check(s.view + ' frame gap ms', s.gapMs, limits.transitionGapMs);
  check('Retained JS heap MiB', result.growthMiB, limits.growthMiB);
  return warnings;
}

async function sampleFrames(page, view) {
  // Count completed game frames, including only new Three.js draws in 2.5D.
  const gaps = await page.evaluate(view => new Promise((resolve, reject) => {
    const game = window.__game;
    const samples = [];
    let first, previous, frame;
    const timer = setTimeout(() => {
      game.events.off('postrender', tick);
      reject(new Error('No sustained game frames in ' + view));
    }, 15000);
    function tick() {
      if (view === '2.5D') {
        const next = game.scene.keys.world.views.active?.renderer.info.render.frame;
        if (!next || next === frame) return;
        frame = next;
      }
      const now = performance.now();
      first ??= now;
      if (previous !== undefined) samples.push(now - previous);
      previous = now;
      if (now - first >= 3000) {
        game.events.off('postrender', tick);
        clearTimeout(timer);
        resolve(samples);
      }
    }
    game.events.on('postrender', tick);
  }), view);
  const sorted = [...gaps].sort((a, b) => a - b);
  return {
    fps: gaps.length * 1000 / gaps.reduce((sum, gap) => sum + gap, 0),
    p95Ms: sorted[Math.ceil(sorted.length * 0.95) - 1], maxMs: sorted.at(-1),
    over50: gaps.filter(gap => gap > 50).length, gaps,
  };
}

async function transition(page, view, action, event = 'click') {
  await page.evaluate(({ view, event }) => {
    window.qaSwitch = null;
    window.addEventListener(event, () => {
      const game = window.__game;
      const start = performance.now();
      let last = start, gapMs = 0;
      function tick() {
        const now = performance.now();
        gapMs = Math.max(gapMs, now - last);
        last = now;
        const views = game.scene.keys.world.views;
        const drawn = views.active?.renderer.info.render.frame > 0;
        const done = {
          classic: !views.active,
          perspective: drawn,
          station: drawn && !!views.station,
          park: drawn && !views.station && game.scene.isActive('world'),
        };
        if (done[view]) {
          game.events.off('postrender', tick);
          window.qaSwitch = { ms: now - start, gapMs };
        }
      }
      game.events.on('postrender', tick);
    }, { capture: true, once: true });
  }, { view, event });
  await action();
  await page.waitForFunction(() => window.qaSwitch);
  return { view, ...await page.evaluate(() => window.qaSwitch) };
}

export async function measurePark(page, url, ready, enter, profile) {
  const touch = profile === 'touch';
  const cdp = await page.context().newCDPSession(page);
  async function heap() {
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1048576;
  }
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      if (document.querySelector('#loading.ready')) {
        window.qaLoadMs = performance.now();
        observer.disconnect();
      }
    });
    observer.observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  const loadMs = await page.evaluate(() => window.qaLoadMs);
  assert.ok(loadMs > 0, 'Missing startup measurement');
  await enter(page);
  const frames = {}, switches = [], heapMiB = [];
  const select = async view => {
    const button = page.locator(`[data-view=${view}]`);
    switches.push(await transition(page, view, () => touch ? button.tap() : button.click()));
    await ready(page, view);
  };
  async function walk(view) {
    await page.waitForTimeout(500);
    const key = view === 'Classic' ? 'a' : 'd';
    const position = () => page.evaluate(() => window.__game.scene.keys.world.player.x);
    const start = await position();
    await page.keyboard.down(key);
    try { frames[view] = await sampleFrames(page, view); }
    finally { await page.keyboard.up(key); }
    assert.ok(Math.abs(await position() - start) > 0.5, view + ' movement stalled');
  }
  await walk('Classic');
  await select('perspective');
  await walk('2.5D');
  await select('classic');
  // Compare the same view with both renderers cached, outside the timed frame samples.
  const canvases = await page.locator('#game canvas').count();
  for (let round = 0; round <= 4; round++) {
    if (round) {
      await select('perspective');
      await select('classic');
    }
    await page.waitForTimeout(250);
    heapMiB.push(await heap());
    assert.equal(await page.locator('#game canvas').count(), canvases, 'Canvas count changed after round trip');
  }
  await select('perspective');
  await page.keyboard.press('m');
  await page.locator('.wm-pin[aria-label="W 4 St station"]').click();
  await page.getByText('Citi Bike', { exact: true }).click();
  await page.locator('.hud-prompt').filter({ hasText: 'Enter W 4 St' }).waitFor();
  const scenes = [await transition(page, 'station', () => page.keyboard.press('e'), 'keydown')];
  await page.locator('.park-view.station-view').waitFor();
  scenes.push(await transition(page, 'park', () => page.keyboard.press('Escape'), 'keydown'));
  await page.locator('.park-view:not(.station-view)').waitFor();
  const result = {
    profile, viewport: page.viewportSize(), browser: page.context().browser().version(),
    loadMs, frames, switches, scenes, heapMiB, growthMiB: heapMiB.at(-1) - heapMiB[0], budgets,
  };
  result.warnings = findings(result);
  if (process.env.QA_SCREENSHOTS) writeFileSync(join(process.env.QA_SCREENSHOTS,
    `performance-${profile}.json`), JSON.stringify(result, null, 2));
  for (const warning of result.warnings) console.warn(profile, warning);
  if (process.env.QA_STRICT_PERFORMANCE === '1' && result.warnings.length) assert.fail(result.warnings.join('\n'));
}
