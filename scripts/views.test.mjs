import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { compareScene } from './visual.mjs';
import { measurePark } from './performance.mjs';
import { screenshotName } from './qa-image.mjs';

// Exercise the production bundle at the GitHub Pages path. Each page uses
// its own browser context so the tests never read or update a player's save.
let server, browser, url;
before(async () => {
  server = await preview({ base: '/nyusim/', build: { outDir: process.env.QA_BUILD_DIR ?? 'dist' }, preview: { host: '127.0.0.1', port: 0, open: false } });
  url = server.resolvedUrls.local[0];
  const channel = existsSync(chromium.executablePath()) ? undefined : 'chrome';
  browser = await chromium.launch({ channel });
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function newPage(t, options = {}, playOpening = false) {
  const page = await browser.newPage(options);
  if (!playOpening) await page.addInitScript(() => {
    localStorage.setItem('nyusim.flightSeen.v1', '1');
    if (!new URLSearchParams(location.search).has('intro')) {
      document.addEventListener('DOMContentLoaded', () => document.getElementById('skip-flight')?.click());
    }
  });
  const errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  t.after(async () => {
    if (process.env.QA_SCREENSHOTS && (!t.passed || errors.length) && !page.isClosed()) {
      const file = screenshotName(t.name);
      const path = join(process.env.QA_SCREENSHOTS, file);
      // Keep the exact frame compared by visual tests.
      if (!existsSync(path)) await page.screenshot({ path, timeout: 3000 })
        .catch(error => t.diagnostic('Screenshot unavailable: ' + error.message));
    }
    await page.close();
    assert.deepEqual(errors, []);
  });
  return page;
}

async function ready(page, view) {
  await page.locator('#loading.ready').waitFor({ state: 'attached' });
  await page.locator(`.view-switch[aria-busy=false] [data-view=${view}][aria-pressed=true]`).waitFor({ state: 'attached' });
  if (view === 'perspective') await page.waitForFunction(() =>
    window.__game.scene.keys.world.views.active.renderer.info.render.frame > 0);
}

async function enter(page, touch = false) {
  const start = page.getByRole('button', { name: /Walk into the park/ });
  if (touch) await start.tap();
  else await start.click();
  await page.locator('.modal-backdrop.intro').waitFor({ state: 'detached' });
}

test('Backpack opens directly from the park and keeps finds across reloads', async t => {
  const page = await newPage(t, { hasTouch: true, viewport: { width: 360, height: 740 } });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  const bag = page.locator('dialog.backpack');
  await page.locator('.backpack-btn').tap();
  await bag.waitFor();
  assert.equal(await bag.locator('.pack-pockets button').count(), 3);
  await bag.getByRole('button', { name: 'Wallet' }).tap();
  assert.match(await bag.innerText(), /\$40\.00/);
  assert.equal(await page.locator('.phone-card, .world-map').count(), 0);
  await bag.getByRole('button', { name: 'Park notebook' }).tap();
  for (let i = 0; i < 3; i++) await bag.getByRole('button', { name: /Next clue/ }).tap();
  assert.match(await bag.innerText(), /Fifth Avenue/);
  await bag.getByRole('button', { name: 'Close backpack' }).tap();
  await bag.waitFor({ state: 'detached' });
  await page.evaluate(() => { window.__game.scene.keys.world.saveData.collectibles = { arch_key: 1 }; });
  await page.reload();
  await ready(page, 'classic');
  await page.keyboard.press('b');
  await bag.waitFor();
  assert.equal(await bag.locator('.pack-pockets button').count(), 4);
  await bag.getByRole('button', { name: 'Arch stairwell key' }).click();
  assert.match(await bag.innerText(), /1917/);
  await page.keyboard.press('Escape');
  await bag.waitFor({ state: 'detached' });
  await page.locator('.phone-btn').tap();
  await page.locator('.phone-card .app').first().waitFor();
  assert.doesNotMatch(await page.locator('.phone-card').innerText(), /Lost & Found|Backpack/);
});

test('Backpack fits a full park collection alongside cards and everyday items', async t => {
  const page = await newPage(t, { hasTouch: true, viewport: { width: 320, height: 568 } });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page, true);
  await page.evaluate(() => {
    const s = window.__game.scene.keys.world.saveData;
    s.flags.nyuId = true;
    s.subway = { card: { from: 'found', balance: 5.8 } };
    s.collectibles = { elm_acorn: 1, garibaldi_button: 1, metrocard: 1, arch_key: 1,
      chess_pawn: 1, bobst_bookmark: 1, judson_rope: 1, potters_bone: 1 };
  });
  await page.locator('.backpack-btn').tap();
  const bag = page.locator('dialog.backpack');
  const tap = name => bag.getByRole('button', { name, exact: true }).tap();
  await tap('NYU ID');
  await tap('Park notebook');
  assert.match(await bag.innerText(), /Park Archivist/);
  await tap('Soggy MetroCard');
  assert.match(await bag.innerText(), /\$5\.80/);
  await tap('Next items');
  await tap("Potter's field bone");
  assert.match(await bag.innerText(), /20,000/);
  await tap('Previous items');
  await tap('Wallet');
  assert.match(await bag.innerText(), /\$40\.00/);
});

test('Ari rewards a return in person, even after a reload or a deferred handoff', async t => {
  const page = await newPage(t, { hasTouch: true, viewport: { width: 360, height: 740 } });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page, true);
  const visit = async () => {
    await page.evaluate(() => {
      const w = window.__game.scene.keys.world;
      w.saveData.settings.textSpeed = 'instant';
      const { x, y } = w.npcs.find(n => n.def.id === 'ari').ch;
      w.teleportPlayer([x, y]);
    });
    await page.locator('.hud-prompt').filter({ hasText: 'Ari' }).tap();
  };
  const stats = () => page.evaluate(() => {
    const { squirrel, friendship, money } = window.__game.scene.keys.world.saveData;
    return [squirrel.carry?.id ?? null, squirrel.heistWins, friendship.ari ?? 0, money];
  });
  for (const [index, name] of ['AirPods', 'camera', 'iced coffee'].entries()) {
    await visit();
    await page.getByText(/I’ll go after it/).tap();
    await page.waitForFunction(() => window.__game.scene.keys.world.heist.active);
    await page.evaluate(() => {
      const w = window.__game.scene.keys.world;
      w.teleportPlayer(w.heist.targetPoint());
    });
    await page.waitForFunction(() => !!window.__game.scene.keys.world.saveData.squirrel.carry);
    assert.equal(await page.getByText(/GET THAT SQUIRREL/).count(), 0);
    if (!index) {
      assert.deepEqual(await stats(), ['airpods', 0, 0, 40]);
      await page.reload();
      await ready(page, 'classic');
      await visit();
      await page.getByText('I’ll be right back.').tap();
      assert.deepEqual(await stats(), ['airpods', 0, 0, 40]);
    }
    await page.locator('.pack-return').waitFor();
    await page.locator('.backpack-btn').tap();
    await page.getByRole('button', { name: 'Ari’s ' + name }).waitFor();
    await page.getByRole('button', { name: 'Close backpack' }).tap();
    await visit();
    await page.getByText('Give Ari the ' + name).tap();
    await page.getByText(/I need to sit down/).tap();
    assert.deepEqual(await stats(), [null, index + 1, index + 1, 48 + index * 4]);
    await page.locator('.pack-return').waitFor({ state: 'hidden' });
  }
});

test('Classic and 2.5D share movement, station trips and the saved view', async t => {
  const page = await newPage(t);
  await page.goto(url + '?free');
  await ready(page, 'classic');
  assert.equal(await page.locator('.park-view').count(), 0);
  await enter(page);
  const position = () => page.evaluate(() => {
    const { player, saveData } = window.__game.scene.keys.world;
    return [player.x, player.y, saveData.money];
  });
  const start = await position();
  await page.locator('[data-view=perspective]').click();
  await ready(page, 'perspective');
  assert.deepEqual(await position(), start);
  await page.keyboard.down('a');
  await page.waitForFunction(x => window.__game.scene.keys.world.player.x < x - 0.5, start[0]);
  await page.locator('[data-view=classic]').click();
  await page.keyboard.up('a');
  await page.reload();
  await ready(page, 'classic');
  await page.locator('[data-view=perspective]').click();
  await ready(page, 'perspective');
  await page.keyboard.press('m');
  await page.locator('.wm-pin[aria-label="W 4 St station"]').click();
  await page.getByText('Citi Bike', { exact: true }).click();
  await page.locator('.hud-prompt').filter({ hasText: 'Enter W 4 St' }).waitFor();
  await page.keyboard.press('e');
  await page.locator('.park-view.station-view').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.park-view:not(.station-view)').waitFor();
  const station = await position();
  await page.reload();
  await ready(page, 'perspective');
  assert.deepEqual(await position(), station);
  assert.equal(await page.locator('#game canvas').count(), 3);
  await page.locator('.park-view canvas').first().evaluate(canvas =>
    canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await ready(page, 'classic');
  assert.equal(await page.locator('.park-view').count(), 0);
});

test('park facades keep separate crops and matching day and night sheets across views', async t => {
  const page = await newPage(t);
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  const { size, crops } = await page.evaluate(() => {
    const w = window.__game.scene.keys.world;
    const sheet = w.textures.get('square-elevations');
    const fronts = w.map.buildingSprites.flatMap(s => s.fronts ?? []).filter(f => f.texture === sheet);
    const frames = [...new Set(fronts.map(f => f.frame))];
    return {
      size: [sheet.source[0].width, sheet.source[0].height],
      crops: frames.map(f => ({ name: f.name, x: f.cutX, y: f.cutY, w: f.cutWidth, h: f.cutHeight })),
    };
  });
  for (const name of ['row', 'silver', 'goddard', 'bobst', 'kimmel', 'judson', 'lipton']) {
    assert.ok(crops.some(c => c.name === name), name + ' missing from Classic');
  }
  for (const a of crops) {
    assert.ok(a.x >= 0 && a.y >= 128 && a.x + a.w <= size[0] && a.y + a.h <= size[1], a.name);
    for (const b of crops) if (a !== b) {
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y,
        a.name + ' overlaps ' + b.name);
    }
  }
  await page.locator('[data-view=perspective]').click();
  await ready(page, 'perspective');
  const sheets = await page.evaluate(() => {
    const materials = new Set();
    window.__game.scene.keys.world.views.active.scene.traverse(({ material }) => {
      if (material?.map && material.emissiveMap) materials.add(material);
    });
    return [...materials].map(m => [m.map, m.emissiveMap].map(t => [t.image.width, t.image.height]));
  });
  assert.ok(sheets.some(pair => pair.every(([w, h]) => w === size[0] && h === size[1])));
});

