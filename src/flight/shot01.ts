import { currentLanguage, localize } from '../ui/language';
import { aircraft } from './aircraft';
import { atmosphere } from './sky';
import { arrival } from './arrival';
import { loadPlate } from './suite';
import { score, duration as sourceDuration, announcement } from './sound';

// Keep the original flyby [0, 12) and window through landing [29, 45).
// Bring the existing PA in over the jet, before cutting to the window.
const windowCut = 12;
const removed = 29 - windowCut;
const duration = sourceDuration - removed;
const audioCut = 6.4;
const audioTime = (elapsed: number) => elapsed < audioCut ? elapsed : elapsed + removed;

const inGame = window.parent !== window && new URLSearchParams(location.search).has('opening');
function notifyGame(event: 'flight-ready' | 'flight-ended' | 'flight-error') {
  if (inGame) window.parent.postMessage(event, location.origin);
}

const canvas=document.querySelector('canvas')!;
const c=canvas.getContext('2d',{alpha:false})!;
const sound=document.querySelector('button')!;
const scale=2;
const plane=aircraft(scale);
const caption=document.querySelector('figcaption')!;
// The film runs in a separate document and reads the same saved language.
document.documentElement.lang = currentLanguage();
document.title = localize(document.title);
caption.textContent = localize(caption.textContent ?? '');
for (const node of [canvas, sound]) node.setAttribute('aria-label', localize(node.getAttribute('aria-label')!));
const subtitles = announcement.map(([at, text]) => ({ at, text: localize(text) }));
const voice=fetch('./audio/captain.wav').then(r=>r.arrayBuffer()).catch(()=>new ArrayBuffer(0));
let descend:ReturnType<typeof arrival>;
let sky:ReturnType<typeof atmosphere>;
let time=0, frame=0, last=0;
let audio:AudioContext|undefined;
let disconnect:(()=>void)|undefined;
let audible=false;

let baseWidth=0, baseHeight=0;
function draw(t:number) {
  const at = audioTime(t);
  const line = at < 32.05 ? subtitles.filter(cue => at >= cue.at).at(-1)?.text : undefined;
  if (t < duration && caption.textContent !== (line ?? '')) caption.textContent = line ?? '';
  if (t >= windowCut) {
    const source = t + removed;
    const label = localize(source < 34 ? 'Looking out the window' : 'New York at sunrise');
    if (t < duration && canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label', label);
    descend(c, source);
    return;
  }
  const w=baseWidth, h=baseHeight;
  c.save();
  c.scale(scale,scale);
  sky.draw(c,t);
  // Start tracking as the plane enters, matching most of its speed by 7 s.
  const u=Math.max(0,t-2.85);
  const travel=u<4.5 ? u-u*u/9 : 2.25;
  const x=-240+(w*.44+110)*travel/2.25+u*w*.018;
  const y=h*.48-56-1.8*u+Math.sin(u*1.3)*1.5;
  c.drawImage(plane,x,y,240,112);
  // Carry the gold reflection from the exterior into the window insert.
  if (t>4 && t<7.5) {
    const amount=Math.sin((t-4)*Math.PI/3.5);
    c.fillStyle=`rgba(255,197,110,${.25*amount})`;
    c.fillRect(x+57,y+43,137,3);
  }
  if (t%1.6<.13) {
    c.fillStyle='#ff5d5980';
    c.fillRect(x+36,y+94,6,5);
    c.fillStyle='#fff3cc';
    c.fillRect(x+38,y+96,2,2);
  }
  sky.pass(c,t);
  if(t<2) {
    c.fillStyle='rgba(8,8,20,'+(1-t*t*(3-t)/4)+')';
    c.fillRect(0,0,w,h);
  }
  c.restore();
}
function resize() {
  const aspect=canvas.clientWidth/canvas.clientHeight;
  baseWidth=Math.round(Math.max(360,Math.min(1100,360*aspect)));
  baseHeight=Math.round(baseWidth/aspect);
  canvas.width=baseWidth*scale;
  canvas.height=baseHeight*scale;
  c.imageSmoothingQuality='high';
  sky=atmosphere(baseWidth,baseHeight,undefined,scale);
  draw(time);
}
function tick(now:number) {
  const previous = time;
  if(last) time=Math.min(duration,time+(now-last)/1000);
  if (previous < audioCut && time >= audioCut && audible && audio && time < duration) {
    disconnect?.();
    disconnect = score(audio, audioTime(time), voice);
  }
  last=now;
  draw(time);
  if(time<duration) frame=requestAnimationFrame(tick);
  else {
    if (inGame) { notifyGame('flight-ended'); return; }
    caption.textContent=localize('Tap to replay');
    sound.hidden=true;
    canvas.setAttribute('aria-label',localize('Replay flight'));
    canvas.style.cursor='pointer';
    disconnect?.();
    void audio?.close();
    audio=undefined;
  }
}
async function enable() {
  if(!window.AudioContext) return;
  audio??=new AudioContext();
  await audio.resume();
  if(time>=duration || document.hidden) return;
  audible=true;
  sound.setAttribute('aria-pressed','true');
  disconnect?.();
  disconnect=score(audio,audioTime(time),voice);
}
function play() {
  caption.textContent='';
  last=time=0;
  canvas.style.cursor='default';
  canvas.setAttribute('aria-label',localize('Above the clouds'));
  sound.hidden=!window.AudioContext;
  if(audible) void enable();
  frame=requestAnimationFrame(tick);
}
sound.onclick=()=>{
  if(audible) {
    audible=false;
    disconnect?.();
    sound.setAttribute('aria-pressed','false');
  } else void enable();
};
function activate() {
  if(!descend) return;
  if(time>=duration) play();
  else if(!audible) void enable();
}
canvas.onclick=activate;
window.addEventListener('keydown',e=>{
  if(inGame && e.key==='Escape' && !e.repeat) notifyGame('flight-ended');
  if(e.target!==sound && !e.repeat && ['Space','Enter'].includes(e.code)) activate();
});
document.addEventListener('visibilitychange',()=>{
  if(time>=duration || !descend) return;
  if(document.hidden) {
    cancelAnimationFrame(frame);
    void audio?.suspend();
  } else {
    last=0;
    if(audible) void audio?.resume();
    frame=requestAnimationFrame(tick);
  }
});
Promise.all([loadPlate('window'),loadPlate('queens',false)]).then(([windowView,city])=>{
  descend=arrival(windowView,city,plane);
  window.addEventListener('resize',resize);
  resize();
  play();
  notifyGame('flight-ready');
}).catch(()=>{
  if (inGame) { notifyGame('flight-error'); return; }
  caption.textContent=localize('Could not load the flight. Tap to retry.');
  canvas.onclick=()=>location.reload();
});
