import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { preview } from 'vite';

let server, browser;
before(async()=>{
  server=await preview({base:'/nyusim/',preview:{host:'127.0.0.1',port:0,open:false}});
  browser=await chromium.launch({channel:existsSync(chromium.executablePath())?undefined:'chrome'});
});
after(async()=>{await browser?.close();await server?.close();});

async function play(t,day,width=390,height=844){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true});
  const errors=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    if(!localStorage.getItem('nyusim.save.v1'))localStorage.setItem('nyusim.save.v1','{"money":77,"day":6}');
  });
  t.after(async()=>{
    assert.equal(await page.evaluate(()=>localStorage.getItem('nyusim.save.v1')),'{"money":77,"day":6}');
    await page.close();assert.deepEqual(errors,[]);
  });
  await page.goto(server.resolvedUrls.local[0]+'?week='+day);
  await page.locator('#loading.ready').waitFor({state:'attached'});
  return page;
}
const button=(p,name)=>p.getByRole('button',{name,exact:typeof name==='string'});
const data=p=>p.evaluate(()=>window.__game.scene.keys.world.saveData);
async function sleep(p,day){
  await p.locator('.pause-btn').tap();
  await p.getByText('Start Day '+day,{exact:false}).tap();
  await p.getByText('Sleep until 8 AM · Day '+day).tap();
  await p.waitForFunction(d=>window.__game.scene.keys.world.saveData.day===d,day);
}
async function travel(p,pin){
  await p.locator('.story-chip').tap();
  await p.locator('.wm-pin[aria-label="'+pin+'"]').tap();
  await p.getByText('Citi Bike',{exact:true}).tap();
}
test('write a melody, sleep, choose a tempo and keep both on reload',async t=>{
  const p=await play(t,4);
  await button(p,'Later').tap();
  await p.locator('.story-chip').tap();
  await button(p,'Play A').tap();await button(p,'Start again').tap();
  for(const key of ['E','D','G','C'])await button(p,'Play '+key).tap();
  await button(p,'Keep the melody').tap();
  await button(p,'Back to the Square').tap();
  await sleep(p,5);
  await travel(p,'Chess corner');
  await button(p,'Slow and easy').tap();
  await button(p,'Back to the Square').tap();
  await p.reload();await p.locator('#loading.ready').waitFor({state:'attached'});
  const {week}=await data(p);
  assert.deepEqual(week.tune,[2,1,3,0]);assert.equal(week.choices[5],1);
});
test('play the concert, postpone the call, then call back and keep the wallet intact',async t=>{
  const p=await play(t,9,844,390);
  await button(p,'Play the concert').tap();await button(p,'Play G').tap();
  await button(p,'Back to the Square').tap();
  await sleep(p,10);
  await button(p,'Close phone').tap();
  await p.locator('.phone-btn').tap();
  await button(p,/Call home/).tap();
  await button(p,'Answer').tap();
  await p.locator('.call-photo').waitFor();
  await button(p,/What happened/).tap();
  await button(p,/How long/).tap();
  await button(p,'End call').tap();
  await p.reload();await p.locator('#loading.ready').waitFor({state:'attached'});
  const {week,money}=await data(p);
  assert.equal(week.call,'plan');assert.equal(money,20040);
  assert.equal(await p.locator('.home-ringing').count(),0);
});

test('a whole week carries a custom arrangement from first rehearsal to the Arch',async t=>{
  const p=await play(t,2,1100,740);
  const choose=async label=>{
    await button(p,label).click();
    await button(p,'Back to the Square').click();
  };
  await choose('Help behind the scenes');
  await sleep(p,3);
  await travel(p,'Arch · Look-alikes');
  await choose('Under the Arch');
  await sleep(p,4);
  await travel(p,'Fountain · Piano');
  for(const key of ['G','A','E','C'])await button(p,'Play '+key).click();
  await choose('Keep the melody');
  await sleep(p,5);
  await travel(p,'Chess corner');
  await choose('Quick and bright');
  await sleep(p,6);
  await travel(p,'Bobst');
  await choose('Open jam');
  await sleep(p,7);
  await travel(p,"Sami's cart");
  await choose('Invite Maya to play');
  await sleep(p,8);
  await choose('Promise a recording');
  await sleep(p,9);
  await travel(p,'Arch · Look-alikes');
  await p.locator('.show-arch').waitFor();
  assert.equal(await p.locator('.show-guest').count(),2);
  assert.deepEqual(await p.locator('.show-score b').allTextContents(),['G','A','E','C']);
  await choose('Play the concert');
  await sleep(p,10);
  await button(p,'Answer').click();
  await p.getByText(/playing your song/).waitFor();
  await button(p,/What happened/).click();
  await button(p,'Should I come home?').click();
  await button(p,'End call').click();
  assert.equal((await data(p)).week.call,'stay');
});