test('campus views look from the park and release the camera on movement or view change', async t => {
  const page = await newPage(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.goto(url + '?view=2.5d');
  await ready(page, 'perspective');
  await enter(page);
  for (const [id, name, west] of [
    ['goddard', 'Goddard Hall', true], ['silverGuard', 'Silver', true],
    ['bobst', 'Bobst', false], ['kimmel', 'Kimmel', false],
  ]) {
    const start = await page.evaluate(id => {
      const w = window.__game.scene.keys.world;
      const [x, z] = w.anchors()[id];
      w.teleportPlayer([x - 2, z]);
      return [w.player.x, w.player.y];
    }, id);
    await page.getByRole('button', { name: 'View ' + name, exact: true }).tap();
    await page.getByRole('button', { name: 'Back to park', exact: true }).waitFor();
    const [x, z, eyeX, eyeZ] = await page.evaluate(() => {
      const w = window.__game.scene.keys.world;
      const eye = w.views.active.camera.position;
      return [w.player.x, w.player.y, eye.x, eye.z];
    });
    assert.deepEqual([x, z], start);
    assert.ok(west ? eyeX < x - 30 : eyeZ < z - 30);
    if (id === 'goddard') {
      const southFront = await page.evaluate(() => window.__game.scene.keys.world.anchors().idDesk[1]);
      assert.ok(eyeZ < southFront, 'portrait camera stays clear of the opposite block');
    }
    await page.keyboard.down('a');
    await page.waitForFunction(() => window.__game.scene.keys.world.views.active.camera.rotation.y === 0);
    await page.keyboard.up('a');
  }
  await page.getByRole('button', { name: 'View Kimmel' }).tap();
  await page.locator('[data-view=classic]').tap();
  await ready(page, 'classic');
  assert.equal(await page.locator('.campus-view').isVisible(), false);
});

test('W 4 St accepts both ends of the steps on touch and releases the prompt at the curb', async t => {
  const page = await newPage(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  // Exercise both camera modes and the station independently of story unlocks.
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  const approach = (side, depth) => page.evaluate(([side, depth]) => {
    const w = window.__game.scene.keys.world;
    const [x, z] = w.anchors().subway;
    w.teleportPlayer([x + side * 2.8, z + depth]);
  }, [side, depth]);
  const door = page.locator('button.hud-prompt').filter({ hasText: 'Enter W 4 St station' });
  await approach(-1, 3);
  await door.waitFor();
  await approach(-1, 6);
  await door.waitFor({ state: 'hidden' });
  await page.locator('[data-view=perspective]').tap();
  await ready(page, 'perspective');
  await approach(1, 3);
  await door.tap();
  await page.locator('.park-view.station-view').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.park-view:not(.station-view)').waitFor();
  await door.waitFor();
});

test('campus doors cover both sidewalk approaches without reaching across the street', async t => {
  const page = await newPage(t);
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  const prompt = page.locator('.hud-prompt');
  const move = (id, west, offset, depth) => page.evaluate(({ id, west, offset, depth }) => {
    const w = window.__game.scene.keys.world;
    const [x, z] = w.map.buildingSprites.find(s => s.b.id === id).b.door;
    w.teleportPlayer(west ? [x - depth, z + offset] : [x + offset, z - depth]);
  }, { id, west, offset, depth });
  for (const [id, name, west, offset] of [
    ['248166266', 'Goddard Hall', true, 4],
    ['248166211', 'Silver', true, 5],
    ['248166208', 'Bobst', false, 7],
    ['155075464', 'Kimmel', false, 8],
  ]) {
    const door = prompt.filter({ hasText: '[E] Enter ' + name });
    for (const side of [-1, 1]) {
      await move(id, west, side * offset, 3);
      await door.waitFor();
      await move(id, west, side * offset, 10);
      await door.waitFor({ state: 'hidden' });
    }
  }
  await move('155075464', false, 7, 3);
  await prompt.filter({ hasText: 'Enter Kimmel' }).waitFor();
  await page.keyboard.press('e');
  await page.locator('.dlg-name').filter({ hasText: 'NYU ID desk' }).waitFor();
});

test('a save from before the view switch keeps its wallet and other preferences', async t => {
  const page = await newPage(t);
  await page.addInitScript(() => {
    if (!localStorage.getItem('nyusim.save.v1')) localStorage.setItem('nyusim.save.v1', JSON.stringify({
      seenIntro: true, day: 2, mapV: 2, money: 19, settings: { textSpeed: 'instant', hints: false },
    }));
  });
  await page.goto(url);
  await ready(page, 'classic');
  await page.locator('[data-view=perspective]').click();
  await ready(page, 'perspective');
  await page.goto(url);
  await ready(page, 'perspective');
  const save = await page.evaluate(() => JSON.parse(localStorage.getItem('nyusim.save.v1')));
  assert.equal(save.money, 19);
  assert.equal(save.settings.textSpeed, 'instant');
  assert.equal(save.settings.hints, false);
});

test('Pause identifies the loaded build and a newer build reloads the same save', async t => {
  const page = await newPage(t, { viewport: { width: 320, height: 568 }, hasTouch: true });
  const metadata = await (await page.request.get(url + 'version.json')).json();
  assert.match(metadata.commit, /^[a-f0-9]{40}$/);
  assert.equal(metadata.sha, metadata.commit.slice(0, 7));
  assert.equal(new Date(metadata.built).toISOString(), metadata.built);
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page, true);
  await page.keyboard.press('Escape');
  const identity = page.locator('.build-label');
  const utc = metadata.built.slice(0, 19).replace('T', ' ');
  assert.equal(await identity.locator('summary').innerText(), `Build ${metadata.sha} · ${metadata.environment} · ${utc} UTC`);
  await identity.locator('summary').tap();
  assert.equal(await identity.locator('code').innerText(), metadata.commit);
  assert.ok((await identity.innerText()).includes(new URL(url).host));
  assert.ok(await identity.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await page.getByRole('button', { name: /Resume/ }).tap();
  await page.evaluate(() => {
    const s = window.__game.scene.keys.world.saveData;
    s.money = 21.75;
    s.subway = { card: { from: 'machine', balance: 4, unlimitedStartDay: 1, unlimitedEndDay: 7 } };
    s.flags.goddardCheckin = true;
    s.albert.schedule = ['cs101'];
  });
  // A new build of the same commit has a different UTC build time.
  const built = new Date(Date.parse(metadata.built) + 1000).toISOString();
  await page.route('**/version.json', route => route.fulfill({ json: { ...metadata, built } }), { times: 1 });
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await Promise.all([page.waitForEvent('load'), page.locator('.update-chip').tap()]);
  await ready(page, 'classic');
  assert.ok(new URL(page.url()).searchParams.has('free'));
  assert.ok(!new URL(page.url()).searchParams.has('build'));
  const save = await page.evaluate(() => window.__game.scene.keys.world.saveData);
  assert.equal(save.money, 21.75);
  assert.equal(save.flags.goddardCheckin, true);
  assert.equal(save.subway.card.unlimitedEndDay, 7);
  assert.deepEqual(save.albert.schedule, ['cs101']);
});

test('Day 1 stays in Classic with the view switch hidden until the player sleeps', async t => {
  const page = await newPage(t);
  // An older save that picked 2.5D on Day 1, from before the switch was locked.
  await page.addInitScript(() => {
    if (!localStorage.getItem('nyusim.save.v1')) localStorage.setItem('nyusim.save.v1', JSON.stringify({
      seenIntro: true, day: 1, mapV: 2, money: 40, settings: { view: 'perspective' },
    }));
  });
  await page.goto(url);
  await ready(page, 'classic');
  assert.equal(await page.locator('.view-switch').isVisible(), false);
  // Morning of Day 2. Leaving the page saves Day 1 again, so edit the save as the next page starts.
  await page.addInitScript(() => {
    const save = JSON.parse(localStorage.getItem('nyusim.save.v1'));
    localStorage.setItem('nyusim.save.v1', JSON.stringify({ ...save, day: 2 }));
  });
  await page.goto(url);
  await ready(page, 'classic');
  await page.locator('[data-view=perspective]').click();
  await ready(page, 'perspective');
});

test('Classic stays live during 2.5D setup and cancelling releases the unfinished renderer', async t => {
  const page = await newPage(t, { viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  // Observe the real offscreen context without slowing the import or the game loop.
  await page.evaluate(() => {
    const canvas = HTMLCanvasElement.prototype;
    const getContext = canvas.getContext;
    canvas.getContext = function (type, ...args) {
      const context = getContext.call(this, type, ...args);
      if (type === 'webgl2' && context && !this.isConnected) {
        canvas.getContext = getContext;
        window.buildingContext = context;
        window.setupStartX = window.__game.scene.keys.world.player.x;
      }
      return context;
    };
  });
  await page.keyboard.down('a');
  await page.locator('[data-view=perspective]').tap();
  await page.waitForFunction(() => window.buildingContext);
  // Cancel on the same frame we observe movement. A second Playwright tap
  // can arrive after handover, when Classic should retain the finished view.
  await page.waitForFunction(() => {
    if (window.__game.scene.keys.world.player.x >= window.setupStartX - 0.1) return false;
    if (document.querySelector('.park-view') || !document.querySelector('.view-switch[aria-busy=true]')) {
      throw new Error('Classic did not advance during offscreen setup');
    }
    document.querySelector('[data-view=classic]').click();
    return true;
  });
  await page.keyboard.up('a');
  await ready(page, 'classic');
  await page.waitForFunction(() => window.buildingContext.isContextLost());
  assert.equal(await page.locator('#game canvas').count(), 1);
  await page.locator('[data-view=perspective]').tap();
  await ready(page, 'perspective');
  assert.equal(await page.locator('#game canvas').count(), 3);
  const canvas = await page.locator('.park-view canvas').first().elementHandle();
  await page.locator('[data-view=classic]').tap();
  await ready(page, 'classic');
  await page.locator('[data-view=perspective]').tap();
  await ready(page, 'perspective');
  assert.ok(await canvas.evaluate(c => c === document.querySelector('.park-view canvas') && !c.getContext('webgl2').isContextLost()));
});

test('a stalled renderer can be skipped without a late switch or a lost URL flag', async t => {
  const page = await newPage(t);
  let resume;
  const blocked = new Promise(resolve => { resume = resolve; });
  await page.route('**/ThreeWorld-*.js', async route => {
    await blocked;
    await route.continue();
  });
  await page.goto(url + '?view=2.5d&dayretry', { waitUntil: 'domcontentloaded' });
  try {
    await page.getByRole('button', { name: 'Continue in Classic' }).click();
    await ready(page, 'classic');
    assert.equal(new URL(page.url()).searchParams.get('view'), '2d');
    assert.ok(new URL(page.url()).searchParams.has('dayretry'));
  } finally {
    resume();
  }
  await enter(page);
  await ready(page, 'classic');
  // The dayretry preview opens Jess's Welcome Week conversation before the HUD.
  const welcome = page.getByRole('dialog', { name: /Jess/ });
  await welcome.locator('.dlg-next').click();
  await welcome.locator('.dlg-next').click();
  await welcome.waitFor({ state: 'hidden' });
  await page.locator('[data-view=perspective]').click();
  await ready(page, 'perspective');
});

test('Classic repaints its ground after Phaser restores the WebGL context', async t => {
  const page = await newPage(t);
  await page.goto(url);
  await ready(page, 'classic');
  // Wait for the frame-by-frame painting to finish, then check every tile has pixels.
  const sample = () => page.waitForFunction(() => {
    const map = window.__game.scene.keys.world.map;
    if (map.groundTiles.length) return false;
    const images = map.groundImages;
    const painted = images.filter(i => i.texture.key.startsWith('ground-') && i.texture.getSourceImage().getContext('2d').getImageData(12, 12, 1, 1).data[3] > 0);
    return images.length > 0 && painted.length === images.length && [images.length, 255];
  }).then(h => h.jsonValue());
  const before = await sample();
  assert.ok(before[0] > 0 && before[1] > 0);
  await page.evaluate(() => {
    const renderer = window.__game.renderer;
    const ext = renderer.gl.getExtension('WEBGL_lose_context');
    renderer.once('restorewebgl', () => { window.restored = true; });
    renderer.canvas.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 0), { once: true });
    ext.loseContext();
  });
  await page.waitForFunction(() => window.restored);
  assert.deepEqual(await sample(), before);
});

test('the Arch keeps the passage open and fades only behind the masonry', async t => {
  const page = await newPage(t);
  await page.goto(url + '?free&view=2d');
  await ready(page, 'classic');
  await enter(page);
  const position = offset => page.evaluate(dy => {
    const world = window.__game.scene.keys.world;
    const [x, y] = world.anchors().arch;
    world.teleportPlayer([x, y + dy]);
  }, offset);
  await position(0);
  await page.waitForFunction(() => window.__game.scene.keys.world.map.arch.image.alpha > 0.95);
  await position(-9);
  await page.waitForFunction(() => window.__game.scene.keys.world.map.arch.image.alpha < 0.4);
  await position(6);
  await page.waitForFunction(() => window.__game.scene.keys.world.map.arch.image.alpha > 0.95);
  await page.locator('[data-view=perspective]').click();
  await ready(page, 'perspective');
  await page.locator('[data-view=classic]').click();
  await ready(page, 'classic');
  const keys = await page.evaluate(() => window.__game.scene.keys.world.children.list
    .map(child => child.texture?.key).filter(key => ['classic-arch', 'classic-fountain'].includes(key)));
  assert.deepEqual(keys.sort(), ['classic-arch', 'classic-fountain']);
});

test('Classic draws characters at device resolution while keeping CSS tap coordinates', async t => {
  const page = await newPage(t, {
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  });
  await page.goto(url + '?free&view=2d');
  await ready(page, 'classic');
  await enter(page, true);
  for (const [width, height] of [[390, 844], [844, 390], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(([w, h]) => {
      const { canvas, scale, renderer, scene } = window.__game;
      const { gl } = renderer;
      const area = gl.getParameter(gl.VIEWPORT);
      return canvas.clientWidth === w && canvas.clientHeight === h && scale.width === w && scale.height === h
        && canvas.width === 3 * w && canvas.height === 3 * h && area[2] === 3 * w && area[3] === 3 * h
        && scene.keys.world.cameras.main.width === w;
    }, [width, height]);
  }
  await page.locator('[data-view=perspective]').tap();
  await ready(page, 'perspective');
  await page.locator('[data-view=classic]').tap();
  await ready(page, 'classic');
  await page.waitForFunction(() => window.__game.canvas.width === 3 * innerWidth);
});

test('HiDPI touch targets track the character through rotation', async t => {
  const page = await newPage(t, {
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  });
  await page.goto(url + '?view=2.5d');
  await ready(page, 'perspective');
  await enter(page);
  for (const [width, height] of [[390, 844], [844, 390], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(([w, h]) => {
      const canvases = document.querySelectorAll('.park-view canvas');
      return canvases.length === 2 && [...canvases].every(c =>
        c.clientWidth === w && c.clientHeight === h && c.width === 3 * w && c.height === 3 * h);
    }, [width, height]);
  }
  // Project the actual sprite, independently of the overlay's hit boxes.
  const [x, y] = await page.evaluate(() => {
    const world = window.__game.scene.keys.world, view = world.views.active;
    const npc = world.npcs.find(n => n.def.id === 'piano');
    const foot = view.actors.sprites.get(npc.ch.sprite).position.clone().project(view.camera);
    return [(1 + foot.x) * innerWidth / 2, (1 - foot.y) * innerHeight / 2 - 18];
  });
  await page.touchscreen.tap(x, y);
  await page.locator('.hud-prompt').filter({ hasText: 'Talk to Piano Guy' }).waitFor();
  await page.locator('.action-btn').tap();
  await page.locator('.dialogue').waitFor();
});

test('the playground cycles the light and links into the selected view', async t => {
  const page = await newPage(t);
  await page.goto(url + 'compare.html');
  await page.locator('#auto-btn').click();
  await page.waitForFunction(() => Number(document.querySelector('#time-slider').value) > 16.5);
  await page.locator('[data-hour="17.6"]').click();
  assert.match(await page.locator('#auto-btn').innerText(), /Cycle/);
  for (const mode of ['2d', '2.5d']) {
    await page.locator(`[data-mode="${mode}"]`).click();
    assert.equal(await page.locator('.play-link').getAttribute('href'), './?view=' + mode);
  }
  await page.locator('.play-link').click();
  await ready(page, 'perspective');
});

test('bench waiting, dorm sleep and reloading share one day across views', async t => {
  const page = await newPage(t, { viewport: { width: 375, height: 790 }, hasTouch: true });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  const clock = page.locator('.hud-clock');
  assert.match(await clock.innerText(), /Day 1 · 8:0\d AM/);
  await page.evaluate(() => {
    const world = window.__game.scene.keys.world;
    const { x, y } = world.map.benchSpots[1];
    world.teleportPlayer([x, y]);
  });
  await page.locator('.hud-prompt').filter({ hasText: 'Sit on bench' }).waitFor();
  await page.locator('.action-btn').tap();
  await page.locator('.bench-wait').tap();
  await page.getByText(/Sunset · 6:00 PM/).tap();
  await clock.filter({ hasText: /6:0\d PM/ }).waitFor();
  await page.locator('[data-view=perspective]').tap();
  await ready(page, 'perspective');
  await page.locator('.hud-prompt').filter({ hasText: 'Stand up' }).waitFor();
  await page.locator('.action-btn').tap();
  await page.locator('.map-btn').tap();
  const time = () => page.evaluate(() => window.__game.scene.keys.world.saveData.spot.clock);
  const paused = await time();
  await page.waitForTimeout(350);
  assert.equal(await time(), paused);
  await page.locator('.wm-pin[aria-label="Goddard Hall"]').tap();
  await page.getByText('Citi Bike', { exact: true }).tap();
  await page.locator('.hud-prompt').filter({ hasText: 'Enter Goddard Hall' }).waitFor();
  await page.locator('.action-btn').tap();
  const tap = name => page.getByRole('button', {name, exact:true}).tap();
  await tap('Wardrobe');
  await tap('Cherry & denim');
  await tap('Done');
  await tap('Talk to Noor');
  await tap('Can we keep the string lights?');
  await page.getByText('Noor · Friendship +1').waitFor();
  await tap('See you later');
  await tap('My bed');
  await tap('Stay up');
  await tap('My bed');
  await tap('Sleep until morning');
  await page.getByText('Sleep until 8 AM · Day 2').tap();
  await tap('Get up');
  await tap('Calendar');
  await page.getByText('Your schedule is empty').waitFor();
  await tap('Close phone');
  await page.reload();
  await ready(page, 'perspective');
  await tap('Head outside');
  await clock.filter({ hasText: /Day 2 · 8:0\d AM/ }).waitFor();
  assert.match(await clock.innerText(), /Day 2 · 8:0\d AM/);
  assert.equal(await page.evaluate(() => window.__game.scene.keys.world.saveData.dayStart.clock), 480);
  assert.deepEqual(await page.evaluate(() => {
    const world = window.__game.scene.keys.world;
    return [world.player.sprite.texture.key, world.saveData.friendship['class-noor']];
  }), ['player_walk_2', 1]);
});

test('midnight waits for the player and carries a legacy wallet and pass into morning', async t => {
  const page = await newPage(t);
  await page.addInitScript(() => {
    localStorage.setItem('nyusim.save.v1', JSON.stringify({
      seenIntro: true, day: 4, mapV: 2, money: 17.25, spot: { x: 369, y: 147, clock: 1439.9 },
      subway: { card: { from: 'machine', balance: 4, unlimitedStartDay: 1, unlimitedEndDay: 7 } },
      reminders: [{ id: 'test', text: 'Call home', done: false, due: 1450 }],
    }));
  });
  await page.goto(url);
  await ready(page, 'classic');
  await page.getByText('Sleep until 8 AM · Day 5').waitFor();
  assert.equal(await page.locator('.day-end').count(), 1);
  assert.equal(await page.locator('.day-end').getByText('Stay up').count(), 0);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name:'Get up' }).click();
  await page.getByRole('button', { name:'Head outside' }).click();
  await page.locator('.hud-clock').filter({ hasText: /Day 5 · 8:0\d AM/ }).waitFor();
  // The HUD can show the morning clock before the first active world frame checks reminders.
  await page.locator('.toast').filter({ hasText: 'Reminder: Call home' }).waitFor();
  const save = await page.evaluate(() => window.__game.scene.keys.world.saveData);
  assert.equal(save.dayStart.money, 17.25);
  assert.equal(save.dayStart.card.unlimitedEndDay, 7);
  assert.equal(save.reminders[0].pinged, true);
});

test('after a class dash you arrive at that class building, even one just off the map', async t => {
  const page = await newPage(t);
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  const arrive = (place) => page.evaluate(place => {
    const world = window.__game.scene.keys.world;
    world.arriveAtClass(place);
    return [world.player.x, world.player.y];
  }, place);
  const start = await page.evaluate(() => [window.__game.scene.keys.world.player.x, window.__game.scene.keys.world.player.y]);
  await arrive('Silver');
  await page.locator('.hud-prompt').filter({ hasText: /Enter Silver/ }).waitFor();
  // Warren Weaver Hall is east of the map: you come out on W 4 St's sidewalk at the east edge
  const [x, y] = await arrive('WWH');
  assert.ok(x > 540, `expected the east edge, got x=${x}`);
  assert.ok(Math.hypot(x - start[0], y - start[1]) > 100);
});

test('a meal charges once at confirmation and Redo Day restores the morning', async t => {
  const page = await newPage(t);
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  await page.evaluate(() => {
    const world = window.__game.scene.keys.world;
    world.saveData.settings.textSpeed = 'instant';
    const { x, y } = world.npcs.find(n => n.def.id === 'halal').ch;
    world.teleportPlayer([x, y]);
  });
  await page.locator('.hud-prompt').filter({ hasText: 'Sami' }).waitFor();
  await page.keyboard.press('e');
  const walletAndTime = () => page.evaluate(() => {
    const save = window.__game.scene.keys.world.saveData;
    return [save.money, save.spot.clock];
  });
  const before = await walletAndTime();
  const chicken = page.locator('.dlg-choice').filter({ hasText: 'Chicken over rice' });
  assert.equal(await chicken.locator('.dlg-reply > span').textContent(), 'Chicken over rice, please.');
  assert.equal(await chicken.locator('.dlg-detail').textContent(), '$9');
  await chicken.click();
  await page.getByText(/Just white, please/).click();
  await page.getByText(/15 min.*31.00 left/).waitFor();
  assert.equal(await page.locator('.dialogue .dlg-name').textContent(), 'Your order');
  assert.deepEqual(await walletAndTime(), before);
  await page.getByText(/Pay and eat/).click();
  await page.locator('.dlg-next').waitFor();
  assert.deepEqual(await walletAndTime(), [31, before[1] + 15]);
  await page.locator('.dlg-next').click();
  await page.locator('.pause-btn').click();
  await page.getByText(/Start Day 2/).click();
  await page.locator('.day-stat').filter({ hasText: 'Spent' }).getByText('$9.00').waitFor();
  await page.getByText('Stay up').click();
  await page.locator('.pause-btn').click();
  await page.locator('.pause-menu').getByText(/Redo Day 1/).click();
  const decision = page.getByRole('dialog', { name: 'Redo Day 1?' });
  await decision.getByText('Cancel').click();
  await decision.waitFor({ state: 'detached' });
  assert.equal((await walletAndTime())[0], 31);
  await page.locator('.pause-menu').getByText(/Redo Day 1/).click();
  await decision.getByText('Redo day', { exact: true }).click();
  await page.locator('.hud-clock').filter({ hasText: /8:00 AM/ }).waitFor();
  const [wallet, clock] = await walletAndTime();
  assert.equal(wallet, 40);
  assert.ok(clock >= 480 && clock < 481);
});

test('phone, Albert and map controls fit narrow touch screens', async t => {
  const page = await newPage(t, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  // Free roam retains the timed registration rush and the Duo screen.
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  await page.locator('.map-btn').tap();
  for (const [width, height] of [[390, 844], [320, 568], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => {
      const labels = Array.from(document.querySelectorAll('.wm-pin span'));
      return labels.length >= 9 && labels.every(label => {
        const r = label.getBoundingClientRect();
        return r.width && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === label;
      });
    });
  }
  await page.locator('.wm-close').tap();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.phone-btn').tap();
  const close = page.getByRole('button', { name: 'Close phone' });
  await close.waitFor();
  assert.equal(await page.getByText('Put phone away').count(), 0);
  assert.ok(await close.evaluate(b => {
    const r = b.getBoundingClientRect(), frame = b.parentElement.getBoundingClientRect();
    return r.top >= frame.top && r.right <= frame.right && r.height >= 44;
  }));
  await close.tap();
  await page.locator('.phone-btn').tap();
  await page.locator('.app').filter({ hasText: 'Albert' }).tap();
  const fits = () => page.locator('.alb-main').evaluate(e => e.scrollWidth <= e.clientWidth);
  assert.ok(await fits());
  await page.getByText('Add to cart').first().tap();
  await page.locator('.alb-footer .primary').tap();
  await page.locator('.alb-login button').tap();
  await page.locator('.duo-approve').tap();
  await page.locator('.alb-table input').check();
  assert.ok(await fits());
  await page.locator('.alb-countdown').filter({ hasText: 'OPEN' }).waitFor();
  await page.getByText('Enroll', { exact: true }).tap();
  const finish = page.getByText('Finish Enrolling', { exact: true });
  const schedule = page.getByText('See my schedule', { exact: true });
  await finish.tap();
  // The replay can send a single high-traffic response before processing.
  await schedule.or(finish).waitFor();
  if (await finish.isVisible()) await finish.tap();
  await schedule.tap();
  assert.match(await page.locator('.alb-next').innerText(), /Day 1 · Mon · 9:30 AM/);
  assert.match(await page.locator('.alb-schedule').innerText(), /Intro to Computer Science/);
});

test('crowded captions yield to speech in both park views', async t => {
  const page = await newPage(t);
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  await page.evaluate(() => {
    const w = window.__game.scene.keys.world;
    const crowd = w.npcs.filter(n => n.ch.tag && n.def.talk).slice(0, 4);
    for (const n of crowd) {
      n.def.behavior = 'static';
      n.ch.x = w.player.x + 2;
      n.ch.y = w.player.y;
      n.def.barks = ['Hello!'];
      n.barkCd = 0;
    }
  });
  await page.waitForFunction(() => window.__game.scene.keys.world.npcs.some(n => n.ch.bubble));
  for (const view of ['classic', 'perspective']) {
    if (view === 'perspective') {
      await page.locator('[data-view=perspective]').click();
      await ready(page, view);
    }
    const result = await page.evaluate(() => {
      const w = window.__game.scene.keys.world;
      const captions = w.views.active?.overlay.captions ?? w.captions;
      const boxes = captions.boxes;
      return {
        speaking: w.npcs.filter(n => n.ch.bubble).length,
        visible: boxes.length,
        overlap: boxes.some((a, i) => boxes.slice(i + 1).some(b =>
          a.right > b.left && a.left < b.right && a.top < b.bottom && a.bottom > b.top)),
      };
    });
    assert.equal(result.speaking, 1);
    assert.ok(result.visible >= 2);
    assert.equal(result.overlap, false);
  }
});

test('a confirmed judging call survives quitting and reloading without charging a full contest', async t => {
  const page = await newPage(t, { viewport: { width: 375, height: 667 }, hasTouch: true });
  await page.goto(url);
  await ready(page, 'classic');
  await enter(page);
  await page.evaluate(() => window.__game.scene.keys.world.hooks.openLookalike());
  const read = () => page.evaluate(() => {
    const { money, lookalike, spot } = window.__game.scene.keys.world.saveData;
    return { money, ...lookalike, clock: spot.clock };
  });
  await page.getByText(/Take the judge/).click();
  await page.locator('.la-contestant').first().tap();
  const before = await read();
  await page.getByText('Bet $2').tap();
  await page.getByText('Cancel', { exact: true }).tap();
  assert.deepEqual(await read(), before);
  await page.getByText('Bet $2').tap();
  await page.getByText('Confirm $2').tap();
  const after = await read();
  assert.equal(after.runs, 1);
  assert.equal(Math.abs(after.net), 2);
  assert.equal(after.money, before.money + after.net);
  assert.ok(Math.abs(after.clock - before.clock - 4) < 1);
  await page.locator('.quit-btn').tap();
  await page.locator('.quit-btn').tap();
  await page.reload();
  await ready(page, 'classic');
  assert.equal((await read()).net, after.net);
  assert.equal((await read()).money, after.money);
});

test('narrow screens keep Albert actions visible and free chess preserves the wallet', async t => {
  const page = await newPage(t, { viewport: { width: 375, height: 667 }, hasTouch: true });
  await page.goto(url + '?view=2.5d');
  await ready(page, 'perspective');
  await enter(page);
  await page.evaluate(() => window.__game.scene.keys.world.hooks.openAlbert());
  await page.getByText('Add to cart').first().tap();
  assert.ok(await page.locator('.alb-main').evaluate(e => e.scrollWidth <= e.clientWidth));
  await page.locator('.alb-x').tap();
  await page.locator('.albert.modal-backdrop').waitFor({ state: 'detached' });
  await page.evaluate(() => window.__game.scene.keys.world.hooks.openChess('teddy', 'practice'));
  // The first clock tick fills both rows and moves Resign on narrow screens.
  await page.locator('.chess .clock.mine.active').waitFor();
  await page.getByText('Resign', { exact: true }).tap();
  assert.match(await page.locator('.chess-status').innerText(), /resigned/);
  await page.getByText('Leave table').tap();
  await page.locator('.chess.modal-backdrop').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => window.__game.scene.keys.world.saveData.money), 40);
  await page.evaluate(() => window.__game.scene.keys.world.hooks.openSquirrelWhisperer());
  await page.getByText(/Grab the peanuts/).tap();
  await page.locator('.sq-grove').waitFor();
  const trees = await page.locator('.sq-grove').evaluate(e => getComputedStyle(e).backgroundImage);
  assert.ok(trees.includes(new URL('sprites/tree_oak.png', url).href));
  await page.locator('.sq-peanut').tap();
  await page.waitForSelector('.sq-peanut[hidden]', { state: 'attached' });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('.whisper.modal-backdrop').waitFor({ state: 'detached' });
});

test('DUMBO keeps a framed memory across the return journey and reload', async t => {
  const page = await newPage(t, { viewport: { width: 375, height: 667 }, hasTouch: true });
  const media = [];
  page.on('request', r => { if (r.url().includes('/brooklyn/')) media.push(r.url()); });
  await page.goto(url);
  await ready(page, 'classic');
  await enter(page);
  await page.evaluate(() => window.__game.scene.keys.world.hooks.openSubway());
  await page.locator('.sub-hud').waitFor();
  // Enter through the same callback as the completed train ride.
  await page.evaluate(() => {
    const game = window.__game;
    game.scene.sleep('subway');
    game.scene.keys.subway.onCutsceneDone({ ok: true, line: 'F', min: 14, text: 'York St' });
  });
  await page.locator('.river-walk.at-stairs').waitFor();
  await page.getByText('Walk to the river').tap();
  await page.locator('.river-walk.emerge').waitFor();
  await page.getByText('Skip', {exact: true}).tap();
  await page.getByText(/seen this view on postcards/).waitFor();
  await page.getByText('Raise camera').tap();
  assert.equal(await page.locator('.river-walk').count(), 0);
  await page.locator('.bk-camera').waitFor();
  assert.equal(await page.locator('.bk-arrival video').count(), 0);
  assert.match(await page.locator('.bk-camera img').getAttribute('src'), /^data:image\/jpeg;base64,/);
  await page.getByRole('button', { name: 'Zoom in' }).tap();
  await page.waitForFunction(() => document.querySelector('.bk-view img').naturalWidth > 0);
  const left = () => page.locator('.bk-view img').evaluate(img => img.offsetLeft);
  const before = await left();
  const box = await page.locator('.bk-view').boundingBox();
  await page.mouse.move(box.x + 80, box.y + 80);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + 80);
  await page.mouse.up();
  assert.ok(await left() > before);
  await page.getByRole('button', { name: 'Take the photo' }).tap();
  await page.getByText('Retake').tap();
  assert.equal(await page.evaluate(() => window.__game.scene.keys.world.saveData.photos?.dumbo), undefined);
  await page.getByRole('button', { name: 'Take the photo' }).tap();
  const preview = await page.locator('.bk-arrival .pol-pic img').getAttribute('src');
  await page.getByText('Keep photo').tap();
  await page.getByText('Return to W 4 St').tap();
  await page.getByText('Walk free · 50 min').tap();
  await page.waitForFunction(() => window.__game.scene.isActive('world'));
  await page.reload();
  await ready(page, 'classic');
  await page.keyboard.press('p');
  await page.locator('.app').filter({ hasText: 'Polaroids' }).tap();
  await page.getByText(/DUMBO · Day 1/).waitFor();
  await page.waitForFunction(() => document.querySelector('.album .pol-pic img')?.naturalWidth === 500);
  assert.equal(await page.locator('.album .pol-pic img').getAttribute('src'), preview);
  assert.deepEqual(media, []);
  assert.equal(await page.evaluate(() => window.__game.scene.keys.world.saveData.money), 40);
});

