import { classmates, instructor } from '../content/classroom';
import { studentHair, studentLook } from './studentHair';
import type { Activity } from '../game/lecture';
import { dressed } from '../world/outfit';
import { outfits } from '../content/dorm';
import { save, session } from '../game/state';
import type { Course } from '../content/courses';

export const deskX = (column: number) => 76 + 59 * column;
export const deskY = (row: number) => 150 + 82 * row;
export const width = 360, height = 346;
export type Walker = { x: number; y: number; direction: number; frame: number };

export function roomArt(canvas: HTMLCanvasElement, course: Course) {
  let g = canvas.getContext('2d')!;
  canvas.width = width * 2;
  canvas.height = height * 2;
  g.scale(2, 2);
  g.imageSmoothingEnabled = false;
  const ink = '#2e2a3a';
  const r = (x: number, y: number, w: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    r(x, y, w, h, ink); r(x+1, y+1, w-2, h-2, color);
  };
  const sprites = new Map<string, HTMLImageElement | HTMLCanvasElement>();
  const teacher = instructor(course).body;
  const assets = ['player_walk_2x', teacher];
  const ready = Promise.all(assets.map(async name => {
    const img = new Image();
    img.src = 'sprites/' + name + '.png';
    try { await img.decode(); sprites.set(name, name === 'player_walk_2x' ? dressed(img) : img); } catch { /* keep the seat usable */ }
  }));
  function wall(backgroundOnly = false, topic?: string) {
    r(0, 0, width, 90, '#f3d8a8');
    r(0, 0, width, 5, '#b97155');
    r(0, 6, width, 2, '#ffedc3');
    r(0, 67, width, 18, '#cf9067');
    r(0, 85, width, 5, '#67414a');
    r(0, 90, width, 256, '#dbab77');
    for (let y = 90; y < height; y += 12) {
      r(0,y,width,1,'#bd865f'); r(0,y+1,width,1,'#efc48a');
      for (let x = (y * 7) % 67; x < width; x += 67) {
        r(x,y,1,12,'#bf8b65'); r(x+5,y+5,16,1,'#e7b780'); r(x+25,y+9,9,1,'#d6a171');
      }
    }
    // Open doorway and the hall beyond.
    box(9, 12, 46, 80, '#90513e'); r(13,16,38,74,'#74546a');
    r(13,63,38,27,'#ac7973'); r(13,72,38,18,'#cda08b');
    r(16,28,25,25,'#372e46'); r(18,30,21,21,'#d9b697');
    r(20,31,8,13,'#f5e7b5'); r(30,36,7,11,'#cb8858');
    r(44,17,7,73,'#4a323c'); r(44,52,3,5,'#ffc35d');
    r(11,90,42,2,'#f6cc91');
    // Campus view and bands of sun across the floor.
    box(267, 12, 85, 61, '#89ccdf');
    r(272,25,23,4,'#fff3da'); r(279,22,11,4,'#fff3da');
    for (let i=0; i<5; i++) {
      const x = 269 + i*16, y = 33 + (i*11)%17;
      r(x,y,16,70-y,i%2 ? '#bf7563' : '#cd9677'); r(x,y,16,2,'#704e51');
      for (let k=y+5; k<63; k+=9) {
        r(x+3,k,4,6,'#625467'); r(x+10,k,4,6,'#625467');
      }
    }
    for (let x=269; x<343; x+=7) {
      r(x,57+(x%6),8,11,'#6d914d'); r(x,55+(x%6),6,5,'#a3bc60');
    }
    for (const x of [268,294,321,348]) r(x,13,3,59,'#634348');
    r(268,30,83,3,'#634348'); box(264,70,91,6,'#bb714b');
    for (let i=0;i<110;i++) for (let k=0;k<3;k++) r(276+k*27-Math.floor(i*.48),90+i,23,1,'#ffefb32e');
    // Chalkboard, tray and clock.
    box(66,14,163,60,'#9f6245'); box(70,18,155,52,'#235556');
    r(72,20,151,2,'#184345'); box(62,71,171,5,'#b57652');
    r(86,69,9,2,'#fff3d2'); r(196,67,14,4,'#573c45');
    g.textAlign = 'center'; g.fillStyle = '#fff6db'; g.font = 'bold 12px monospace';
    g.fillText(course.code.split('-').slice(0,2).join('-'),147,39,140);
    r(95,44,104,1,'#acd6bc');
    g.font = 'bold 9px monospace'; g.fillText(topic ?? course.title,147,58,143);
    g.fillStyle = ink; g.beginPath(); g.arc(247,28,12,0,Math.PI*2); g.fill();
    g.fillStyle = '#fff3d3'; g.beginPath(); g.arc(247,28,10,0,Math.PI*2); g.fill();
    for (const [minutes, length] of [[60, 8], [720, 6]]) {
      const angle = session.clock / minutes * Math.PI * 2;
      for (let n = 0; n <= length; n++) r(247 + Math.round(Math.sin(angle)*n), 28 - Math.round(Math.cos(angle)*n), 1, 1, ink);
    }
    if (backgroundOnly) return;
    const prof = sprites.get(teacher);
    if (prof) {
      const w = Math.round(60 * prof.width / prof.height);
      g.drawImage(prof,235-Math.round(w/2),49,w,60);
    }
    box(213,86,42,24,'#8b4c42'); box(210,83,48,7,'#c88655');
    box(228,92,13,14,'#6e368a'); r(234,95,2,6,'#fff1cb'); r(232,99,6,2,'#fff1cb');
    box(216,78,16,8,'#e6cab0'); r(217,79,14,2,'#fff6c5');
    // Potted plant near the window.
    box(330,80,15,16,'#bb6645'); box(328,79,19,5,'#ef9160');
    for (let i=0;i<5;i++) {
      const x=323+i*6, y=61+Math.abs(i-2)*4;
      box(x,y,7,79-y,'#4c884d'); r(x+1,y+1,2,6,'#b0c766');
    }
  }
  function player(w: Walker) {
    const img = sprites.get('player_walk_2x');
    if (!img) return;
    r(w.x-10,w.y-3,22,4,'#56354555');
    g.drawImage(img, w.frame*128, w.direction*128, 128,128, w.x-32,w.y-61,64,64);
  }
  // Desks face the north wall. Paint the writing surface first, then the
  // student's back and finally the chair rail nearest the camera.
  function classmate(index: number, x: number, y: number, modeled=false) {
    const sprite = classmates[index].sprite;
    const { shirt, hair, light, skin, curls, long } = studentLook(sprite);
    box(x-12,y-25,24,23,shirt);
    box(x-8,y-28,16,7,shirt);
    r(x-10,y-24,20,9,shirt);
    if (!modeled) for (const side of [-1,1]) {
      box(x+side*13-3,y-21,7,12,shirt);
      r(x+side*12-2,y-24,5,4,skin);
    }
    if (modeled) {
      r(x-11,y-20,3,16,'#fff5ce35');
      r(x+7,y-22,4,18,'#2e2a3a45');
      r(x-8,y-20,16,3,'#2e2a3a45');
    }
    r(x-4,y-33,8,8,skin);
    // Stepped silhouettes leave the ears and nape visible on short hair.
    for (let i=0; i<22; i++) {
      const radius = i<2 ? 6 : i<4 ? 9 : i<7 ? 11 : i<17 ? 12 : i<20 ? 10 : 7;
      const w = radius + (curls && i%5<3 ? 2 : 0);
      r(x-w,y-49+i,w*2,1,ink);
      if (i>0 && i<21) r(x-w+1,y-49+i,w*2-2,1,hair);
    }
    if (long) {
      for (let i=0;i<19;i++) {
        const w = 12 + (curls ? i%4 : 0) - (i>15 ? i-15 : 0);
        r(x-w,y-36+i,w*2,1,ink); r(x-w+1,y-36+i,w*2-2,1,hair);
      }
      for (const offset of [-9,-6,3,8]) r(x+offset,y-34,1,11-(offset+9)%5,light);
      if (sprite === 'portrait_ari') { box(x-5,y-33,10,12,hair); r(x-4,y-34,8,2,'#f5c676'); }
    } else {
      r(x-12,y-35,2,4,skin); r(x+10,y-35,2,4,skin);
      for (let i=-7;i<8;i+=3) r(x+i,y-31,2,3+(i+7)%4,hair);
    }
    r(x-7,y-45,9,2,light); r(x-10,y-42,4,3,light); r(x+3,y-44,3,1,light);
    g.save();
    g.translate(x,y-49);
    studentHair(g, sprite);
    g.restore();
  }
  function student(x: number, y: number, activity?: Activity, modeled=false) {
    const img = sprites.get('player_walk_2x');
    const asleep = activity === 'sleep';
    if (img && modeled) {
      // Leave the shoulder bag off at the desk. Keep the hoodie and its
      // original fabric shading, with the head leaning forward for sleep.
      g.drawImage(img,48,426,26,28,x-10,y-25,22,24);
      g.drawImage(img,43,384,42,43,x-13,y-(asleep?38:52),27,29);
    } else if (img) g.drawImage(img,0,384,128,88,x-37,y-(asleep ? 38 : 53),74,51);
    if (activity === 'answer') {
      box(x+4,y-22,11,7,outfits[save.outfit].top); box(x+9,y-44,7,28,outfits[save.outfit].top); box(x+8,y-51,9,10,'#e5ae84'); r(x+10,y-53,2,6,'#e5ae84');
    } else if (activity === 'text') {
      box(x+9,y-30,10,16,'#4d4256'); r(x+11,y-28,6,11,'#8ddef1'); r(x+12,y-26,4,2,'#fff');
    } else if (activity === 'notes') {
      box(x-20,y-26,8,6,'#e4ab82'); r(x-18,y-34,2,13,'#fbba36');
    } else if (asleep) {
      g.fillStyle = ink; g.font = 'bold 10px monospace'; g.fillText('zZ',x+11,y-43);
    }
  }
  function tile(w: number, h: number, draw: () => void) {
    const surface = document.createElement('canvas');
    surface.width = w*2;
    surface.height = h*2;
    const previous = g;
    g = surface.getContext('2d')!;
    g.scale(2,2);
    g.imageSmoothingEnabled = false;
    try { draw(); } finally { g = previous; }
    return surface;
  }
  const layers = {
    teacher,
    facade: (topic?: string) => tile(360, 90, () => wall(true, topic)),
    neighbor: (i: number) => tile(40, 52, () => classmate(i, 20, 51, true)),
    seated: (activity?: Activity) => tile(52, 58, () => student(26, 56, activity, true)),
    sprites,
  };
  function desk(row: number, col: number, seated: number, activity?: Activity) {
    const x = deskX(col), y = deskY(row);
    const chosen = seated === row*5+col;
    const occupied = chosen || col%2 === 0;
    r(x-18,y+12,47,9,'#81453655');
    for (const dx of [-21,17]) box(x+dx,y-15,5,30,'#68505a');
    box(x-24,y-31,48,22,'#ab6242'); r(x-23,y-30,46,16,'#efb873');
    r(x-22,y-30,44,2,'#ffda91'); r(x-22,y-13,44,2,'#c17b4c');
    if (occupied) {
      if (!chosen && (row+col)%3===0) {
        box(x-13,y-39,26,15,'#625d73'); r(x-11,y-37,22,11,'#a8d3df');
        box(x-13,y-25,26,7,'#93919b'); r(x-10,y-23,20,2,ink);
      } else {
        box(x-19,y-29,30,13,'#fffae1'); r(x-5,y-28,1,11,'#c4a092');
        for(let i=0;i<4;i++) r(x-17,y-27+i*2,10,1,'#99aecc');
        r(x+15,y-28,2,10,'#6a4e88');
      }
      if (!chosen) classmate(row*3+col/2,x,y);
      else {
        student(x, y, activity);
      }
    }
    for (const dx of [-12,9]) box(x+dx,y-7,4,25,'#59465b');
    box(x-15,y-13,30,15,chosen ? '#763c9d' : '#397383');
    r(x-13,y-12,26,3,chosen ? '#ca91f1' : '#80b5b5');
    r(x-10,y-6,20,2,chosen ? '#512962' : '#244654');
    box(x-1,y-11,2,2,ink);
  }
  function flat(walker?: Walker, seated = -1, activity?: Activity, topic?: string) {
    wall(false, topic);
    let drawn = false;
    for (let row=0;row<3;row++) {
      if (walker && !drawn && walker.y <= deskY(row)) { player(walker); drawn = true; }
      for (let col=0;col<5;col++) desk(row,col,seated,activity);
    }
    if (walker && !drawn) player(walker);
  }

  let view: ReturnType<typeof import('../world/three/ThreeClassroom').threeClassroom> | undefined;
  let disposed = false;
  let last: Parameters<typeof flat> = [];
  function fallback() {
    view?.dispose();
    view = undefined;
    canvas.hidden = false;
    flat(...last);
    align();
  }
  function align() {
    for (const button of canvas.parentElement?.querySelectorAll<HTMLElement>('[data-desk]') ?? []) {
      const index = Number(button.dataset.desk);
      const row = Math.floor(index / 5), col = index % 5;
      const [x,y] = view?.project(row, col) ?? [deskX(col)/width, (deskY(row)-15)/height];
      button.style.left = x*100 + '%';
      button.style.top = y*100 + '%';
    }
  }
  return {
    ready: ready.then(async () => {
      try {
        const { threeClassroom } = await import('../world/three/ThreeClassroom');
        if (disposed || !sprites.has('player_walk_2x')) return;
        view = threeClassroom(layers, fallback);
        canvas.after(view.canvas);
        canvas.hidden = true;
      } catch { fallback(); }
    }),
    align,
    paint(...args: Parameters<typeof flat>) {
      last = args;
      if (view) view.paint(...args);
      else flat(...args);
    },
    dispose() { disposed = true; view?.dispose(); },
  };
}
