import { ink, pixels } from './pixels';
import { claimBelt } from './claimBelt';

// The hall uses the same delivery chute, slope and moving plates as the
// playable close-up. The curved end hides the return below the island.
export function carousel(number:string) {
  const canvas=document.createElement('canvas');
  const track=claimBelt(canvas,number,true);
  track.resize(352);
  const ctx=canvas.getContext('2d')!;
  ctx.clearRect(0,0,352,160);
  const outline=new Path2D();
  outline.moveTo(41,0);outline.lineTo(337,0);
  outline.lineTo(337,54);outline.lineTo(351,82);
  outline.arcTo(351,154,318,154,31);
  outline.lineTo(52,154);
  outline.bezierCurveTo(-14,154,-14,59,41,54);
  outline.closePath();
  ctx.clip(outline);
  const rim=new Path2D();
  rim.moveTo(337,54);rim.lineTo(351,82);
  rim.arcTo(351,154,318,154,31);
  rim.lineTo(52,154);rim.bezierCurveTo(-14,154,-14,59,41,54);
  const cases=[
    ['#83baa8','#376364'],['#d78774','#884454'],['#98a0ce','#505479'],
    ['#e7bf87','#945f49'],['#e692ae','#a24c67'],['#d0ced0','#75788d'],
  ].map(([color,trim],i)=>checkedBag(color,trim,i===5,i===3));
  function draw(t:number) {
    const travel=t/3+Number(number)*1.37;
    track.draw(travel);
    let lift=0;
    for(const [j,image] of cases.entries()) {
      const d=(travel+j)%cases.length;
      if(d>3.4)continue;
      if(d<.7)lift=Math.sin(d/.7*Math.PI);
      track.place(image,d,j%2?.85:.7,j%2?4:-5);
    }
    track.curtain(lift);
    ctx.strokeStyle=ink;ctx.lineWidth=6;ctx.stroke(rim);
  }
  draw(0);
  return {canvas,draw};
}

// The checked bags sit broad-side down on the rubber slats.
export function checkedBag(color:string,trim:string,ribbon:boolean,trunk:boolean) {
  const canvas=document.createElement('canvas');
  canvas.width=76;canvas.height=52;
  const {rect,round,poly}=pixels(canvas.getContext('2d')!);
  round('#241b3866',2,40,73,11,5);
  for(const y of [13,37]) {
    round(ink,1,y,8,7,3);rect('#888092',2,y+1,3,3);
  }
  round(ink,5,6,66,41,6);
  round(trim,7,8,62,37,5);
  round(color,7,8,59,24,4);
  rect('#fff5d7bb',11,9,52,2);
  if(!trunk) for(let x=14;x<64;x+=7) {
    rect(trim,x,13,2,16);rect('#fffade77',x-1,13,1,16);
  }
  rect(ink,6,34,64,2);
  for(const x of [15,55]) {
    if(trunk) {rect(trim,x-1,8,7,37);rect('#815044',x+1,8,2,37);}
    rect(ink,x-1,31,8,9);rect('#ffca77',x+1,32,4,6);
  }
  round(ink,28,35,20,8,2);rect('#c49163',31,37,14,3);
  // Paper airline tag tucked through the handle.
  poly(ink,30,38,37,37,41,48,33,50);
  poly('#fff8dc',31,39,36,38,40,47,34,49);
  for(let y=42;y<=46;y+=2)rect('#55455c',34,y,4,1);
  if(ribbon) {
    rect('#b3224d',44,8,5,37);rect('#ff5264',45,8,3,37);
    poly('#942044',36,6,47,10,57,4,58,16,51,15,57,25,52,23,49,26,46,16,37,23,39,16,34,16);
    poly('#ff5164',37,7,47,12,55,6,56,14,49,13,54,22,50,21,46,14,39,19,42,13,36,14);
    rect('#ffb090',45,10,4,4);
    rect('#643e82',18,16,17,10);rect('#fff9df',20,18,12,2);rect('#fff9df',20,22,7,1);
  }
  return canvas;
}