test('first registration compares courses, catches conflicts and saves the actual next class once', async t => {
  const page = await newPage(t, { viewport: { width: 320, height: 568 }, hasTouch: true });
  await page.goto(url);
  await ready(page, 'classic');
  await enter(page, true);
  const open = async () => {
    await page.locator('.phone-btn').tap();
    await page.locator('.app-albert').tap();
  };
  const tap = name => page.getByRole('button', { name, exact: true }).tap();
  const course = id => page.locator('.alb-course[data-course="' + id + '"]');
  const review = page.getByRole('button', { name: 'Review classes' });
  const saved = () => page.evaluate(() => {
    const { albert, money, spot } = JSON.parse(localStorage.getItem('nyusim.save.v1'));
    return [albert.schedule, albert.runs, money, spot.clock];
  });
  const names = () => page.locator('.alb-schedule .alb-meeting b').allTextContents();
  const chosen = ['Intro to Computer Science', 'Writing as Exploration'];
  await open();
  assert.ok(await review.isDisabled());
  await course('cs101').tap();
  assert.equal(await course('cs101').getAttribute('aria-pressed'), 'true');
  await course('econ').tap();
  assert.ok(await review.isDisabled());
  assert.match(await page.locator('.alb-load .warn').innerText(), /Computer Science.*Macroeconomics/);
  await course('econ').tap();
  await course('expos').tap();
  assert.match(await page.locator('.alb-load').innerText(), /8 credits · 300 min\/week/);
  assert.ok(await page.locator('.alb-main').evaluate(node => node.scrollWidth <= node.clientWidth));
  await review.tap();
  assert.deepEqual(await names(), chosen);
  await tap('Edit classes');
  assert.equal(await course('expos').getAttribute('aria-pressed'), 'true');
  await review.tap();
  const before = await saved();
  await tap('Finish Enrolling');
  const confirmed = await saved();
  assert.deepEqual(confirmed, [['cs101','expos'], before[1] + 1, before[2] + 4, before[3] + 30]);
  await tap('See my schedule');
  assert.deepEqual(await saved(), confirmed);
  const nextClass = page.locator('.alb-next');
  assert.match(await nextClass.innerText(), /Writing as Exploration/);
  assert.match(await nextClass.innerText(), /Day 2 · Tue · 11:00 AM/);
  await page.reload();
  await ready(page, 'classic');
  await open();
  await tap('My Schedule');
  assert.deepEqual(await names(), chosen);
  assert.match(await nextClass.innerText(), /Writing as Exploration/);
});