for(const [route,reply,pin,confirm] of [
  ['prints','Pay $48','Arch · Look-alikes','Put it on top'],
  ['share','Tell June about home','Bobst','Fold the cover'],
  ['digital','Suggest a shared album','Fountain · Piano','Set album cover'],
])test('after the call · '+route,async t=>{
  const p=await play(t,11);
  await button(p,'Review print order').tap();
  await button(p,'Go back').tap();
  assert.equal((await data(p)).money,20040);
  if(route==='prints')await button(p,'Review print order').tap();
  await button(p,reply).tap();
  await button(p,'Put phone away').tap();
  assert.equal((await data(p)).money,route==='prints'?19992:20040);
  await sleep(p,12);
  if(!await p.locator('.print-pair').count())await travel(p,pin);
  await button(p,'You & June').tap();
  await button(p,'The Square').tap();
  await button(p,confirm).tap();
  await p.reload();await p.locator('#loading.ready').waitFor({state:'attached'});
  assert.deepEqual((await data(p)).week.prints,{route,day:11,photo:'wide',photoDay:12});
});

test('frame a campus photo, retake it and collect the fee once on publication',async t=>{
  const p=await play(t,13);
  if(!await p.locator('.desk').count())await travel(p,'Fountain · Piano');
  await button(p,'Pick up camera').tap();
  const dial=p.getByRole('slider',{name:'Pan camera'});
  await dial.press('Home');
  await button(p,'Take photo').tap();
  await p.getByText('One more game before class').waitFor();
  await button(p,'Retake').tap();
  await dial.press('End');
  await button(p,'Take photo').tap();
  await button(p,'Send to editor').tap();
  await button(p,'Back to the Square').tap();
  assert.equal((await data(p)).week.prints.pan,100);
  assert.equal((await data(p)).money,20040);
  await sleep(p,14);
  const before=(await data(p)).money;
  await travel(p,'Bobst');
  await p.getByText('The first song of the day').waitFor();
  const wallet=(await data(p)).money;
  assert.ok(wallet<=before);
  await button(p,'Send home').tap();
  await p.getByText(/picked the camera twice/).waitFor();
  await button(p,'Back to the Square').tap();
  await p.reload();await p.locator('#loading.ready').waitFor({state:'attached'});
  assert.equal((await data(p)).money,wallet+65);
  assert.equal((await data(p)).week.prints.sentTo,'home');
  await p.locator('.phone-btn').tap();await button(p,/Polaroids/).tap();
  await p.locator('.album .desk-issue').waitFor();
  assert.equal(await p.locator('.album .desk-strip').evaluate(s=>s.style.left),'-200%');
});

test('drag the camera and leave a draft without sending or earning money',async t=>{
  const p=await play(t,13,844,390);
  await button(p,'Pick up camera').tap();
  const box=await p.locator('.desk-finder').boundingBox();
  const y=box.y+box.height/2;
  await p.mouse.move(box.x+3,y);
  await p.mouse.down();await p.mouse.move(box.x+box.width-3,y,{steps:8});await p.mouse.up();
  await button(p,'Take photo').tap();
  await p.getByText('An audience of three').waitFor();
  await button(p,'Later').tap();
  assert.equal((await data(p)).week.prints.submitted,undefined);
  assert.equal((await data(p)).money,20040);
  await p.locator('.story-chip').tap();
  await button(p,'Pick up camera').waitFor();
});

