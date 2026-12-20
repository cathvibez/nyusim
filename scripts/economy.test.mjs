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

test('older issues unlock the planner and a late pickup still leaves a night between scenes', async () => {
  const {eveningGoal}=await server.ssrLoadModule('/src/content/evening.ts');
  const issue={route:'share',day:11,photo:'wide',submitted:13,sentTo:'home'};
  assert.equal(eveningGoal(issue,14),undefined);
  assert.equal(eveningGoal(issue,15).id,'after-plan');
  issue.collected=18;
  assert.equal(eveningGoal(issue,18),undefined);
  assert.equal(eveningGoal(issue,19).id,'after-plan');
  Object.assign(issue,{planned:19,early:'photo',late:'home'});
  assert.equal(eveningGoal(issue,19),undefined);
  assert.equal(eveningGoal(issue,20).pin,'Bobst');
  issue.firstChoice=0;
  assert.equal(eveningGoal(issue,21).pin,'Goddard Hall');
  issue.lastChoice=0;
  assert.equal(eveningGoal(issue,21),undefined);
});

test('Redo Day rolls back both shift payments and keeps the original bookings',async()=>{
  const {save,snapshotDayStart,redoDay,addMoney}=state;
  const {bookings}=await server.ssrLoadModule('/src/content/evening.ts');
  const planned={route:'share',day:11,sentTo:'june',planned:15,early:'photo',late:'copy'};
  save.day=16;save.money=123.45;save.week={choices:{},prints:{...planned}};
  snapshotDayStart();
  for(let i=0;i<2;i++){
    save.week.prints.firstChoice=1;addMoney(bookings.photo.pay);
    save.week.prints.lastChoice=0;addMoney(bookings.copy.pay);
    assert.equal(stored.money,203.45);
    redoDay();
    assert.deepEqual(stored.week.prints,planned);
    assert.equal(stored.money,123.45);
  }
});

test('old office waits for completed plans and each new morning, including older saves',async()=>{
  const {keepsakeGoal}=await server.ssrLoadModule('/src/content/keepsake.ts');
  const s={planned:15};
  assert.equal(keepsakeGoal(s,17),undefined);
  s.lastChoice=0;
  assert.equal(keepsakeGoal(s,16),undefined);
  assert.equal(keepsakeGoal(s,17).id,'after-office');
  s.finishedEvening=19;
  assert.equal(keepsakeGoal(s,19),undefined);
  assert.equal(keepsakeGoal(s,20).id,'after-office');
  Object.assign(s,{memory:'chair',asked:20});
  assert.equal(keepsakeGoal(s,20),undefined);
  assert.equal(keepsakeGoal(s,21).id,'after-essay');
  s.edition='family';
  assert.equal(keepsakeGoal(s,22),undefined);
});