test('the planner leads from the ID desk through enrollment and sunrise to the Brooklyn assignment', async t => {
  const page = await newPage(t, { viewport:{width:375,height:740}, hasTouch:true });
  await page.goto(url);
  await ready(page, 'classic');
  await enter(page);
  await page.evaluate(() => { window.__game.scene.keys.world.saveData.settings.textSpeed = 'instant'; });
  assert.ok(await page.locator('.view-switch').isHidden());
  const tap = text => page.getByText(text, {exact:true}).tap();
  const next = () => page.locator('.dlg-next').tap();
  const action = () => page.locator('.action-btn').tap();
  const visit = async (goal, pin) => {
    await page.locator('.story-chip').filter({hasText:goal}).tap();
    await page.locator(`.wm-pin[aria-label="${pin}"]`).tap();
    await tap('Citi Bike');
    await page.locator('.wm-close').waitFor({state:'detached'});
    await action();
  };
  await page.locator('.phone-btn').tap();
  await tap('To-do');
  await page.locator('.story-next').waitFor();
  // Sample painted transitions, including the frames before a locator settles.
  await page.evaluate(() => {
    window.parkFlashes = new Set();
    const check = () => {
      const world = window.__game.scene.keys.world;
      const map = document.querySelector('.world-map.in');
      if (world.overview && (!map || getComputedStyle(map).opacity !== '1')) {
        window.parkFlashes.add(world.traveling ? 'bike departure' : 'phone to map');
      }
      const albert = document.querySelector('.modal-backdrop.albert');
      if (albert && !window.enteredAlbert) {
        window.enteredAlbert = true;
        if (getComputedStyle(albert).opacity !== '1') window.parkFlashes.add('Bobst to Albert');
      }
      const sunrise = document.querySelector('.morning-room');
      if (sunrise) {
        window.sawSunrise = true;
        if (getComputedStyle(sunrise).opacity !== '1') window.parkFlashes.add('sunrise fade');
      } else if (window.sawSunrise) {
        if (!document.querySelector('.study-room[open]')) window.parkFlashes.add('return to Room 4B');
        return;
      }
      requestAnimationFrame(check);
    };
    check();
  });
  await page.getByText('Show on map →').tap();
  await page.locator('.wm-pin[aria-label="NYU ID desk"]').tap();
  await tap('Citi Bike');
  await action();
  await next();
  await next();
  await visit('first lunch', "Sami's cart");
  await page.getByText(/Chicken over rice/).tap();
  await page.getByText(/Just white, please/).tap();
  await page.getByText(/Pay and eat/).tap();
  await next();
  await next();
  await visit('Register', 'Bobst');
  await page.getByText(/Log into Albert/).tap();
  await page.locator('.alb-purpose').filter({ hasText: 'Brooklyn' }).waitFor();
  const cs = page.locator('.alb-course[data-course="cs101"]');
  assert.match(await cs.innerText(), /loop.*student/);
  await cs.tap();
  await tap('Review classes');
  assert.match(await page.locator('.alb-load').innerText(), /30 min to register · No fee/);
  await tap('Finish Enrolling');
  await tap('See my schedule');
  const upcoming = await page.locator('.alb-next').innerText();
  assert.match(upcoming, /Computer Science/);
  assert.match(upcoming, /Day 2 · Tue · 9:30 AM/);
  assert.match(upcoming, /Silver 405/);
  assert.match(await page.locator('.alb-schedule').innerText(), /WWH 102/);
  await tap('Log out of Albert');
  await page.locator('.phone-btn').tap();
  await page.locator('.app-calendar').tap();
  await page.locator('.cal-week button').nth(1).tap();
  const enrolled = await page.evaluate(() => window.__game.scene.keys.world.saveData.albert.schedule);
  assert.deepEqual(enrolled, ['cs101']);
  await page.locator('.cal-event').filter({ hasText: 'Silver' }).tap();
  assert.match(await page.locator('.cal-detail').innerText(), /Intro to Computer Science/);
  assert.equal(await page.locator('.cal-primary').count(), 0);
  await page.locator('.phone-x').tap();
  await visit('Move into', 'Goddard Hall');
  await next();
  await action();
  await page.getByRole('button', { name: 'My bed' }).waitFor();
  assert.equal(await page.locator('.study-spot').count(), 0);
  await page.getByRole('button', { name: 'My bed' }).tap();
  await tap('Sleep until morning');
  await tap('Sleep until 8 AM · Day 2');
  await chooseMemory(page,'Camera','In my wallet');
  await page.waitForFunction(()=>window.__game.scene.keys.world.saveData.birthdayPhoto?.object==='Camera');
  // The dorm looks west across the Square, then hands back the normal north-facing camera.
  await page.waitForFunction(() => {
    const view = window.__game.scene.keys.world.views.active;
    return view?.camera.rotation.y > 1 && view.camera.position.y > 15 && !view.camera.view?.enabled;
  });
  const film = page.locator('.morning-room video');
  const sash = page.locator('.morning-sash');
  const closed = await sash.boundingBox();
  assert.ok(await film.evaluate(v => v.paused && v.currentTime === 0));
  await page.getByRole('button', { name: 'Lift shade' }).tap();
  const look = page.getByRole('button', { name: 'Keep looking' });
  await look.waitFor();
  assert.ok(await film.evaluate(v => v.paused && v.currentTime < 1.55));
  await look.tap();
  await page.waitForFunction(() => document.querySelector('.morning-room video')?.currentTime > 2.6);
  assert.deepEqual(await sash.boundingBox(), closed);
  assert.ok(await page.locator('.morning-shade').evaluate(e => e.getBoundingClientRect().bottom <
    document.querySelector('.morning-sash').getBoundingClientRect().top));
  await page.getByRole('button', { name: 'Get ready' }).waitFor();
  assert.ok(await film.evaluate(v => v.paused && v.currentTime >= 7.75));
  await page.keyboard.press('Enter');
  await page.locator('.morning-room').waitFor({state: 'detached'});
  await page.waitForFunction(() => {
    const view = window.__game.scene.keys.world.views.active;
    return view?.camera.rotation.y === 0 && view.camera.view?.enabled;
  });
  await ready(page, 'perspective');
  await page.locator('.dorm-calendar').waitFor();
  assert.deepEqual(await page.evaluate(() => [...window.parkFlashes]), []);
  assert.equal(await page.locator('.study-room').evaluate(room =>
    getComputedStyle(room, '::backdrop').backgroundColor), 'rgb(31, 23, 57)');
  await page.reload();
  await ready(page, 'perspective');
  assert.equal(await page.locator('.morning-room').count(), 0);
  await page.locator('.dorm-calendar').tap();
  await page.locator('.cal-event').filter({hasText:'Silver'}).first().waitFor();
  await page.locator('.phone-x').tap();
  await tap('Head outside');
  await visit('first class', 'Silver');
  await page.getByText(/Attend first class/).tap();
  await page.locator('.room-seat').first().tap();
  assert.match(await page.locator('.room-heading').innerText(), /Silver 405/);
  await page.locator('.room-action').tap();
  await page.locator('.room-lesson').filter({hasText:'DUMBO'}).waitFor();
  await playLecture(page, false, 'Loop over the list');
  await tap('Head outside');
  await page.locator('.story-chip').filter({hasText:'Ride to Brooklyn'}).waitFor();
  assert.ok(await page.evaluate(() => window.__game.scene.keys.world.saveData.subway.unlocked));
});

test('reduced motion and a missing waterfront renderer still allow the assignment photo', async t => {
  const page = await newPage(t, { reducedMotion:'reduce' });
  await page.goto(url);
  await ready(page, 'classic');
  await enter(page);
  await page.evaluate(() => window.__game.scene.keys.world.hooks.openSubway());
  await page.locator('.sub-hud').waitFor();
  await page.evaluate(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      if (this.classList.contains('river-walk')) return null;
      return original.call(this, type, ...args);
    };
    const game = window.__game;
    game.scene.sleep('subway');
    game.scene.keys.subway.onCutsceneDone({ ok:true, line:'F', min:14, text:'York St' });
  });
  await page.locator('.bk-camera').waitFor();
  assert.equal(await page.locator('.bk-arrival video').count(), 0);
  assert.equal(await page.locator('.bk-camera img').getAttribute('src'), 'brooklyn/overlook.jpg');
  await page.waitForFunction(() => document.querySelector('.bk-view img').naturalWidth === 1600);
  await page.getByRole('button', {name:'Take the photo'}).click();
  await page.getByText('Keep photo').click();
  await page.getByText('Return to W 4 St').click();
  await page.getByText('Walk free · 50 min').click();
  await page.waitForFunction(() => window.__game.scene.isActive('world'));
  assert.equal(await page.locator('.river-walk, .bk-view').count(), 0);
});

test('W 4 St turnstiles, benches and columns are solid, and taps route through an aisle', async t => {
  const page = await newPage(t);
  await page.clock.install();
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  await page.evaluate(() => window.__game.scene.keys.world.hooks.openSubway());
  await page.locator('.sub-hud').waitFor();
  // SubwayScene caps each movement step at 50 ms. Advance every animation
  // frame so a slow renderer gives each key hold the same walking time.
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.evaluate(() => { const s = window.__game.scene.keys.subway; s.unlockTurnstiles('turnstile', 'Paid'); s.walkTarget = null; });
  const walk = async (x, y, key, ms = 1400) => {
    await page.evaluate(([x, y]) => { const p = window.__game.scene.keys.subway.player; p.x = x; p.y = y; }, [x, y]);
    await page.keyboard.down(key);
    await page.clock.runFor(ms);
    await page.keyboard.up(key);
    return page.evaluate(() => { const p = window.__game.scene.keys.subway.player; return { x: p.x, y: p.y }; });
  };
  assert.ok((await walk(12.5, 11.6, 'd')).x < 13.5, 'a turnstile cabinet stops the student');
  assert.ok((await walk(12.5, 12.62, 'd')).x > 16, 'the aisle below it lets them through');
  assert.ok((await walk(25.8, 15.5, 'w')).y > 13.6, 'a platform bench stops them');
  assert.ok((await walk(17, 13.1, 'd')).x < 19.4, 'a column stops them');
  await page.evaluate(() => { const s = window.__game.scene.keys.subway; s.player.x = 17; s.player.y = 11.6; s.walkTarget = { x: 9, y: 11.6 }; });
  await page.clock.runFor(2500);
  assert.ok(await page.evaluate(() => window.__game.scene.keys.subway.player.x < 10), 'the tap routes back through an open aisle');
});

test('the player walks through eight frames per direction and rests on the same row', async t => {
  const page = await newPage(t);
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  const result = await page.evaluate(() => {
    const world = window.__game.scene.keys.world;
    const player = world.player;
    const frames = [], idle = [];
    for (const dir of ['south', 'west', 'east', 'north']) {
      player.dir = dir;
      player.moving = false;
      player.update(0);
      idle.push(Number(player.sprite.frame.name));
      player.moving = true;
      for (let i = 0; i < 8; i++) {
        player.update(i === 0 ? 0.04 : 0.08);
        frames.push(Number(player.sprite.frame.name));
      }
    }
    return {
      frames, idle,
      playerWidth: player.sprite.frame.width,
      touristWidth: world.textures.get('npc_tourist_dad_walk').get(0).width,
      copies: world.npcs.filter(n => /^(student|player_walk)/.test(n.ch.sprite.texture.key)).length,
      recolors: world.textures.getTextureKeys().filter(key => key.startsWith('student_v')),
    };
  });
  assert.deepEqual(result.frames, Array.from({ length: 32 }, (_, i) => i));
  assert.deepEqual(result.idle, [0, 8, 16, 24]);
  assert.equal(result.playerWidth, 128);
  assert.equal(result.touristWidth, 128);
  assert.equal(result.copies, 0);
  assert.deepEqual(result.recolors, []);
});

