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

// Each query evaluates the real save loader again, as a new bundle would.
let reloadId = 0;
function storedGame(t, initial) {
  let raw = initial;
  t.mock.method(localStorage, 'getItem', key => {
    assert.equal(key, 'nyusim.save.v1');
    return raw;
  });
  t.mock.method(localStorage, 'setItem', (key, value) => {
    assert.equal(key, 'nyusim.save.v1');
    raw = value;
  });
  return {
    load: () => server.ssrLoadModule('/src/game/state.ts?reload=' + ++reloadId),
    read: () => raw,
  };
}

test('A legacy save migrates once and Redo Day uses the morning pass and lecture history', async t => {
  const grade = { total: 82, latest: 82, count: 1, notes: [] };
  const game = storedGame(t, JSON.stringify({
    money: 17.25, day: 3, seenIntro: true, spot: { x: 219, y: 147, clock: 740 },
    flags: { story: true, firstClass: true, goddardCheckin: true },
    settings: { hints: false }, reminders: [{ id: 'a', text: 'Meet Noor', due: 780, done: false }],
    contacts: { saved: { june: 600 }, texts: [], offered: {}, hinted: {} },
    subway: { card: { from: 'found', balance: 9, unlimitedUntil: 740 + 2 * 1440 } },
    albert: { bestScore: 0, runs: 1, bestSchedule: [], schedule: ['expos', 'cs101'] },
    grades: { expos: grade, cs101: grade, psych: { total: 0, latest: 0, count: 0, notes: [] } },
    dayStart: {
      day: 3, clock: 480, spot: { x: 200, y: 140 }, money: 22.25, hadFoundCard: true,
      card: { from: 'found', balance: 5.8, unlimitedUntil: 480 + 2 * 1440 },
      grades: { expos: grade },
    },
  }));
  const first = await game.load();
  first.persist();
  const migrated = JSON.parse(game.read());
  assert.deepEqual(migrated.spot, { x: 369, y: 147, clock: 740 });
  assert.equal(migrated.dayStart.spot.x, 350);
  assert.equal(migrated.settings.hints, false);
  assert.equal(migrated.settings.view, 'classic');
  assert.equal(migrated.reminders[0].due, 2 * 1440 + 780);
  assert.equal(migrated.contacts.saved.june, 2 * 1440 + 600);
  assert.deepEqual(migrated.subway.card, { from: 'found', balance: 9, unlimitedStartDay: 3, unlimitedEndDay: 4 });
  assert.equal(migrated.coursework.cs101[0].slot.day, 10);
  assert.equal(migrated.coursework.psych, undefined);
  const next = await game.load();
  next.persist();
  assert.deepEqual(JSON.parse(game.read()), migrated);
  next.redoDay();
  const replay = JSON.parse(game.read());
  assert.equal(replay.money, 22.25);
  assert.equal(replay.spot.clock, 480);
  assert.deepEqual(replay.subway.card, { from: 'found', balance: 5.8, unlimitedStartDay: 3, unlimitedEndDay: 4 });
  assert.deepEqual(Object.keys(replay.coursework), ['expos']);
  assert.deepEqual(replay.grades, { expos: grade });
});

test('A checkpoint keeps course drafts, story state and pass dates across a bundle reload', async t => {
  const record = { posted: 3, reviewed: [0], homework: [true, false, true], exam: [], retry: 'A constant' };
  const game = storedGame(t, JSON.stringify({
    seenIntro: true, mapV: 2, calendarTimes: true, day: 10, money: 100.75,
    spot: { x: 369, y: 147, clock: 590 }, flags: { story: true, firstClass: true, jfkTransfer: true },
    albert: { bestScore: 0, runs: 1, bestSchedule: [], schedule: ['cs101'] },
    subway: { card: { from: 'machine', balance: 3.45, unlimitedStartDay: 6, unlimitedEndDay: 12 } },
    coursework: { cs101: [{ ...record, slot: { day: 10, start: 570, end: 645 } }] },
  }));
  const first = await game.load();
  first.writeCheckpoint();
  const saved = JSON.parse(game.read());
  const next = await game.load();
  assert.deepEqual(next.save.flags, { story: true, firstClass: true, jfkTransfer: true });
  assert.equal(next.save.day, 10);
  assert.equal(next.save.money, 100.75);
  assert.deepEqual(next.save.albert.schedule, ['cs101']);
  assert.deepEqual(next.save.coursework.cs101[0], { ...record, slot: { day: 10, start: 570, end: 645 } });
  assert.deepEqual(next.save.subway.card, { from: 'machine', balance: 3.45, unlimitedStartDay: 6, unlimitedEndDay: 12 });
  next.persist();
  assert.deepEqual(JSON.parse(game.read()), saved);
});

