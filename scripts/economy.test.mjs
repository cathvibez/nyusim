import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

// Load the same TS modules as the game, without a renderer or a player's storage.
let server, state, subway, stored;
before(async () => {
  globalThis.location = new URL('http://localhost/?free');
  Object.defineProperty(globalThis, 'localStorage', { value: {
    getItem: () => null,
    setItem: (_, value) => { stored = JSON.parse(value); },
  } });
  server = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  state = await server.ssrLoadModule('/src/game/state.ts');
  subway = await server.ssrLoadModule('/src/game/subway.ts');
});
after(async () => { await server?.close(); });

test('Unlimited rides cost zero for seven days, then use stored value until depleted', () => {
  const { save, advanceToNextDay } = state;
  save.day = 4;
  save.subway = {};
  const wallet = save.money;
  subway.giveCard('machine', subway.FARE);
  subway.activateUnlimited();
  assert.equal(subway.isCardUnlimited(3), false);
  for (let remaining = 7; remaining > 0; remaining--) {
    assert.equal(subway.unlimitedDaysLeft(), remaining);
    for (let ride = 0; ride < 2; ride++) {
      assert.equal(subway.cardPay(), true);
      assert.equal(stored.subway.card.balance, subway.FARE);
      assert.equal(stored.money, wallet);
    }
    advanceToNextDay();
  }
  assert.equal(subway.unlimitedDaysLeft(), 0);
  assert.equal(subway.cardPay(), true);
  assert.equal(stored.subway.card.balance, 0);
  assert.equal(subway.cardCanPay(), false);
  assert.equal(subway.cardPay(), false);
  assert.equal(save.subway.rides, 15);
  assert.equal(save.money, wallet);
});

test('Redo Day restores the exact wallet, clock and pass even after repeated changes', () => {
  const { save, session, snapshotDayStart, redoDay } = state;
  save.day = 6;
  save.money = 17.25;
  save.subway = { card: { from: 'found', balance: 5.8, unlimitedStartDay: 3, unlimitedEndDay: 9 } };
  const original = { ...save.subway.card };
  session.clock = 543;
  snapshotDayStart();
  for (let attempt = 0; attempt < 2; attempt++) {
    session.clock += 90;
    save.money -= 5;
    subway.giveCard('machine', 5);
    subway.activateUnlimited();
    redoDay();
    assert.equal(session.clock, 543);
    assert.equal(stored.money, 17.25);
    assert.equal(stored.day, 6);
    assert.deepEqual(stored.subway.card, original);
  }
});