test('speaker cards stay consistent across conversations and mini-games on touch', async t => {
  const page = await newPage(t, { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  await page.evaluate(() => {
    const w = window.__game.scene.keys.world;
    w.saveData.settings.textSpeed = 'instant';
    const { x, y } = w.npcs.find(n => n.def.id === 'halal').ch;
    w.teleportPlayer([x, y]);
  });
  await page.locator('button.hud-prompt').filter({ hasText: 'Sami' }).tap();
  const portrait = page.locator('.dlg-stage img');
  await portrait.waitFor();
  // The stage reserves space before the PNG loads, so visibility alone can race the image request.
  const { width, height, viewport } = await portrait.evaluate(async img => {
    await img.decode();
    return { width: img.naturalWidth, height: img.height, viewport: innerHeight };
  });
  assert.ok(width > 0, 'Sami’s portrait must have a nonzero natural width');
  assert.ok(height >= viewport * .29, `Portrait height ${height}px is below 29% of ${viewport}px`);
  const speaker = page.locator('.speech-card:visible');
  const check = async name => {
    await speaker.locator('.dlg-name').filter({ hasText: name }).waitFor();
    assert.ok(await speaker.evaluate(e => e.scrollWidth <= e.clientWidth && !!(e.closest('.dialogue') || e).querySelector('.portrait') &&
      !!e.querySelector('.dlg-text')?.textContent));
    return speaker.locator('.dlg-name').evaluate(e => getComputedStyle(e).backgroundColor);
  };
  const badge = await check('Sami');
  await page.setViewportSize({ width: 568, height: 320 });
  await page.getByText('I’m still deciding, thanks.').tap();
  await page.locator('.dialogue').waitFor({ state: 'hidden' });
  await page.setViewportSize({ width: 360, height: 640 });
  for (const [hook, name] of [['openPianoClass', 'Prof. Ivory'], ['openLookalike', 'Contest Host'],
    ['openJazzHands', 'The Piano Guy'], ['openLunchRush', 'Sami']]) {
    await page.evaluate(key => window.__game.scene.keys.world.hooks[key](), hook);
    assert.equal(await check(name), badge);
    await page.locator('.quit-btn').tap();
    await page.locator('.modal-backdrop').waitFor({ state: 'detached' });
  }
});

test('opening flight plays independently in portrait and landscape without changing progress', async t => {
  const page = await newPage(t, { viewport: {width: 390, height: 844}, hasTouch: true });
  await page.clock.install();
  // Freeze before navigation so loading, tapping and resizing cannot advance
  // the film between the explicit frame and caption checks below.
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const suiteRequests = [];
  page.on('request', request => {
    if (request.url().includes('flight-suite.png')) suiteRequests.push(request.url());
  });
  await page.goto(url + 'flight.html');
  const movie = page.locator('canvas');
  await page.getByRole('button', { name: 'Flight sound' }).tap();
  await page.locator('button[aria-pressed=true]').waitFor();
  await page.clock.runFor(4100);
  assert.equal(await movie.evaluate(c => c.width),720);
  await page.setViewportSize({width: 1280, height: 720});
  await page.clock.runFor(3300);
  assert.equal(await movie.evaluate(c => c.width),1280);
  assert.equal(await movie.getAttribute('aria-label'), 'Above the clouds');
  assert.match(await page.locator('figcaption').innerText(), /Good morning/);
  await page.clock.runFor(2800);
  assert.match(await page.locator('figcaption').innerText(), /descent/);
  await page.clock.runFor(2400);
  assert.equal(await movie.getAttribute('aria-label'), 'Looking out the window');
  assert.match(await page.locator('figcaption').innerText(), /Kennedy/);
  await page.clock.fastForward(14400);
  assert.match(await movie.getAttribute('aria-label'), /New York/);
  await page.clock.fastForward(1200);
  assert.deepEqual(suiteRequests, []);
  await page.locator('canvas[aria-label="Replay flight"]').waitFor();
  assert.equal(await movie.evaluate(c => c.width),1280);
  await movie.tap();
  await page.getByRole('button', { name: 'Flight sound' }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('nyusim.save.v1')), null);
});

test('park soundtrack rotates, responds to phone credits and remembers mute', async t => {
  const page = await newPage(t, { viewport: { width: 375, height: 740 }, isMobile: true, hasTouch: true });
  await page.goto(url);
  await ready(page, 'classic');
  await enter(page);
  const playing = file => page.waitForFunction(name => {
    const audio = window.__game.scene.keys.world.music.audio;
    return audio.currentSrc.endsWith(name + '.mp3') && !audio.paused && audio.currentTime > 0;
  }, file);
  await playing('george-street-shuffle');
  await page.evaluate(() => {
    const audio = window.__game.scene.keys.world.music.audio;
    audio.currentTime = audio.duration - 0.2;
  });
  await playing('bossa-antigua');
  await page.locator('.phone-btn').tap();
  await page.getByText('Credits', { exact: true }).tap();
  await page.getByText('Sideways Samba', { exact: true }).tap();
  await playing('sideways-samba');
  await page.getByText('Standard Jazz Bars', { exact: true }).tap();
  await playing('standard-jazz-bars');
  await page.getByRole('switch', { name: 'Park music' }).tap();
  const paused = () => page.evaluate(() => window.__game.scene.keys.world.music.audio.paused);
  assert.equal(await paused(), true);
  await page.reload();
  await ready(page, 'classic');
  await page.keyboard.press('p');
  await page.getByText('Settings', { exact: true }).tap();
  assert.equal(await paused(), true);
  await page.getByRole('switch', { name: 'Park music' }).tap();
  await playing('george-street-shuffle');
});

async function readBoardingPass(page) {
  const pass=page.locator('.flight-pass');
  await pass.waitFor();
  const flight=await pass.locator('.pass-info strong').innerText();
  assert.match(flight,/^[A-Z]{2} \d{3}$/);
  assert.doesNotMatch(await pass.innerText(),/carousel/i);
  await page.getByRole('button',{name:/Find my flight/}).click();
  const rows=page.locator('.flight-board tbody tr');
  assert.equal(await rows.count(),3);
  const row=rows.filter({hasText:flight});
  assert.equal(await row.count(),1);
  const number=await row.locator('td').last().innerText();
  assert.match(number,/^0[345]$/);
  return number;
}

async function findCase(page,name) {
  const bag=page.locator('.pickup').getByRole('button',{name});
  for(let lap=0;lap<12;lap++){
    // Cases move continuously. Aim at the visible handle without waiting
    // for a stationary DOM element, then wait for the next bag to arrive.
    if(await bag.count()){
      const box=await bag.boundingBox();
      if(box){await page.mouse.click(box.x+box.width/2,box.y+box.height/2);return;}
    }
    await page.getByRole('button',{name:/Next bags/}).click();
    if(!await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches))
      await page.waitForTimeout(420);
  }
  assert.fail('Missing bag on belt: '+name);
}

async function collectCase(page,name,code) {
  await findCase(page,name);
  await page.locator('.claim-tickets button').filter({hasText:code}).click();
  // The example and reduced-motion lifts wait at the center.
  await page.waitForFunction(()=>{
    const grip=document.querySelector('.claim-lift .ready i');
    return grip && Math.abs(parseFloat(grip.style.left)-50)<7;
  });
  await page.getByRole('button',{name:'Lift bag'}).click();
  await page.locator('.claim-check').waitFor({state:'detached'});
}

async function steerTrolley(page) {
  const floor=page.locator('.push-floor');
  for(const [leg,x] of [32,68,36,50].entries()){
    await page.locator('.passage[data-leg="'+leg+'"]').waitFor();
    const box=await floor.boundingBox();
    await floor.click({position:{x:box.width*x/100,y:box.height*.4}});
    if(leg===2)await page.getByRole('button',{name:'Brake'}).click();
    if(leg===3)await page.getByRole('button',{name:'Brake'}).click();
    await page.clock.runFor(leg===2?7600:3700);
  }
}

async function rideToPark(page) {
  const press=name=>page.getByRole('button',{name}).click();
  await page.getByRole('button',{name:/Push trolley through/}).waitFor();
  if(await page.locator('.push-floor').count())await steerTrolley(page);
  else await press(/Push trolley through/);
  await press('Driver for LIN');
  await press(/Can we stop for coffee/);
  await press(/Get in the rear/);
  await press('Yes, please.');
  if (!await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)) await press('Skip drive');
  await press(/I transferred your living expenses/);
  await press(/Thank you, Dad/);
  await press('Back to the window');
  if (!await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)) await press('Skip drive');
  await press(/Find the ID desk/);
}

async function chooseMemory(page,object,place) {
  const press=name=>page.getByRole('button',{name,exact:true}).click();
  for(const label of ['Untie the red ribbon','Turn off the lamp','Pick up the photograph','Turn it over','Look around','Book',object,'Reach for it','Wake up',place]) {
    await press(label);
    if (label === 'Turn off the lamp' || label === 'Wake up') {
      const opacity = await page.locator('.first-night').evaluate(room => getComputedStyle(room).opacity);
      assert.equal(opacity, '1', label + ' must keep the park covered');
    }
  }
}

test('homepage plays the flight on each visit and resumes the airport checkpoint', async t => {
  const page = await newPage(t, {}, true);
  await page.clock.install();
  await page.goto(url);
  const flight = page.frameLocator('#opening iframe');
  await flight.getByRole('button', { name: 'Flight sound' }).waitFor();
  assert.equal(await page.locator('#game canvas').count(), 0);
  assert.equal(await page.locator('#loading').isVisible(), false);
  await page.clock.runFor(100);
  await page.clock.fastForward(14500);
  assert.equal(await flight.locator('canvas').getAttribute('aria-label'), 'Looking out the window');
  assert.equal(await page.evaluate(() => localStorage.getItem('nyusim.flightSeen.v1')), null);
  await page.reload();
  await flight.locator('canvas[aria-label="Above the clouds"]').waitFor();
  await page.clock.runFor(100);
  await page.clock.fastForward(30000);
  const tap = name => page.getByRole('button', { name }).click();
  const terminal = page.locator('canvas.terminal');
  await page.locator('canvas[aria-label="Landing at JFK"]').waitFor();
  const rendering = () => terminal.evaluate(c => [c.height, c.getContext('2d').imageSmoothingEnabled]);
  assert.deepEqual(await rendering(), [720, true]);
  await page.clock.runFor(11300);
  assert.deepEqual(await rendering(), [360, false]);
  await tap(/Have you landed/);
  await tap(/Just landed/);
  await page.getByText(/finally go to sleep/).waitFor();
  await tap(/Collect my luggage/);
  await page.keyboard.down('ArrowRight');
  await page.clock.runFor(6600);
  await page.keyboard.up('ArrowRight');
  const number=await readBoardingPass(page);
  await tap('Carousel '+(number==='03'?'05':'03'));
  await page.getByText(/different flight/).waitFor();
  await tap('Carousel '+number);
  await collectCase(page,/Silver suitcase/,'481');
  await findCase(page,'Green suitcase');
  await page.getByText(/Definitely not mine/).waitFor();
  assert.equal(await page.locator('#game canvas').count(), 0);
  await page.reload();
  await page.locator('.trolley canvas').waitFor();
  assert.ok((await page.locator('.airport-sign').innerText()).endsWith(number));
  await collectCase(page,/Cream trunk/,'726');
  await collectCase(page,/Pink suitcase/,'835');
  assert.equal(await page.locator('.trolley canvas').count(), 3);
  await tap(/Pack trolley/);
  for(const col of [5,1,1,3]) await page.getByRole('button',{name:'Column '+col}).press('Enter');
  await tap('Hang handbag');
  for(const col of [5,1]) await page.getByRole('button',{name:'Column '+col}).press('Enter');
  await tap(/Push trolley/);
  await page.clock.fastForward(1900);
  await rideToPark(page);
  await page.clock.fastForward(800);
  await page.locator('#opening').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => localStorage.getItem('nyusim.flightSeen.v1')), '1');
  await ready(page, 'classic');
  await enter(page);
  await page.reload();
  await page.locator('#skip-flight').click();
  assert.equal(await page.locator('#opening').count(), 0);
  await ready(page, 'classic');
  assert.equal(await page.locator('#game canvas').count(), 1);
});

test('touch and Escape skip only the flight and preserve an existing save', async t => {
  const page = await newPage(t, { viewport: { width: 390, height: 844 }, hasTouch: true }, true);
  await page.clock.install();
  await page.addInitScript(() => {
    if (!localStorage.getItem('nyusim.save.v1')) localStorage.setItem('nyusim.save.v1',
      JSON.stringify({ seenIntro: true, day: 3, mapV: 2, money: 23 }));
  });
  await page.goto(url);
  const flight = page.frameLocator('#opening iframe');
  await flight.getByRole('button', { name: 'Flight sound' }).tap();
  await page.locator('#skip-flight').tap();
  await page.locator('#opening').waitFor({ state: 'detached' });
  await ready(page, 'classic');
  const progress = () => page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('nyusim.save.v1'));
    return [save.day, save.money];
  });
  assert.deepEqual(await progress(), [3, 23]);
  await page.reload();
  await flight.getByRole('button', { name: 'Flight sound' }).tap();
  await page.keyboard.press('Escape');
  await ready(page, 'classic');
  assert.deepEqual(await progress(), [3, 23]);
  await page.goto(url + '?intro');
  await flight.getByRole('button', { name: 'Flight sound' }).tap();
  await page.clock.runFor(100);
  await page.clock.fastForward(30000);
  await page.locator('#opening').waitFor({ state: 'detached' });
  await ready(page, 'classic');
  assert.equal(page.url(), url);
  assert.deepEqual(await progress(), [3, 23]);
});

test('JFK keeps the language switch and arrival button separate in both languages', async t => {
  const page = await newPage(t, { hasTouch: true });
  await page.goto(url + '?jfk');
  const language = page.locator('.jfk > .language-toggle');
  const advance = page.locator('.jfk .advance');
  await advance.waitFor();
  for (const [width, height] of [[1280, 720], [390, 844], [844, 390], [568, 320]]) {
    await page.setViewportSize({ width, height });
    for (const label of ['Continue to arrivals', '前往到达大厅']) {
      assert.equal(await advance.innerText(), label);
      const toggle = await language.boundingBox();
      const button = await advance.boundingBox();
      assert.ok(toggle.y + toggle.height <= button.y, `${width}×${height} · ${label}`);
      await language.tap();
    }
  }
  await advance.tap();
  await page.getByRole('button', { name: /Have you landed/ }).waitFor();
});

test('JFK preview supports touch and preserves an existing day', async t => {
  const page = await newPage(t, { viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('nyusim.save.v1',
    JSON.stringify({ seenIntro: true, day: 4, mapV: 2, money: 29 })));
  await page.goto(url + '?jfk');
  const tap = name => page.getByRole('button', { name }).tap();
  await tap(/Have you landed/);
  await tap(/so tired/);
  await page.getByText(/Sleep in the car/).waitFor();
  await tap(/Collect my luggage/);
  await tap(/Baggage claim/);
  const number=await readBoardingPass(page);
  await tap('Carousel '+number);
  await collectCase(page,/Silver suitcase/,'481');
  await collectCase(page,/Cream trunk/,'726');
  await findCase(page,'Blue suitcase');
  await page.getByText(/Definitely not mine/).waitFor();
  await collectCase(page,/Pink suitcase/,'835');
  await tap(/Pack trolley/);
  await tap('Hire a porter');
  await tap(/Pay \$10/);
  await rideToPark(page);
  await ready(page, 'classic');
  assert.equal(page.url(), url);
  assert.deepEqual(await page.evaluate(() => {
    const { day, money } = JSON.parse(localStorage.getItem('nyusim.save.v1'));
    return [day, money];
  }), [4, 29]);
});

test('phone combines To-do and reminders and keeps Albert inside the handset', async t => {
  const page = await newPage(t, { viewport: { width: 320, height: 568 }, hasTouch: true });
  await page.goto(url + 'phone.html?screen=home');
  const tap = text => page.getByText(text, { exact: true }).tap();
  await tap('To-do');
  await page.locator('.story-next').first().waitFor();
  assert.equal(await page.locator('.todo-editor, .todo details[open]').count(), 0);
  await tap('New reminder');
  await page.getByLabel('New reminder').fill('Return library book');
  await page.getByLabel('Reminder time').selectOption({ label: '+15m' });
  await tap('Add');
  await tap('‹ Back');
  assert.equal(await page.locator('.app-label').filter({ hasText: /^(Map & Bike|Reminders|Stats|How to play)$/ }).count(), 0);
  await page.locator('.rem-widget').tap();
  await page.getByLabel('Mark done', { exact: true }).tap();
  await page.locator('.todo summary').filter({ hasText: 'Completed' }).tap();
  await tap('Clear completed');
  await tap('‹ Back');
  assert.equal(await page.locator('.rem-widget').count(), 0);
  await tap('Albert');
  await page.locator('.phone-card .alb-filter').fill('Chen');
  await page.getByText('Add to cart').first().tap();
  await tap('My Schedule');
  await page.getByText('Register in Albert for a weekly schedule.').waitFor();
  await tap('Class Search');
  await tap('Remove');
  await page.getByLabel('Close Albert').tap();
  await page.locator('.app-grid').waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('nyusim.save.v1')), null);
});

