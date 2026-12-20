export const duration = 45;
export const announcement = [
  [23.55, 'Good morning, ladies and gentlemen.'],
  [25.95, 'We’ve begun our descent into New York.'],
  [28.37, 'We’ll be arriving at John F. Kennedy International Airport shortly.'],
] as const;

// Schedule relative to film time so turning sound on halfway through a
// sentence picks up at the right syllable, even after pausing the tab.
export function score(ctx:AudioContext, time:number, voice:Promise<ArrayBuffer>) {
  const mix=ctx.createGain();
  const start=ctx.currentTime;
  mix.connect(ctx.destination);
  mix.gain.setValueAtTime(0,start);
  mix.gain.linearRampToValueAtTime(.42,start+Math.min(.35,(duration-time)/3));
  mix.gain.linearRampToValueAtTime(.42,start+Math.max((duration-time)/3,43.05-time));
  mix.gain.linearRampToValueAtTime(0,start+duration-time);
  const end=start+duration-time;
  const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
  const sources:AudioScheduledSourceNode[]=[];
  let stopped=false;

  // One continuous engine bed. Follow the cabin cut without ducking the
  // chime, music or announcement, even if sound is enabled during a fade.
  const engine=ctx.createGain();
  engine.connect(mix);
  const levels=[
    [0,1], [11.85,1], [12.45,.16], [38.2,.16], [39.6,.34], [41,.34], [44.12,0],
  ] as const;
  engine.gain.setValueAtTime(0,start);
  for(let i=1;i<levels.length;i++) {
    const [at,level]=levels[i];
    if(at<=time) continue;
    const [from,previous]=levels[i-1];
    if(time>=from) {
      const fraction=(time-from)/(at-from);
      engine.gain.setValueAtTime(previous+(level-previous)*fraction,start);
    }
    engine.gain.linearRampToValueAtTime(level,start+at-time);
  }

  function noise(from:number,to:number,hz:number,volume:number,output=mix) {
    if(time>=to) return;
    const wind=ctx.createBufferSource();
    wind.buffer=buffer;
    wind.loop=true;
    const filter=ctx.createBiquadFilter();
    filter.frequency.value=hz;
    const gain=ctx.createGain();
    gain.gain.value=volume;
    wind.connect(filter).connect(gain).connect(output);
    wind.start(start+Math.max(0,from-time));
    wind.stop(start+to-time);
    sources.push(wind);
  }
  noise(0,duration,190,.9,engine);
  noise(0,duration,480,.65,engine);
  // The overhead speaker opens just before the greeting. Leave the engine
  // audible through the pauses, with a little ventilation and PA hiss.
  if(time<32.15) {
    const cabin=ctx.createGain();
    cabin.connect(mix);
    const at=(t:number)=>start+Math.max(0,t-time);
    cabin.gain.setValueAtTime(0,at(23.38));
    cabin.gain.linearRampToValueAtTime(1,at(23.46));
    cabin.gain.setValueAtTime(1,at(32.02));
    cabin.gain.linearRampToValueAtTime(0,at(32.15));
    noise(23.38,32.15,920,.075,cabin);
    noise(23.38,32.15,3600,.032,cabin);
  }

  function tone(hz:number,volume:number,beat:number,decay:number,output=mix) {
    if(decay && beat<time) return;
    const o=ctx.createOscillator(), env=ctx.createGain();
    const at=start+Math.max(0,beat-time);
    o.frequency.value=hz;
    o.connect(env).connect(output);
    env.gain.setValueAtTime(0,at);
    env.gain.linearRampToValueAtTime(volume,at+.018);
    if(decay) env.gain.exponentialRampToValueAtTime(.0001,at+decay);
    o.start(at);
    o.stop(Math.min(end,at+(decay||duration)));
    sources.push(o);
  }
  for(const hz of [64,65,128,193]) tone(hz,.046,0,0,engine);
  for(const [beat,hz] of [
    [3.4,196],[3.55,293.66],[4.8,440],[6.24,493.88],[8.1,246.94],[8.22,369.99],
    [9.65,293.66],[12.6,220],[12.75,329.63],[15.6,493.88],[17.2,440],[18.75,293.66],
    [32.4,196],[32.6,293.66],[33.5,440],[34.7,493.88],[35.8,587.33],[37.2,659.25],
    [38.2,146.83],[38.4,293.66],[39,440],[39.65,196],[39.75,392],[39.85,493.88],[40,587.33],[41.5,293.66],
  ]) {
    for(const [multiple,gain,decay] of [[1,.21,5],[2.001,.054,2.4],[3.007,.029,1.1],[4.01,.012,.5]]) {
      tone(hz*multiple,gain,beat,decay);
    }
  }
  tone(784,.3,21.8,1.15);
  tone(1568,.055,21.8,.55);

  if(time<32) void voice.then(data=>ctx.decodeAudioData(data.slice(0))).then(decoded=>{
    if(stopped) return;
    const offset=time+ctx.currentTime-start-announcement[0][0];
    if(offset>=decoded.duration) return;
    const captain=ctx.createBufferSource();
    captain.buffer=decoded;
    // Small ceiling speaker heard from a seat several rows away.
    const speaker=ctx.createBiquadFilter();
    speaker.type='bandpass';
    speaker.frequency.value=920;
    speaker.Q.value=.78;
    const muffled=ctx.createBiquadFilter();
    muffled.type='lowpass';
    muffled.frequency.value=1850;
    muffled.Q.value=-3;
    const boost=ctx.createGain();
    boost.gain.value=1.65;
    captain.connect(speaker).connect(muffled).connect(boost).connect(mix);
    // Short reflections blend into consonants without repeating words.
    for(const [seconds,level] of [[.014,.34],[.031,.22],[.053,.12]]) {
      const delay=ctx.createDelay(.06), reflection=ctx.createGain();
      delay.delayTime.value=seconds;
      reflection.gain.value=level;
      boost.connect(delay).connect(reflection).connect(mix);
    }
    captain.start(ctx.currentTime+Math.max(0,-offset),Math.max(0,offset));
    sources.push(captain);
  }).catch(()=>{ /* The same announcement is always captioned. */ });
  return () => {
    stopped=true;
    for(const source of sources) source.stop();
    mix.disconnect();
  };
}