for (const [reason, raw] of [
  ['truncated JSON', '{"day":4,"money":2'],
  ['missing lecture day', JSON.stringify({ day: 4, coursework: { cs101: [{ exam: [] }] } })],
]) {
  test('Automatic checkpoints protect a save with ' + reason, async t => {
    const game = storedGame(t, raw);
    const fallback = await game.load();
    assert.equal(fallback.saveLoadFailed, true);
    fallback.writeCheckpoint();
    fallback.persist();
    assert.equal(game.read(), raw);
  });
}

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

test('Advising respects class times, missed visits, saved notes and Redo Day', async () => {
  const { save, session, currentDay, snapshotDayStart, redoDay, advanceToNextDay } = state;
  const { availability, bookVisit, finishVisit, visitStatus, cancelVisit } = await server.ssrLoadModule('/src/game/advising.ts');
  save.day = 1;
  session.clock = 480;
  save.flags.story = false;
  save.albert.schedule = ['cs101'];
  snapshotDayStart();
  assert.equal(bookVisit({day: 1, start: 570}), false);
  assert.ok(availability().every(slot => (slot.day - 1) % 7 < 5));
  assert.equal(bookVisit({day: 1, start: 660}), true);
  assert.equal(stored.advising.start, 660);
  save.albert.schedule.push('french');
  assert.equal(visitStatus(save.advising), 'Class conflict');
  assert.equal(finishVisit(save.advising, true), undefined);
  save.albert.schedule.pop();
  session.clock = 705;
  assert.equal(visitStatus(save.advising), 'Missed');
  assert.equal(bookVisit({day: 2, start: 660}), true);
  assert.equal(finishVisit(save.advising, false), undefined);
  advanceToNextDay();
  assert.equal(currentDay(), 2);
  assert.match(finishVisit(save.advising, false), /Writing as Exploration/);
  assert.equal(session.clock, 705);
  assert.equal(visitStatus(stored.advising), 'Completed');
  assert.equal(finishVisit(save.advising, true), undefined);
  redoDay();
  assert.equal(visitStatus(save.advising), 'Confirmed');
  assert.match(finishVisit(save.advising, true), /Intro to Computer Science/);
  assert.equal(bookVisit(availability()[0]), true);
  cancelVisit();
  assert.equal(stored.advising, undefined);
});

test('Classroom limits chats to the time before lecture and counts each visit once', async () => {
  const { classroomSession, seats } = await server.ssrLoadModule('/src/game/classroom.ts');
  const { CATALOG } = await server.ssrLoadModule('/src/content/courses.ts');
  const course = CATALOG.find(c => c.id === 'expos');
  const { save, session } = state;
  save.flags.story = false;
  session.clock = course.start - 1.25;
  const before = save.race.attendance?.expos?.visits ?? 0;
  const [left, right] = seats[0].neighbors;
  const friendship = save.friendship[left.id] ?? 0;
  const room = classroomSession(course, 'Attended', true);
  room.chat(left.id);
  room.chat(left.id);
  assert.equal(session.clock, course.start - 0.25);
  room.chat(right.id);
  assert.equal(session.clock, course.start);
  assert.equal(room.canChat(), false);
  room.finish();
  room.finish();
  assert.equal(save.race.attendance.expos.visits, before + 1);
  assert.equal(save.friendship[left.id], friendship + 1);
  assert.equal(session.clock, course.end);
});