test('a new park text slides in at the top and opens the sender’s conversation directly', async t => {
  const page = await newPage(t, { viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    if (!localStorage.getItem('nyusim.save.v1')) localStorage.setItem('nyusim.save.v1', JSON.stringify({
      seenIntro: true, mapV: 2, day: 2, calendarTimes: true,
      contacts: { saved: { june: 470 }, texts: [], offered: {}, hinted: {} },
    }));
  });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  const banner = page.locator('.text-banner').filter({ hasText: 'June' });
  await banner.waitFor();
  assert.equal(await banner.evaluate(b => getComputedStyle(b).animationName), 'text-arrive');
  await banner.tap();
  await page.locator('.phone-page-head').getByText(/June/).waitFor();
  assert.equal(await page.locator('.text-banner').count(), 0);
  assert.equal(await page.locator('.messages-app').count(), 0);
  await page.getByText(/Open rehearsal today/).waitFor();
  await page.getByRole('button', { name: 'Close phone' }).tap();
  await page.reload();
  await ready(page, 'classic');
  assert.equal(await page.locator('.phone-btn.has-unread, .text-banner').count(), 0);
});

test('Messages keeps unseen texts unread when the phone closes mid-conversation', async t => {
  const page = await newPage(t, { viewport: { width: 320, height: 568 }, hasTouch: true });
  await page.clock.install();
  await page.goto(url + 'phone.html?screen=notification');
  const unread = page.locator('.messages-icon.has-unread');
  const banner = page.locator('.text-banner');
  await banner.waitFor();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await banner.tap();
  assert.equal(await page.locator('.incoming').count(), 1);
  assert.equal(await page.getByText(/two coffees/).count(), 0);
  await page.getByRole('button', { name: 'Close phone' }).tap();
  await page.clock.runFor(1200);
  await page.getByText('Reopen phone').tap();
  await unread.tap();
  await page.getByText(/two coffees/).waitFor();
  assert.equal(await page.locator('.incoming').count(), 1);
  await page.getByText('‹ Messages').tap();
  await page.getByText('‹ Back').tap();
  assert.equal(await unread.count(), 0);
});

test('phone workshop shares one shell across home, contacts and JFK without touching saves', async t => {
  const page = await newPage(t, {viewport:{width:1320,height:900}});
  await page.goto(url + 'phone.html');
  const panels = ['Park · Home', 'Park · Maya', 'JFK · Family'].map(title => page.frameLocator('iframe[title="'+title+'"]'));
  const family = panels[2];
  await panels[1].getByText(/two coffees/).waitFor();
  for (const size of ['390,680','320,568','390,844','844,390']) {
    await page.locator('select').selectOption(size);
    const [width,height] = size.split(',').map(Number);
    for (const panel of panels) {
      await panel.locator('.phone-card').waitFor();
      const metrics = await panel.locator('.phone-card').evaluate(card => {
        const screen=card.querySelector('.phone-screen'), close=card.querySelector('.phone-x');
        return [card.offsetWidth,card.offsetHeight,close.offsetWidth,close.offsetHeight,screen.scrollWidth-screen.clientWidth];
      });
      assert.deepEqual(metrics, [Math.min(width-20,340),Math.min(height-20,640),44,44,0]);
    }
  }
  await page.locator('iframe').last().scrollIntoViewIfNeeded();
  await family.getByText(/Honey, have you landed/).waitFor();
  await family.locator('.phone-replies button').last().scrollIntoViewIfNeeded();
  await family.getByRole('button',{name:/so pretty/}).click();
  await family.getByText(/through your eyes/).waitFor();
  await family.getByRole('button',{name:'Close phone'}).click();
  await family.locator('.phone-card').waitFor({state:'detached'});
  await family.getByText('Reopen phone').click();
  await family.getByText(/Honey, have you landed/).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('nyusim.save.v1')),null);
});

test('JFK board keeps its assignment when checking the phone again and reloading the hall',async t=>{
  const page=await newPage(t,{viewport:{width:568,height:320},hasTouch:true},true);
  await page.addInitScript(()=>{
    localStorage.setItem('nyusim.flightSeen.v1','landed');
    if(!sessionStorage.getItem('nyusim.jfk.v1'))
      sessionStorage.setItem('nyusim.jfk.v1',JSON.stringify({phase:'belts',replied:true}));
  });
  await page.goto(url);
  const next=page.locator('.pass-wallet button');
  await next.waitFor();
  assert.ok(await next.evaluate(button=>button.parentElement.scrollHeight<=button.parentElement.clientHeight+1));
  const number=await readBoardingPass(page);
  const table=page.locator('.flight-board tbody');
  const board=await table.innerText();
  await page.getByRole('button',{name:'Boarding pass'}).tap();
  assert.equal(await readBoardingPass(page),number);
  await page.reload();
  assert.equal(await table.innerText(),board);
  await page.keyboard.press('p');
  assert.equal(await readBoardingPass(page),number);
  await page.getByRole('button',{name:'Carousel '+number}).tap();
  await page.locator('.belt').waitFor();
});

test('JFK hall supports held keys, stops at the belt and releases input on the phone and claim screen', async t => {
  const page = await newPage(t, { viewport: { width: 1280, height: 720 } });
  await page.clock.install();
  await page.goto(url + '?jfk=claim');
  const number = await readBoardingPass(page);
  const player = page.locator('.traveler');
  const position = () => player.evaluate(hero => {
    const rect = hero.getBoundingClientRect();
    return [rect.x + rect.width / 2, rect.bottom];
  });
  const [start] = await position();
  await page.keyboard.down('ArrowRight');
  await page.clock.runFor(350);
  const [x] = await position();
  assert.ok(x > start + 70, 'one keydown keeps moving without OS key repeat');
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('w');
  await page.clock.runFor(800);
  const belt = await page.locator('.carousels button').nth(1).boundingBox();
  const [, y] = await position();
  assert.ok(y >= belt.y + belt.height && y < belt.y + belt.height + 15);
  await page.keyboard.up('w');
  await page.keyboard.down('a');
  await page.clock.runFor(260);
  assert.ok((await position())[0] < x - 45);
  await page.keyboard.press('p');
  const paused = await position();
  assert.equal(await readBoardingPass(page), number);
  await page.clock.runFor(350);
  assert.deepEqual(await position(), paused);
  await page.keyboard.up('a');
  await page.keyboard.down('s');
  await page.getByRole('button', { name: 'Carousel ' + number }).click();
  await page.getByRole('button', { name: '‹ Hall' }).click();
  const returned = await position();
  await page.clock.runFor(350);
  assert.deepEqual(await position(), returned);
  assert.equal(await page.evaluate(() => document.activeElement.ariaLabel), 'Carousel ' + number);
  await page.keyboard.up('s');
  await page.keyboard.down('ArrowDown');
  await page.clock.runFor(300);
  await page.keyboard.up('ArrowDown');
  assert.ok((await position())[1] > returned[1] + 50);
});

