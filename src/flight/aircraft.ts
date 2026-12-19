import { pixels } from './pixels';

// Cache the antialiased aircraft separately from the pixel-art scenery.
export function aircraft() {
  const sprite = document.createElement('canvas');
  sprite.width = 240;
  sprite.height = 112;
  const c = sprite.getContext('2d')!;
  const ink = '#2e2a3a', gold = '#ffd79d', white = '#fff3cc', violet = '#583580';
  const metal = '#b9aec7', shade = '#756987', silver = '#e6ced0';
  const { rect } = pixels(c);
  function poly(color: string, ...points: number[]) {
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i=2; i<points.length; i+=2) c.lineTo(points[i], points[i+1]);
    c.fillStyle = color;
    c.fill();
  }
  // Far wing, stabilizer and fin.
  poly(ink,104,47,60,16,57,9,62,10,71,15,155,45);
  poly(metal,106,46,62,17,60,12,70,16,150,45);
  poly(white,65,15,71,16,148,44,141,43);
  poly(ink,36,46,11,32,20,31,59,44);
  poly(white,37,45,16,33,20,32,55,44);
  poly(ink,27,48,12,6,26,7,62,43,75,49);
  poly(violet,28,47,14,7,25,8,61,44,69,47);
  poly('#885798',15,8,25,8,58,42,45,37);
  poly(gold,23,18,29,22,37,21,30,26,29,31);
  poly(gold,26,41,54,38,62,44,28,46);
  // Cabin tube and flight deck.
  poly(ink,7,48,27,43,62,40,196,40,207,42,214,46,221,52,233,57,236,61,234,65,223,69,204,71,69,71,47,67,25,58,7,52);
  poly(silver,9,49,28,44,63,41,196,41,207,43,214,47,220,53,232,58,235,61,233,64,222,68,203,70,70,70,47,66,25,57,9,51);
  poly(white,10,49,30,44,63,41,196,41,208,44,215,48,220,53,231,58,226,58,196,51,53,51,12,52);
  poly(metal,30,58,194,59,233,62,224,67,208,70,69,70,48,66);
  poly(shade,43,63,78,66,213,67,229,65,220,68,205,70,69,70,49,66);
  poly(violet,31,55,166,58,203,58,199,60,62,60,42,58);
  poly(ink,200,48,213,48,219,53,209,53,201,51);
  rect(gold,208,48,1,5);
  for(let x=52;x<196;x+=4) {
    if ([64,108,152,192].includes(x)) {
      rect(shade,x-1,48,5,12); rect(silver,x,49,3,10); rect(ink,x+1,51,1,2);
    } else {
      rect(ink,x,52,2,3); rect('#a48096',x,52,1,1);
    }
  }
  poly(ink,52,55,10,68,2,67,29,52);
  poly(metal,48,55,10,67,6,66,30,53);
  poly(white,45,54,9,65,30,53);
  // Near wing and downturned trailing edge.
  poly(ink,101,58,153,59,141,65,51,104,39,105,38,94,43,99,90,63);
  poly(metal,102,59,149,60,139,65,50,103,40,104,39,98,43,100,91,64);
  poly(shade,103,62,118,63,48,102,62,91);
  poly(white,48,102,138,62,149,60,138,65,52,103);
  poly(violet,39,96,45,100,55,99,49,103,40,104);
  for(const x of [80,99,118]) {
    const y=103-Math.floor((x-51)*.44);
    poly(shade,x,y,x-7,y+1,x-9,y+3,x-4,y+3);
  }
  // Engine nacelle, intake and fan hub.
  poly(ink,121,68,136,64,151,64,156,68,157,79,153,85,137,86,128,84,122,80,116,79,116,71);
  poly(shade,117,72,137,66,151,66,152,84,137,85,128,83,122,79,117,78);
  poly(violet,123,70,136,65,151,65,150,81,128,81,123,78);
  poly('#ab779e',124,70,135,66,151,66,149,72,124,73);
  poly(white,125,69,136,65,151,65,149,68);
  poly(silver,147,66,152,66,155,69,156,78,153,84,148,84,145,80,144,71);
  poly(ink,148,68,152,68,154,71,155,78,152,82,149,82,146,79,146,72);
  rect(metal,151,74,2,3);
  return sprite;
}