test('Lecture choices change the course average once per meeting and Redo Day restores notes and grades', async () => {
  const { lectureSession, average } = await server.ssrLoadModule('/src/game/lecture.ts');
  const { CATALOG } = await server.ssrLoadModule('/src/content/courses.ts');
  const course = CATALOG.find(c => c.id === 'cs101');
  const { save, session, snapshotDayStart, redoDay } = state;
  delete save.grades;
  session.clock = course.start;
  const first = lectureSession(course, true);
  first.record();
  assert.equal(average(course), undefined);
  for (let i = 0; i < 3; i++) first.play('notes', true);
  first.record();
  first.record();
  assert.equal(session.clock, course.end);
  assert.equal(average(course), 'A · 93%');
  assert.equal(save.grades.cs101.notes.length, 3);
  snapshotDayStart(course.start);
  session.clock = course.start;
  session.stamina = 0;
  const second = lectureSession(course, true);
  assert.equal(second.play('answer', false), -3);
  assert.equal(second.play('text'), -6);
  assert.equal(second.play('sleep'), -12);
  assert.equal(session.stamina, 0.35);
  second.record();
  assert.equal(average(course), 'C · 74%');
  redoDay();
  assert.equal(average(course), 'A · 93%');
  assert.equal(save.grades.cs101.count, 1);
  const third = lectureSession(course, true);
  for (let i = 0; i < 3; i++) third.play('answer', true);
  assert.equal(third.score, 100);
});

test('Coursework uses only saved notes, keeps one deadline per unit and rolls back on Redo Day', async () => {
  const { lectureSession, average } = await server.ssrLoadModule('/src/game/lecture.ts');
  const { score, units, review, respond, due, notesFor, available, postWork } = await server.ssrLoadModule('/src/game/coursework.ts');
  const { CATALOG } = await server.ssrLoadModule('/src/content/courses.ts');
  const course = CATALOG.find(c => c.id === 'cs101');
  const { save, session, snapshotDayStart, redoDay } = state;
  const desk = {place:'Bobst', friends:['class-noor']};
  const room = {place:'classroom'};
  const before = save.friendship['class-noor'] ?? 0;
  save.day = 3;
  save.grades = {};
  save.coursework = {};
  session.clock = course.start;
  const lecture = lectureSession(course, true);
  lecture.play('notes', true);
  lecture.play('answer', true);
  lecture.play('answer', true);
  lecture.record();
  const unit = () => units(course).at(-1);
  assert.equal(due(unit(), 'homework'), 5);
  assert.equal(due(unit(), 'exam'), 10);
  assert.equal(available(unit(), 'exam', room), false);
  assert.equal(notesFor(course).length, 1);
  snapshotDayStart();
  review(course, unit(), 1, desk);
  review(course, unit(), 0, desk);
  review(course, unit(), 0, desk);
  assert.equal(session.clock, course.end + 5);
  for (const answer of ['steps', 'repeat', 'condition']) respond(course, unit(), 'homework', answer, desk);
  assert.equal(score(unit(), 'homework'), 100);
  assert.equal(average(course), 'A · 99%');
  redoDay();
  assert.deepEqual(unit().reviewed, []);
  assert.deepEqual(unit().homework, []);
  assert.equal(save.friendship['class-noor'], before + 1);
  save.day = 10;
  session.clock = course.start - 10;
  postWork(course);
  assert.equal(units(course).length, 1);
  assert.equal(score(unit(), 'homework'), 0);
  review(course, unit(), 0, desk);
  assert.equal(available(unit(), 'exam', room), false);
  session.clock = course.start;
  assert.equal(available(unit(), 'exam', desk), false);
  respond(course, unit(), 'exam', 'The total distance', room);
  assert.equal(unit().retry, 'The total distance');
  const time = session.clock;
  respond(course, unit(), 'exam', 'An ordered list of turns', room);
  assert.equal(session.clock, time + 10);
  respond(course, unit(), 'exam', 'A constant', room);
  respond(course, unit(), 'exam', 'age < 6', room);
  assert.equal(score(unit(), 'exam'), 67);
  assert.equal(average(course), 'D · 63%');
  assert.equal(available(unit(), 'exam', room), false);
  save.day++;
  postWork(course);
  assert.equal(units(course).length, 2);
  assert.equal(score(unit(), 'exam'), undefined);
});