for(const early of ['june','photo'])for(const late of ['home','copy']){
  test('two open slots · '+early+' then '+late,async t=>{
    const p=await play(t,15,...(early==='june'?[390,844]:[844,390]));
    const choice=key=>p.locator('.booking.'+key);
    await choice('photo').tap();
    assert.equal(await button(p,'Confirm plans').isDisabled(),true);
    await choice('copy').tap();
    await p.getByText(/Shift pay.*80/).waitFor();
    await choice(early).tap();await choice(late).tap();
    const firstPay=early==='june'?0:35,lastPay=late==='home'?0:45;
    await p.getByText(new RegExp('Shift pay.*\\$'+(firstPay+lastPay)+'$')).waitFor();
    const start=(await data(p)).money;
    await button(p,'Confirm plans').tap();
    assert.equal((await data(p)).money,start);
    await sleep(p,16);
    await travel(p,early==='june'?'Arch · Look-alikes':'Bobst');
    const first=button(p,early==='june'?'Arch mic':'You & June');
    await first.waitFor();
    const before=(await data(p)).money;
    if(early==='june'){
      assert.equal(await button(p,'Send take').isDisabled(),true);
      await button(p,'Close mic').tap();
    }
    await first.tap();
    if(early==='june')await button(p,'Send take').tap();
    await button(p,'Back to the Square').tap();
    assert.equal((await data(p)).money,before+firstPay);
    if(early!=='photo'||late!=='copy'){
      await p.reload();await p.locator('#loading.ready').waitFor({state:'attached'});
    }
    assert.equal((await data(p)).week.prints.firstChoice,early==='june'?0:1);
    if(early!=='photo'||late!=='copy')await travel(p,late==='home'?'Goddard Hall':'Bobst');
    const last=button(p,late==='home'?'Talk about tuition':'Between classes');
    await last.waitFor();
    const balance=(await data(p)).money;
    await last.tap();await button(p,'Back to the Square').tap();
    await p.reload();await p.locator('#loading.ready').waitFor({state:'attached'});
    const saved=await data(p);
    assert.equal(saved.money,balance+lastPay);
    assert.equal(saved.week.prints.lastChoice,1);
    assert.equal(await p.locator('.evening').count(),0);
    if(firstPay+lastPay){
      await p.locator('.phone-btn').tap();await button(p,/Polaroids/).tap();
      await p.locator('.album .weekend-proof').waitFor();
      if(late==='copy')assert.equal(await p.locator('.weekend-proof b').textContent(),'Between classes');
    }
  });
}

test('the first copy changes tomorrow’s invitation and an unfinished plan can be reopened',async t=>{
  const p=await play(t,14,1200,800);
  await travel(p,'Bobst');
  await button(p,'Keep it').click();
  await button(p,'Back to the Square').click();
  await sleep(p,15);
  await travel(p,'Fountain · Piano');
  await p.getByText(/still folded in your pocket/).waitFor();
  await p.locator('.booking.photo').click();
  await button(p,'Later').click();
  assert.equal((await data(p)).week.prints.planned,undefined);
  await p.locator('.story-chip').click();
  assert.equal(await button(p,'Confirm plans').isDisabled(),true);
});

for(const [item,memory,title,edition] of [
  ['Order book','book','In the margins','family'],
  ['Brass key','key','The last to leave','paper'],
])test('old office · '+edition,async t=>{
  const p=await play(t,17,...(edition==='family'?[390,844]:[844,390]));
  await button(p,'Red chair').tap();
  await button(p,'Later').tap();
  assert.equal((await data(p)).week.prints.memory,undefined);
  await p.locator('.story-chip').tap();
  await button(p,'Red chair').tap();await button(p,item).tap();
  await button(p,'Ask Dad').tap();await button(p,'Back to the Square').tap();
  assert.equal((await data(p)).week.prints.memory,memory);
  await sleep(p,18);
  await travel(p,'Bobst');
  await p.getByText(title,{exact:true}).waitFor();
  const wallet=(await data(p)).money;
  await button(p,'Try newspaper').tap();
  assert.equal(await p.locator('.keepsake-page .desk-strip').count(),1);
  assert.equal((await data(p)).money,wallet);
  if(edition==='family')await button(p,'Try family copy').tap();
  await button(p,edition==='family'?'Send to family':'Publish · +$90').tap();
  await button(p,'Back to the Square').tap();
  await p.reload();await p.locator('#loading.ready').waitFor({state:'attached'});
  const saved=await data(p);
  assert.equal(saved.money,wallet+(edition==='family'?0:90));
  assert.equal(saved.week.prints.edition,edition);
  assert.equal(await p.locator('.keepsake').count(),0);
  await p.locator('.phone-btn').tap();await button(p,/Polaroids/).tap();
  await p.locator('.album .keepsake-page.'+edition).getByText(title).waitFor();
});