test('JFK keeps the traveler visible next to June in portrait', async t => {
  const page = await newPage(t, { viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.clock.install();
  await page.goto(url + '?jfk=claim');
  await readBoardingPass(page);
  await page.keyboard.down('ArrowRight');
  await page.clock.runFor(550);
  await page.keyboard.up('ArrowRight');
  const traveler = await page.locator('.traveler').boundingBox();
  const june = await page.locator('.student').boundingBox();
  const gap = june.x + june.width / 2 - (traveler.x + traveler.width / 2);
  assert.ok(gap > 50 && gap < 70, 'stop beside the coffees');
  await page.locator('.student').tap();
  await page.getByRole('button', { name: 'Keep walking' }).tap();
  await page.clock.runFor(800);
  assert.ok((await page.locator('.traveler').boundingBox()).x < traveler.x - 60);
});

test('JFK touch walks around the carousel decks and can return to claim', async t => {
  const page = await newPage(t, { viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.goto(url + '?jfk=claim');
  const number = await readBoardingPass(page);
  await page.evaluate(() => {
    const hero = document.querySelector('.traveler');
    window.usedSideAisle = false;
    function observe() {
      const x = parseFloat(hero.style.left);
      const y = parseFloat(hero.style.top);
      if (y < 51) return;
      if (y < 60 && (x < 10 || x > 90)) window.usedSideAisle = true;
      requestAnimationFrame(observe);
    }
    observe();
  });
  await page.locator('.shop').tap();
  await page.waitForFunction(() => parseFloat(document.querySelector('.traveler').style.top) < 51);
  assert.ok(await page.evaluate(() => window.usedSideAisle));
  await page.touchscreen.tap(164, 750);
  await page.waitForFunction(() => {
    const hero = document.querySelector('.traveler').getBoundingClientRect();
    return Math.abs(hero.x + hero.width / 2 - 164) < 2 && Math.abs(hero.bottom - 750) < 2;
  });
  await page.getByRole('button', { name: 'Carousel ' + number }).tap();
  await page.getByRole('button', { name: '‹ Hall' }).tap();
  await page.keyboard.press('e');
  await page.locator('.belt').waitFor();
});

test('JFK teaches the first match at rest and lets a missed lift retry on the same case', async t => {
  const page = await newPage(t, { viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.clock.install();
  await page.goto(url + '?jfk=claim');
  const number = await readBoardingPass(page);
  await page.getByRole('button', { name: 'Carousel ' + number }).tap();
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
  const cases = page.locator('.pickup button:visible');
  assert.equal(await cases.count(), 1);
  assert.equal(await cases.getAttribute('data-tag'), '481');
  assert.equal(await cases.getAttribute('aria-description'), '4 8 1');
  const box = await cases.boundingBox();
  assert.ok(box.width >= 44 && box.height >= 44);
  await page.clock.runFor(4000);
  assert.deepEqual(await cases.boundingBox(), box);
  await cases.tap();
  const ticket = code => page.locator('.claim-tickets button').filter({ hasText: code });
  await ticket('726').tap();
  await page.locator('.claim-tickets button.mismatch').waitFor();
  assert.equal(await page.locator('.trolley canvas').count(), 0);
  await ticket('481').tap();
  await page.clock.runFor(3000);
  assert.ok(await page.locator('.claim-lift .ready').isVisible());
  await page.keyboard.press('Space');
  assert.equal(await page.locator('.trolley canvas').count(), 1);
  const cream = page.getByRole('button', { name: /Cream trunk/ });
  for (let lap = 0; lap < 10 && !await cream.isVisible(); lap++) {
    await page.getByRole('button', { name: /Next bags/ }).tap();
    await page.clock.runFor(420);
  }
  await cream.tap();
  await ticket('726').tap();
  await page.keyboard.press('Space');
  await page.getByText('Try again when the handle hits green.').waitFor();
  assert.equal(await page.locator('.trolley canvas').count(), 1);
  await page.clock.runFor(820);
  await page.getByRole('button', { name: 'Lift bag' }).tap();
  assert.equal(await page.locator('.trolley canvas').count(), 2);
});

test('JFK cases travel together, pause for inspection and resume after release',async t=>{
  const page=await newPage(t,{viewport:{width:1000,height:600},hasTouch:true});
  await page.clock.install();
  await page.goto(url+'?jfk=claim');
  const number=await readBoardingPass(page);
  await page.getByRole('button',{name:'Carousel '+number}).tap();
  await collectCase(page,/Silver suitcase/,'481');
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
  const positions=()=>page.locator('.pickup button:visible').evaluateAll(nodes=>
    nodes.map(node=>({name:node.ariaLabel,x:node.getBoundingClientRect().left})));
  const before=await positions();
  await page.clock.runFor(480);
  const moved=await positions();
  const steps=before.flatMap(a=>{
    const b=moved.find(item=>item.name===a.name);
    // Ignore luggage still sliding down the chute at the far right.
    return b && a.x<650 ? [a.x-b.x] : [];
  });
  assert.ok(steps.length>=2 && steps.every(d=>d>20 && Math.abs(d-steps[0])<1));
  const tagged=page.locator('.pickup').getByRole('button',{name:/red ribbon/}).first();
  await tagged.tap();
  await page.locator('.claim-closeup').waitFor();
  await page.clock.runFor(600);
  assert.deepEqual(await positions(),moved);
  await page.locator('.release').tap();
  await page.clock.runFor(500);
  assert.notDeepEqual(await positions(),moved);
  await page.getByRole('button',{name:/‹ Hall/}).tap();
  assert.equal(await page.locator('.belt').count(),0);
});

test('baggage hall lets you leave, meet June and get help without changing your save', async t => {
  const page=await newPage(t,{viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await page.goto(url+'?jfk=claim');
  const tap=name=>page.getByRole('button',{name}).tap();
  const number=await readBoardingPass(page);
  await tap('Carousel '+number);
  await collectCase(page,/Silver suitcase/,'481');
  await findCase(page,/Ivory trunk/);
  assert.ok((await page.locator('.claim-closeup strong').innerText()).includes('JFK · '+number));
  await page.locator('.claim-tickets button').filter({hasText:'726'}).tap();
  await page.getByText('Same ribbon, different owner!').waitFor();
  assert.equal(await page.locator('.trolley canvas').count(),1);
  await tap(/‹ Hall/);
  await tap(/NYU student/);
  await tap('Keep walking');
  await tap(/NYU student/);
  for(const name of ['Take a coffee','There it is','You go to NYU','Exchange numbers','Carousel '+number]) await tap(name);
  assert.equal(await page.locator('.trolley canvas').count(),1);
  await collectCase(page,/Cream trunk/,'726');
  await collectCase(page,/Pink suitcase/,'835');
  for(const name of ['Reply','Pack trolley','Ask the student']) await tap(name);
  await page.getByText(/My turn to hold/).waitFor();
  await tap('Hand her the bag');
  await tap('Hire a porter');
  await tap('Keep packing');
  assert.equal(await page.locator('.floor button').count(),6);
  for(const col of [5,1,1,3]) await page.getByRole('button',{name:'Column '+col}).tap({position:{x:18,y:16}});
  await tap('Hang handbag');
  await page.getByRole('button',{name:'Column 1'}).tap({position:{x:18,y:16}});
  await tap('Push trolley');
  await page.getByRole('button',{name:/Push trolley through/}).waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('nyusim.save.v1')),null);
});

test('the trolley hook previews its handbag, accepts a tap or drag and lets the player take it back', async t => {
  const page = await newPage(t, { viewport: { width: 320, height: 568 }, hasTouch: true });
  await page.goto(url + '?jfk=trolley');
  const hook = page.locator('.pack .hook');
  const bag = page.getByRole('button', { name: 'Handbag', exact: true });
  await hook.tap();
  assert.equal(await bag.getAttribute('aria-pressed'), 'true');
  assert.ok(await hook.locator('canvas').isVisible());
  assert.equal(await page.locator('.floor .piece').count(), 7);
  await hook.tap();
  await page.getByRole('button', { name: 'Handbag on hook' }).tap();
  assert.equal(await page.locator('.floor .piece').count(), 6);
  await page.getByRole('button', { name: 'Take off' }).tap();
  await bag.dragTo(hook);
  assert.equal(await hook.getAttribute('aria-label'), 'Handbag on hook');
  assert.equal(await page.locator('.floor .piece').count(), 6);
});

test('trolley drops only the loose case and allows a second push', async t => {
  const page=await newPage(t,{viewport:{width:844,height:390}});
  await page.goto(url+'?jfk=trolley');
  const button=name=>page.getByRole('button',{name});
  const place=col=>button('Column '+col).press('Enter');
  await button('Fragile gift').dragTo(button('Column 1'));
  await place(1);
  await place(3);
  await place(3);
  await place(5);
  await button('Hang handbag').click();
  await button('Ask the student').click();
  await button('Hand her the bag').click();
  await button('Push trolley').click();
  await page.getByText(/Silver suitcase slipped/).waitFor();
  assert.equal(await page.locator('.floor button').count(),1);
  await button('Fragile gift').click();
  await button('Take off').click();
  await place(1);
  await place(3);
  await button('Push trolley').click();
  await button(/Push trolley through/).waitFor();
});

test('confirmed porter and June carry into the park exactly once', async t => {
  const page=await newPage(t,{reducedMotion:'reduce'},true);
  await page.addInitScript(()=>{
    if(!localStorage.getItem('nyusim.flightSeen.v1')) {
      localStorage.setItem('nyusim.flightSeen.v1','landed');
      sessionStorage.setItem('nyusim.jfk.v1',JSON.stringify({phase:'packing',bags:[0,2,4],replied:true}));
    }
  });
  await page.goto(url);
  const click=name=>page.getByRole('button',{name}).click();
  await click('Ask the student');
  await click('Hand her the bag');
  await click('Hire a porter');
  await page.getByText(/Wallet \$40.00 → \$30.00/).waitFor();
  await click(/Pay \$10/);
  await rideToPark(page);
  await ready(page,'classic');
  await page.reload();
  await page.locator('#skip-flight').click();
  await ready(page,'classic');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('nyusim.save.v1')));
  assert.equal(saved.money,20030);
  assert.equal(saved.dayStart.money,20030);
  assert.ok('june' in saved.contacts.saved);
});

test('first-night preview allows changing direction and leaves the real save alone', async t=>{
  const page=await newPage(t,{viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await page.goto(url+'?night');
  await chooseMemory(page,'Abacus','In my suitcase');
  await page.getByRole('button',{name:'Lift shade'}).tap();
  for(const name of ['Keep looking','Get ready']) {
    const cue=page.getByRole('button',{name});
    await cue.waitFor();
    const card=page.locator('.morning-thought .speech-card');
    const portrait=await card.locator('.portrait').boundingBox();
    const badge=await card.locator('.dlg-name').boundingBox();
    const text=await card.locator('.dlg-text').boundingBox();
    assert.ok(badge.x>=portrait.x+portrait.width && text.y>=badge.y+badge.height);
    assert.equal(await cue.evaluate(b=>b.matches('.dlg-choices .dlg-next.primary')),true);
    if(name==='Keep looking')await cue.tap();
  }
  assert.equal(await page.evaluate(()=>localStorage.getItem('nyusim.save.v1')),null);
});

for (const [device, width, height] of [['desktop', 1280, 720], ['touch', 390, 844]]) {
  for (const scene of ['map', 'phone', 'trolley']) {
    test(`Visual ${scene} ${device}`, async t => {
      const touch = device === 'touch';
      const page = await newPage(t, {
        viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1,
        locale: 'en-US', reducedMotion: 'reduce',
      });
      if (scene === 'map') {
        await page.goto(url + '?free');
        await ready(page, 'classic');
        await enter(page, touch);
        if (touch) await page.locator('.map-btn').tap();
        else await page.keyboard.press('m');
        await page.locator('.world-map.in .wm-pin').first().waitFor();
        // A touch browser can retain a synthetic hover when the map opens.
        // Even with the pointer over Kimmel, the map should match its resting state.
        if (touch) await page.locator('.wm-pin[aria-label="Kimmel"]').hover();
      } else if (scene === 'phone') {
        await page.goto(url + 'phone.html?screen=home');
        await page.locator('.phone-card .app').first().waitFor();
      } else {
        await page.goto(url + '?jfk=trolley');
        await page.getByRole('button', { name: 'Fragile gift' }).waitFor();
      }
      await compareScene(page, t.name);
    });
  }
}

test('Language switches in place and persists across views and reloads', async t => {
  const page = await newPage(t, { hasTouch: true, viewport: { width: 375, height: 780 } });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await page.getByRole('button', { name: '简体中文' }).tap();
  assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN');
  await page.getByRole('button', { name: '走进公园 →' }).tap();
  await page.locator('[data-view=perspective]').tap();
  await ready(page, 'perspective');
  await page.reload();
  await ready(page, 'perspective');
  await page.getByRole('button', { name: '暂停 (Esc)' }).tap();
  assert.equal(await page.locator('.pause h2').innerText(), '休息一下');
  await page.getByRole('button', { name: 'English' }).tap();
  assert.equal(await page.locator('.pause h2').innerText(), 'Taking a breather');
  assert.equal(await page.locator('html').getAttribute('lang'), 'en');
  await page.getByRole('button', { name: 'Resume' }).tap();
  await page.getByRole('button', { name: 'Open phone (P)' }).tap();
  await page.getByText('Settings', { exact: true }).tap();
  await page.getByRole('button', { name: '简体中文' }).tap();
  await page.getByRole('button', { name: '关闭手机' }).tap();
  await page.locator('[data-view=classic]').tap();
  await ready(page, 'classic');
  assert.match(await page.locator('.hud-clock').innerText(), /第1天/);
});

for (const [profile, width, height] of [['desktop', 1280, 720], ['touch', 390, 844]]) {
  test('Performance park ' + profile, async t => {
    const page = await newPage(t, {
      viewport: { width, height }, hasTouch: profile === 'touch', isMobile: profile === 'touch',
    });
    await measurePark(page, url, ready, enter, profile);
  });
}

test('Simplified Chinese keeps NPC labels, meal totals and mini-game choices in sync', async t => {
  const page = await newPage(t, { viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await page.getByRole('button', { name: '简体中文' }).tap();
  await page.locator('.intro .big-btn').tap();
  await page.locator('.intro').waitFor({ state: 'detached' });
  const badge = () => page.evaluate(() => window.__game.scene.keys.world.npcs.find(n => n.def.id === 'halal').badge.text);
  assert.equal(await badge(), '🥙 午餐高峰');
  await page.evaluate(() => {
    const world = window.__game.scene.keys.world;
    world.saveData.settings.textSpeed = 'instant';
    const { x, y } = world.npcs.find(n => n.def.id === 'halal').ch;
    world.teleportPlayer([x, y]);
  });
  await page.locator('.hud-prompt').filter({ hasText: '和Sami交谈' }).tap();
  await page.getByText('请给我一份鸡肉盖饭。').tap();
  await page.getByText('只要白酱，谢谢。').tap();
  await page.getByText('鸡肉盖饭 · $9.00 · 15分钟 · 付款后余额 $31.00').waitFor();
  await page.getByRole('button', { name: '取消' }).tap();
  await page.locator('.dialogue').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => window.__game.scene.keys.world.saveData.money), 40);
  for (const [hook, label] of [
    ['openPianoClass', '入座 ▶'], ['openLunchRush', '开窗营业 · 90分钟'],
    ['openJazzHands', '圣者的行进'], ['openLookalike', '坐上评委席 · 20分钟'],
    ['openSquirrelWhisperer', '🥜 拿起花生 · 15分钟'],
  ]) {
    await page.evaluate(key => window.__game.scene.keys.world.hooks[key](), hook);
    await page.getByText(label, { exact: true }).waitFor();
    if (hook === 'openJazzHands') {
      await page.locator('.jz-song.locked').tap();
      await page.getByText('等等，慢着。', { exact: false }).waitFor();
      await page.getByText('行吧。Steinhardt 在哪儿？').tap();
      await page.getByText('🎼 练习（先上钢琴入门课）').waitFor();
    }
    await page.locator('.quit-btn').tap();
    await page.locator('.modal-backdrop').waitFor({ state: 'detached' });
  }
  await page.locator('.pause-btn').tap();
  await page.getByRole('button', { name: 'English' }).tap();
  assert.equal(await badge(), '🥙 Lunch Rush');
});

test('Chinese covers the city map, concert prompts and opening flight', async t => {
  const page = await newPage(t, { viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await page.getByRole('button', { name: '简体中文' }).tap();
  await page.locator('.intro .big-btn').tap();
  await page.locator('.map-btn').tap();
  await page.locator('.wm-nyc-btn').tap();
  await page.locator('.nyc-svg text').filter({ hasText: '曼哈顿' }).waitFor();
  await page.getByText('唐人街', { exact: true }).tap();
  assert.match(await page.locator('.nyc-note').innerText(), /唐人街即将开放/);
  await page.goto(url + '?week=4');
  await page.getByText('来自家乡的四个音').waitFor();
  await page.getByRole('button', { name: '试听' }).tap();
  await page.goto(url + '?week=9');
  await page.getByText(/June 举起琴弓/).waitFor();
  await page.clock.install();
  await page.goto(url + '?intro');
  const flight = page.frameLocator('#opening iframe');
  await flight.getByRole('button', { name: '航班音效' }).waitFor();
  await page.clock.runFor(100);
  await page.clock.fastForward(14500);
  assert.match(await flight.locator('figcaption').innerText(), /旅客|纽约|机场/);
});

test('park games gain depth on Day 2 and projected chess squares still accept taps', async t => {
  const page = await newPage(t, { viewport: { width: 375, height: 667 }, hasTouch: true });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page);
  for (const day of [1, 2]) {
    await page.evaluate(day => {
      const world = window.__game.scene.keys.world;
      world.saveData.day = day;
      world.hooks.openChess('teddy', 'practice');
    }, day);
    const board = page.locator('.chess .board');
    const surface = board.locator('canvas.game-world');
    if (day === 2) {
      await surface.waitFor();
      assert.ok(await surface.evaluate(c => !!c.getContext('webgl2') && c.width >= c.clientWidth));
    } else assert.equal(await surface.count(), 0);
    const squares = board.locator('.sq');
    await squares.nth(52).tap();
    assert.ok(await squares.nth(36).evaluate(e => e.classList.contains('dot')));
    await squares.nth(36).tap();
    assert.ok(await squares.nth(36).evaluate(e => e.classList.contains('w')));
    if (day === 2) {
      await surface.evaluate(c => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      await surface.waitFor({ state: 'detached' });
      assert.equal(await squares.nth(36).evaluate(e => getComputedStyle(e).opacity), '1');
    }
    await page.getByText('Resign', { exact: true }).tap();
    await page.getByText('Leave table').tap();
    await board.waitFor({ state: 'detached' });
  }
});

test('Morning in Room 4B leads from the wardrobe and Noor to class through Calendar', async t => {
  const page = await newPage(t, { viewport:{width:375,height:740}, hasTouch:true });
  await page.addInitScript(() => {
    if (!localStorage.getItem('nyusim.save.v1')) localStorage.setItem('nyusim.save.v1', JSON.stringify({
      seenIntro:true, mapV:2, day:2, spot:{x:369,y:147,clock:1439.9},
      albert:{runs:1,schedule:['cs101'],bestScore:0,bestSchedule:[]},
    }));
  });
  const tap = name => page.getByRole('button', { name, exact:true }).tap();
  await page.goto(url);
  await ready(page, 'classic');
  await tap('Sleep until 8 AM · Day 3');
  await tap('Get up');
  await tap('Wardrobe');
  await tap('Varsity stripes');
  await tap('Done');
  await tap('Talk to Noor');
  await tap('Can we keep the string lights?');
  await tap('See you later');
  await tap('Calendar');
  await page.locator('.cal-event').first().tap();
  await page.locator('.cal-primary').filter({hasText:'Attend until'}).tap();
  await page.locator('.room-seat').first().waitFor();
  assert.equal(await page.locator('.study-room').count(), 0);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nyusim.save.v1')));
  assert.equal(saved.dormMorning, undefined);
  assert.equal(saved.outfit, 1);
  assert.equal(saved.friendship['class-noor'], 1);
});

test('Calendar follows Albert, limits attendance to today and remembers an on-time visit', async t => {
  const page = await newPage(t, { viewport: { width: 320, height: 568 }, hasTouch: true });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page, true);
  await page.evaluate(() => { window.__game.scene.keys.world.saveData.albert.schedule = ['cs101', 'expos']; });
  await page.locator('.phone-btn').tap();
  await page.getByText('✉ Academic Advising').tap();
  await page.getByText(/Albert shows 8 credits/).waitFor();
  await page.getByText('Ask for advice').tap();
  await page.getByText(/Texts & Ideas: Antiquity meets MW/).waitFor();
  await page.getByText('Open Albert').tap();
  await page.getByLabel('Close Albert').tap();
  await page.locator('.app-calendar').tap();
  await page.getByText('Tue', { exact: true }).tap();
  await page.locator('.cal-event').filter({ hasText: 'Writing as Exploration' }).tap();
  assert.equal(await page.locator('.cal-primary').count(), 0);
  await page.locator('.cal-today').tap();
  await page.locator('.cal-event').filter({ hasText: 'Computer Science' }).tap();
  await page.locator('.cal-map').waitFor();
  await page.getByText('Attend until 10:45 AM').tap();
  assert.equal(await page.locator('.dash-card').count(), 0);
  assert.equal(await page.evaluate(() => window.__game.scene.keys.world.saveData.race.attendance?.cs101), undefined);
  await page.getByRole('button', {name:/Sit between Maya and Noor/}).tap();
  await page.getByRole('button', {name:'Talk to Maya'}).tap();
  await page.locator('.room-replies button').first().tap();
  await page.getByText('Back to my seat').tap();
  assert.equal(await page.locator('.room-person').count(), 1);
  await page.getByRole('button', {name:'Talk to Noor'}).tap();
  await page.locator('.room-replies button').last().tap();
  await page.getByText('Back to my seat').tap();
  await page.getByText('Wait for class').tap();
  await playLecture(page);
  await page.getByText('Head outside').tap();
  assert.equal(await page.evaluate(() => window.__game.scene.keys.world.saveData.friendship['class-noor']), 1);
  await page.reload();
  await ready(page, 'classic');
  await page.locator('.phone-btn').tap();
  await page.getByText('Albert', { exact: true }).tap();
  await page.getByText('My Schedule', { exact: true }).tap();
  await page.locator('.alb-grades summary').filter({ hasText: 'C · 78%' }).tap();
  await page.getByText(/An algorithm is a sequence of steps/).waitFor();
  await page.getByLabel('Close Albert').tap();
  await page.locator('.app-calendar').tap();
  await page.locator('.cal-event').filter({ hasText: 'Attended' }).tap();
  await page.getByText('Course average · C · 78%').waitFor();
  assert.equal(await page.locator('.cal-primary').count(), 0);
});

test('Calendar offers a dash for the selected late meeting and allows walking in late', async t => {
  const page = await newPage(t);
  await page.addInitScript(() => localStorage.setItem('nyusim.save.v1', JSON.stringify({
    seenIntro: true, mapV: 2, day: 1, spot: { x: 369, y: 147, clock: 569 },
    albert: { runs: 1, schedule: ['cs101', 'core'], bestScore: 0, bestSchedule: [] },
  })));
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await page.locator('.calendar-alert').click();
  await page.getByText('Run to class').click();
  await page.locator('.dash-card').filter({ hasText: 'Computer Science' }).waitFor();
  await page.getByText('Back to the park').click();
  await page.keyboard.press('p');
  await page.locator('.app-calendar').click();
  await page.locator('.cal-event').first().click();
  await page.locator('.cal-secondary').click();
  await page.locator('.room-seat').last().click();
  await page.getByText('Join lecture').waitFor();
  assert.equal(await page.locator('.room-person').count(), 0);
  await page.getByText('Join lecture').click();
  await playLecture(page, true);
  await page.getByText('Head outside').click();
  const record = await page.evaluate(() => window.__game.scene.keys.world.saveData.race.attendance);
  assert.deepEqual(record.cs101, { day: 1, grade: 'Late', visits: 1 });
  assert.equal(record.core, undefined);
  const data = await page.evaluate(() => window.__game.scene.keys.world.saveData);
  assert.deepEqual(data.grades.cs101, { total: 58, latest: 58, count: 1, notes: ['An algorithm is a sequence of steps.'] });
  assert.equal(data.contacts.texts.filter(t => t.from === 'study').length, 2);
});

test('Advising email books a free slot, survives reload and leads to Mr. Rivera at Bobst', async t => {
  const page = await newPage(t, { viewport: { width: 375, height: 740 }, hasTouch: true });
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page, true);
  await page.evaluate(() => {
    const save = window.__game.scene.keys.world.saveData;
    save.albert.schedule = ['cs101'];
    save.settings.textSpeed = 'instant';
  });
  const tap = text => page.getByText(text, { exact: true }).tap();
  await page.locator('.phone-btn').tap();
  await page.locator('.advisor-mail').tap();
  await tap('Schedule appointment');
  assert.equal(await page.locator('.visit-slot').first().innerText(), '11:00 AM');
  await page.locator('.visit-slot').first().tap();
  await tap('Book appointment');
  await page.getByText('Academic Advising · Confirmed').waitFor();
  await page.reload();
  await ready(page, 'classic');
  await page.locator('.phone-btn').tap();
  await page.locator('.app-calendar').tap();
  await page.locator('.cal-event.visit-event').tap();
  await tap('Show Bobst on map');
  await page.locator('.wm-pin[aria-label="Bobst"]').tap();
  await tap('Citi Bike');
  await page.locator('.world-map').waitFor({state:'detached'});
  await page.locator('.action-btn').tap();
  await page.locator('.dlg-choice').filter({hasText:'Wait for Mr. Rivera'}).tap();
  await page.locator('.dialogue[aria-label="Mr. Rivera"] .dlg-choice').first().tap();
  await page.getByText(/Writing as Exploration meets/).waitFor();
  await page.locator('.dlg-choice').last().tap();
  await page.locator('.phone-btn').tap();
  await page.locator('.app-calendar').tap();
  await page.locator('.cal-event.visit-event').filter({hasText:'Completed'}).tap();
  await page.locator('.calendar').getByText(/Writing as Exploration meets/).waitFor();
  assert.equal(await page.getByText('Show Bobst on map').count(), 0);
});

test('Advising can move to another day or cancel without changing the park save', async t => {
  const page = await newPage(t, { viewport: {width: 320, height: 568}, hasTouch: true });
  await page.goto(url + 'phone.html?screen=advising');
  const tap = text => page.getByText(text, { exact: true }).tap();
  await tap('Schedule appointment');
  await page.locator('.visit-slot').first().tap();
  await tap('Book appointment');
  await tap('Manage appointment');
  await tap('Reschedule');
  await page.locator('.visit-slot').last().tap();
  await tap('Confirm new time');
  await page.getByText(/Meet at Bobst on Day/).waitFor();
  await tap('‹ Back');
  assert.equal(await page.locator('.cal-event.visit-event').count(), 1);
  await page.locator('.cal-event.visit-event').tap();
  await tap('Manage appointment');
  await tap('Cancel appointment');
  await tap('Cancel appointment');
  await page.getByText('Schedule appointment').waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('nyusim.save.v1')), null);
});

test('Goddard and Bobst unlock study only for courses with a completed lecture', async t => {
  const page = await newPage(t, { viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  const tap = name => page.getByRole('button', { name, exact: true }).tap();
  async function visit(place) {
    await page.locator('.map-btn').tap();
    await page.locator(`.wm-pin[aria-label="${place}"]`).tap();
    await page.getByText('Citi Bike', { exact: true }).tap();
    await page.locator('.world-map').waitFor({ state: 'detached' });
    await page.locator('.action-btn').tap();
  }
  async function reenterAfterReload() {
    await page.reload();
    await ready(page, 'classic');
    await page.locator('.hud-prompt').filter({ hasText: 'Enter Goddard Hall' }).tap();
  }
  async function checkNotebook() {
    await tap('My desk');
    await tap('Study alone');
    assert.deepEqual(await page.locator('.desk-book b').allTextContents(), ['Intro to Computer Science']);
  }
  await page.goto(url + '?free');
  await ready(page, 'classic');
  await enter(page, true);
  await page.evaluate(() => {
    const save = window.__game.scene.keys.world.saveData;
    save.albert.schedule = ['cs101', 'core'];
    save.settings.textSpeed = 'instant';
  });
  await visit('Bobst');
  await page.getByText('Log into Albert').waitFor();
  assert.equal(await page.getByText('Study at Bobst').count(), 0);
  await page.getByText('I’ll come back later.').tap();
  await visit('Goddard Hall');
  await page.getByRole('button', { name: 'My bed' }).waitFor();
  assert.equal(await page.locator('.study-spot').count(), 0);
  await reenterAfterReload();
  await page.getByRole('button', { name: 'My bed' }).waitFor();
  assert.equal(await page.locator('.study-spot').count(), 0);
  await tap('Calendar');
  await page.locator('.cal-event').filter({ hasText: 'Computer Science' }).tap();
  assert.equal(await page.locator('.work-link').count(), 0);
  await tap('Attend until 10:45 AM');
  await page.locator('.room-seat').first().tap();
  await tap('Wait for class');
  await playLecture(page);
  await tap('Head outside');
  await visit('Goddard Hall');
  await checkNotebook();
  await reenterAfterReload();
  await checkNotebook();
  await tap('Leave');
  await page.locator('.phone-btn').tap();
  await tap('Calendar');
  await page.locator('.work-link').tap();
  assert.deepEqual(await page.locator('.work-entry.homework b').allTextContents(), ['Homework 1 · Intro to Computer Science']);
});

test('Coursework restores a homework draft and a studied exam retry across reloads', async t => {
  const page = await newPage(t, { viewport: { width: 320, height: 568 }, hasTouch: true });
  await page.addInitScript(() => {
    if (localStorage.getItem('nyusim.save.v1')) return;
    localStorage.setItem('nyusim.save.v1', JSON.stringify({
      seenIntro: true, mapV: 2, day: 3, spot: { x: 369, y: 147, clock: 480 },
      albert: { runs: 1, schedule: ['cs101'], bestScore: 0, bestSchedule: [] },
      grades: { cs101: { total: 81, latest: 81, count: 1, notes: ['An algorithm is a sequence of steps.'] } },
    }));
  });
  const tap = name => page.getByRole('button', { name, exact: true }).tap();
  async function calendar() {
    await ready(page, 'classic');
    await page.locator('.phone-btn').tap();
    await page.locator('.app-calendar').tap();
  }
  await page.goto(url + '?free');
  await calendar();
  await page.locator('.work-link').tap();
  await page.locator('.work-entry.homework').tap();
  async function visit(place) {
    assert.equal(await page.locator('.study-card, .work-sheet').count(), 0);
    await page.getByText('Show ' + place + ' on map').tap();
    await page.locator('.wm-pin[aria-label="' + place + '"]').tap();
    await page.getByText('Citi Bike', {exact:true}).tap();
    await page.locator('.world-map').waitFor({state:'detached'});
    await page.locator('.action-btn').tap();
    if (place === 'Bobst') await page.locator('.dlg-choice').filter({hasText:'Study at Bobst'}).tap();
    await page.locator('.study-canvas').waitFor();
    assert.equal(await page.locator('.study-spot').count(), 3);
    await tap(place === 'Bobst' ? 'Window table' : 'My desk');
    await tap('Invite Maya');
    await tap('Invite Noor');
    await tap('Study with Maya & Noor');
    await page.getByRole('group', {name:'3 seated · 3 in the room'}).waitFor();
    await page.locator('.desk-book').tap();
  }
  await visit('Goddard Hall');
  await tap('Quiz me');
  await tap('An algorithm');
  await page.getByText('✓ Second try earned').waitFor();
  await tap('Back to my notebook');
  await tap('Start homework');
  await tap('Ask Maya for a hint');
  await page.locator('.desk-talk').filter({hasText:'recipe'}).waitFor();
  await page.locator('.work-notes summary').tap();
  await page.getByText('An algorithm is a sequence of steps.', {exact:true}).waitFor();
  await tap('steps');
  await page.reload();
  await calendar();
  await page.getByText('Fri', {exact:true}).tap();
  await page.locator('.work-entry.homework').tap();
  await visit('Bobst');
  await tap('Resume homework');
  await tap('repeat');
  await tap('Next question');
  await tap('condition');
  await tap('View grade');
  await page.getByText(/Homework · 100%/).waitFor();
  await tap('Leave');
  await calendar();
  await page.locator('.work-link').tap();
  await page.locator('.work-entry.exam').tap();
  assert.equal(await page.getByText('Start exam').count(), 0);
  await page.evaluate(() => {
    // The live world writes its checkpoint on pagehide.
    window.__game.scene.keys.world.saveData.day = 10;
  });
  await page.reload();
  await calendar();
  await page.locator('.work-entry.exam').tap();
  async function classroom() {
    assert.equal(await page.locator('.work-sheet').count(), 0);
    await tap('Go to exam');
    await page.locator('.cal-primary').tap();
    await page.locator('.room-seat').first().tap();
  }
  await classroom();
  await tap('Start exam');
  await tap('The total distance');
  await page.getByText(/earned another try/).waitFor();
  await page.reload();
  await calendar();
  await page.locator('.work-entry.exam').tap();
  await classroom();
  await tap('Resume exam');
  assert.ok(await page.getByText('The total distance').isDisabled());
  await tap('An ordered list of turns');
  await tap('Next question');
  await tap('A loop');
  await tap('Next question');
  await tap('age < 6');
  await tap('View grade');
  await page.getByText('Exam · A · 100%').waitFor();
  await page.getByText('Course average · A · 94%').waitFor();
  await tap('Head outside');
  const data = await page.evaluate(() => window.__game.scene.keys.world.saveData);
  assert.equal(data.grades.cs101.count, 1);
  assert.equal(data.race.attendance.cs101.day, 10);
  assert.equal(data.friendship['class-noor'], 1);
});

async function playLecture(page, distracted = false, answer) {
  const press = name => page.getByRole('button', { name, exact: true }).click();
  await press('Start lecture');
  await press('Take notes');
  await page.locator('.lecture-options button').first().click();
  await press('Continue');
  if (distracted) {
    await press('Text friends');
    await press('Coffee after class?');
    await page.getByText(/meet you by the fountain/).waitFor();
  } else {
    await press('Answer question');
    if (answer) await press(answer);
    else await page.locator('.lecture-options button').last().click();
  }
  await press('Continue');
  await press('Fall asleep');
  await press('View grade');
}

test('skipping the first flight still starts the JFK arrival', async t => {
  const page = await newPage(t, { viewport: { width: 375, height: 667 }, hasTouch: true }, true);
  await page.goto(url);
  await page.locator('#skip-flight').tap();
  await page.locator('canvas.terminal').waitFor();
  assert.equal(await page.locator('#opening iframe, #skip-flight, #game canvas').count(), 0);
});

async function packedTrolley(page) {
  await page.clock.install();
  await page.goto(url+'?jfk=trolley');
  const tap=name=>page.getByRole('button',{name}).tap();
  const place=col=>page.getByRole('button',{name:'Column '+col}).press('Enter');
  for(const col of [5,1,1,3])await place(col);
  await tap('Hang handbag');
  await place(5);await place(1);
  await tap('Push trolley');await page.clock.runFor(500);
  await page.locator('.push-floor').waitFor();
}

test('trolley steering follows held arrows, reversals and release, then clears on blur and repack', async t => {
  const page = await newPage(t, { viewport: { width: 844, height: 390 }, hasTouch: true, reducedMotion: 'reduce' });
  await packedTrolley(page);
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)));
  const x = () => page.locator('.loaded-cart').evaluate(cart => parseFloat(cart.style.left));
  const progress = () => page.locator('.push-sign progress').evaluate(el => el.value);
  const brake = page.getByRole('button', { name: 'Brake' });
  assert.equal(await page.evaluate(() => document.activeElement.className), 'loaded-cart');
  await page.keyboard.down('ArrowRight');
  await page.clock.runFor(480);
  const right = await x();
  assert.ok(right > 68);
  await page.keyboard.down('ArrowLeft');
  await page.clock.runFor(160);
  const reversed = await x();
  assert.ok(reversed < right - 2, `reversing from ${right} reached ${reversed}`);
  await page.keyboard.up('ArrowRight');
  await page.clock.runFor(390);
  await page.keyboard.up('ArrowLeft');
  assert.ok(await x() < right - 18);
  await page.clock.runFor(300);
  const settled = await x();
  await page.clock.runFor(250);
  assert.ok(Math.abs(await x() - settled) < 1);
  await page.keyboard.down('ArrowDown');
  assert.equal(await brake.getAttribute('aria-pressed'), 'true');
  await page.keyboard.down('ArrowLeft');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const paused = await progress();
  await page.clock.runFor(600);
  assert.equal(await progress(), paused);
  assert.equal(await brake.getAttribute('aria-pressed'), 'false');
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.up('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.clock.runFor(100);
  assert.ok(await progress() > paused);
  await page.getByRole('button', { name: 'Repack' }).tap();
  await page.getByRole('button', { name: /Push trolley/ }).tap();
  await page.clock.runFor(500);
  assert.equal(await x(), 50);
  assert.equal(await progress(), 0);
  await page.getByRole('button', { name: 'Steer left' }).tap();
  await page.clock.runFor(400);
  assert.ok(await x() < 47 && await x() > 39);
  const button = await page.getByRole('button', { name: 'Steer right' }).boundingBox();
  await page.mouse.move(button.x + button.width / 2, button.y + button.height / 2);
  await page.mouse.down();
  await page.clock.runFor(500);
  await page.mouse.move(1, 1);
  await page.mouse.up();
  const released = await x();
  assert.ok(released > 61);
  await page.clock.runFor(400);
  assert.ok(Math.abs(await x() - released) < 3);
});

test('a hard trolley impact unloads the exposed bag, then a strap follows it into arrivals',async t=>{
  const page=await newPage(t,{viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await packedTrolley(page);
  const tap=name=>page.getByRole('button',{name}).tap();
  const place=col=>page.getByRole('button',{name:'Column '+col}).press('Enter');
  await tap('Steer right');await page.clock.runFor(4100);
  assert.equal(await page.locator('.floor .piece').count(),1);
  await page.locator('.floor [aria-label="Fragile gift"]').waitFor();
  await place(1);await tap('Fragile gift');await tap('Strap');
  await tap('Push trolley');await page.clock.runFor(500);
  await page.locator('.push-rack .strapped[data-bag="6"]').waitFor();
  await tap('Repack');
  assert.equal(await page.locator('.cargo .strapped').count(),1);
  assert.equal(await page.locator('.cargo .piece').count(),6);
});