test('Every Albert course has a complete homework set and a matching exam, including missed deadlines', async () => {
  const { CATALOG } = await server.ssrLoadModule('/src/content/courses.ts');
  const { newUnit, question, available, score } = await server.ssrLoadModule('/src/game/coursework.ts');
  const { save, session } = state;
  for (const course of CATALOG) {
    const unit = newUnit(2, course);
    assert.ok(course.days.includes('MTWRFSU'[(unit.slot.day - 1) % 7]));
    for (const kind of ['homework', 'exam']) for (let i = 0; i < 3; i++) {
      const q = question(course, unit, kind);
      assert.ok(q.choices.includes(q.answer));
      assert.equal(new Set(q.choices).size, kind === 'homework' ? 2 : 3);
      unit[kind].push(true);
    }
  }
  const unit = newUnit(2, CATALOG[0]);
  save.day = 8;
  session.clock = unit.slot.end - 1;
  assert.equal(available(unit, 'exam', {place:'classroom'}), false);
  assert.equal(score(unit, 'homework'), 0);
  assert.equal(score(unit, 'exam'), undefined);
  session.clock = unit.slot.end;
  assert.equal(score(unit, 'exam'), 0);
});

test('Study rooms have clear routes from the door and between all three seats at every table', async () => {
  const { studyLayout, entrance, approach, chair, distance } = await server.ssrLoadModule('/src/game/studyRoom.ts');
  for (const library of [false, true]) {
    const layout = studyLayout(library);
    assert.equal(layout.spots.length, 3);
    for (const spot of layout.spots) {
      assert.ok(!layout.free(spot));
      for (const side of [-1, 0, 1]) {
        const end = approach(spot, side);
        assert.ok(layout.free(end));
        assert.ok(!layout.free(chair(spot, side)));
        for (const start of [entrance, ...layout.spots.map(s => approach(s, side))]) {
          let p = start;
          for (const q of layout.route(start, end)) {
            const n = Math.ceil(distance(p,q) * 15);
            for (let i=1; i<=n; i++) {
              assert.ok(layout.free({x:p.x+(q.x-p.x)*i/n, z:p.z+(q.z-p.z)*i/n}), spot.name);
            }
            p = q;
          }
          assert.ok(distance(p,end)<.001, spot.name);
        }
      }
    }
  }
});

test('Home activities are reachable without a class and Noor earns friendship once per day', async () => {
  const { homeSpots, chatWithNoor } = await server.ssrLoadModule('/src/game/dorm.ts');
  const { studyLayout, entrance, distance } = await server.ssrLoadModule('/src/game/studyRoom.ts');
  const layout = studyLayout(false);
  for (const { target } of homeSpots) {
    assert.ok(layout.free(target));
    for (const start of [entrance, ...homeSpots.map(s => s.target)]) {
      const end = layout.route(start, target).at(-1) ?? start;
      assert.ok(distance(end, target) < .001);
    }
  }
  const before = state.save.friendship['class-noor'] ?? 0;
  assert.ok(chatWithNoor(0));
  assert.equal(chatWithNoor(1), false);
  assert.equal(stored.roommateChat.topic, 1);
  assert.equal(stored.friendship['class-noor'], before+1);
  state.advanceToNextDay();
  assert.ok(chatWithNoor(2));
  assert.equal(stored.friendship['class-noor'], before+2);
});

test('Sami’s first shift mixes all four platters and sauce requests', async () => {
  const { lunchOrders } = await server.ssrLoadModule('/src/game/lunchOrders.ts');
  const orders = lunchOrders();
  for (let round = 0; round < 2; round++) {
    const meals = Array.from({ length: 4 }, orders.firstShiftMeal);
    assert.deepEqual(meals.map(m => m.item).sort(), ['chicken', 'combo', 'falafel', 'lamb']);
    assert.deepEqual(meals.map(m => [m.white, m.hot]).sort(), [[0, 1], [1, 0], [1, 1], [2, 0]]);
  }
});