test('the red chair follows the tuition call into a private family keepsake',async t=>{
  const p=await play(t,16,1180,760);
  await travel(p,'Arch · Look-alikes');
  await button(p,'Close mic').click();await button(p,'Send take').click();
  await button(p,'Back to the Square').click();
  await travel(p,'Goddard Hall');
  await button(p,'Talk about tuition').click();
  await button(p,'Back to the Square').click();
  await sleep(p,17);
  await travel(p,'Fountain · Piano');
  await p.getByText(/Mom’s tuition notes/).waitFor();
  await button(p,'Red chair').click();await button(p,'Ask Dad').click();
  await p.getByText(/done their homework/).waitFor();
  await button(p,'Back to the Square').click();
  await sleep(p,18);
  await travel(p,'Bobst');
  await p.getByText('A seat at the table').waitFor();
  await button(p,'Try newspaper').click();await button(p,'Later').click();
  assert.equal((await data(p)).week.prints.edition,undefined);
  await p.locator('.story-chip').click();
  await button(p,'Send to family').click();
  await p.getByText(/Still your seat/).waitFor();
});

async function visit(p,id) {
  await p.evaluate(id=>{
    const world=window.__game.scene.keys.world;
    world.nearest=world.npcs.find(n=>n.def.id===id);
    world.interact();
  },id);
  await p.locator('.dialogue:not(.hidden)').waitFor();
  await p.locator('.dialogue:not(.hidden)').click({position:{x:12,y:12}});
}

test('park encounters overlap, remember a painting and introduce other people tomorrow',async t=>{
  const p=await play(t,19);
  await visit(p,'hazel');
  await button(p,/Borrow a brush/).tap();
  await button(p,'Poppy').tap();
  const art=p.locator('.park-paint');
  await art.tap();
  await button(p,'Undo').tap();
  assert.ok(await button(p,'Sign & keep').isDisabled());
  await art.tap();
  await button(p,'Sign & keep').tap();
  await button(p,'Back to the park').tap();
  const image=(await data(p)).park.art;
  assert.match(image,/^data:image\/png/);
  await visit(p,'vee');
  await button(p,/Move the pieces/).tap();
  await button(p,/Piano · 2h/).tap();
  assert.ok(await button(p,'Dispatch').isDisabled());
  await button(p,/Piano · 2h/).tap();
  for(const label of [/Flowers ·/,/Ice ·/,/Key ·/,/Piano ·/])await button(p,label).tap();
  await button(p,'Dispatch').tap();
  await button(p,'Back to the park').tap();
  assert.equal((await data(p)).park.pitch,19);
  await sleep(p,20);
  await p.reload();
  await p.locator('#loading.ready').waitFor({state:'attached'});
  await visit(p,'prof');
  await button(p,'Working out the route').tap();
  await button(p,/Continue/).tap();
  await visit(p,'tourist');
  await button(p,/On loan/).tap();
  await button(p,/Continue/).tap();
  const s=(await data(p)).park;
  assert.equal(s.art,image);
  assert.match(s.exhibit,/On loan/);
  assert.equal(s.interview,'Working out the route');
});

test('Ari offers a prototype after a rescue and overlapping claims block the trial',async t=>{
  const p=await play(t,19);
  await p.evaluate(()=>{window.__game.scene.keys.world.saveData.squirrel.heistWins=1;});
  await visit(p,'ari');
  await button(p,/paper prototype/).tap();
  await button(p,'Color').tap();
  await button(p,'Sticker').tap();
  assert.ok(await button(p,'Test matches').isDisabled());
  await button(p,'Color').tap();
  await button(p,'Found near').tap();
  await button(p,'Test matches').tap();
  await button(p,'Back to the park').tap();
  assert.equal((await data(p)).park.trial,19);
});