test('Friend orders start after the first shift and become more frequent', async () => {
  const { lunchOrders } = await server.ssrLoadModule('/src/game/lunchOrders.ts');
  for (let level = 0; level <= 4; level++) {
    const orders = lunchOrders(level);
    const pairs = Array.from({ length: 60 }, orders.forTwo).filter(Boolean);
    assert.equal(pairs.length, [0, 12, 15, 20, 30][level]);
  }
});

test('Sami mixes payment methods, early drinks and countable cash change', async () => {
  const { lunchOrders } = await server.ssrLoadModule('/src/game/lunchOrders.ts');
  const orders = lunchOrders();
  const drinks = Array.from({ length: 4 }, orders.drink);
  assert.equal(drinks.slice(0, 2).filter(d => d !== 'none').length, 1);
  assert.deepEqual(drinks.sort(), ['none', 'none', 'soda', 'water']);

  let lastChange = 0;
  for (const total of [850, 850, 975, 1025, 1225, 1600, 2000, 2350, 2350]) {
    const payments = Array.from({ length: 3 }, () => orders.payment(total));
    assert.ok(payments.includes('card') && payments.includes('venmo'));
    for (const paid of [payments.find(p => typeof p === 'number'), orders.payment(total, true)]) {
      const change = paid - total;
      assert.ok(change > 0 && change % 25 === 0);
      assert.notEqual(change, lastChange);
      assert.ok(Math.floor(change / 500) + Math.floor(change % 500 / 100) + change % 100 / 25 <= 14);
      lastChange = change;
    }
  }
});

test('packing changes wheel drift, high loads sway and a strap protects one bag',async()=>{
  const {drop,handling,rollCart,dislodged}=await server.ssrLoadModule('/src/game/trolley.ts');
  const stack=[];
  for(const [id,x] of [[0,4],[1,0],[2,0],[3,2],[5,4],[6,0]]) {
    const next=drop(stack,id,x,false);
    assert.ok(next);stack.push(next);
  }
  const loose=handling(stack,true),secured=handling(stack,true,6);
  assert.equal(dislodged(loose,0,true,false),6);
  assert.equal(dislodged(secured,0,true,false),undefined);
  assert.equal(dislodged(loose,8,true,true),undefined);
  assert.ok(secured.sway<loose.sway);
  const run=x=>{
    const wheels={x:50,velocity:0,tilt:0};
    const load=handling([drop([],0,x,false)],false);
    for(let i=0;i<60;i++)rollCart(wheels,load,0,false,1/60);
    return wheels;
  };
  assert.ok(run(0).x<run(2).x && run(2).x<run(4).x);
  assert.equal(run(2).x,50);
});

test('trolley steering accelerates evenly, reverses promptly and slows under braking', async () => {
  const { drop, handling, rollCart } = await server.ssrLoadModule('/src/game/trolley.ts');
  const load = handling([drop([], 0, 1, false)], true);
  const wheels = () => ({ x: 50, velocity: 0, tilt: 0 });
  function hold(cart, direction, duration, brake = false, fps = 60) {
    for (let i = 0; i < duration * fps; i++) rollCart(cart, load, direction, brake, 1 / fps);
  }
  for (const direction of [-1, 1]) {
    const cart = wheels();
    hold(cart, direction, .05);
    const initialSpeed = cart.velocity * direction;
    assert.ok(initialSpeed > 0);
    hold(cart, direction, .45);
    assert.ok(cart.velocity * direction > initialSpeed);
    assert.ok((cart.x - 50) * direction > 20);
    const slowFrames = wheels();
    hold(slowFrames, direction, .5, false, 30);
    assert.ok(Math.abs(slowFrames.x - cart.x) < 1e-8);

    const braking = { ...cart };
    hold(braking, direction, .1, true);
    assert.ok(Math.abs(braking.velocity) < Math.abs(cart.velocity) * .65);
    const beforeTurn = cart.x;
    hold(cart, -direction, .1);
    assert.ok(cart.velocity * direction < 0);
    assert.ok((cart.x - beforeTurn) * direction < 0);
    hold(cart, -direction, 2);
    assert.equal(cart.x, direction === 1 ? 10 : 90);
    assert.equal(cart.velocity, 0);
    hold(cart, direction, .1);
    assert.ok(cart.velocity * direction > 0);
  }
});
