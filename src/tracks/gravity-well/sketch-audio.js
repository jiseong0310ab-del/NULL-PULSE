// Original synthesized score for the isolated RE:MASTER experiment. No external audio assets.
import { SPB } from './sketch-score.js';
const hz=m=>440*2**((m-69)/12);
export function scheduleGravitySketch(ctx, destination, start, events) {
  const bus=ctx.createGain(); bus.gain.value=.48; bus.connect(destination);
  const sources=[];
  function voice(t,d,f,end,g,type='sine',attack=.008) {
    const o=ctx.createOscillator(), a=ctx.createGain();
    o.type=type; o.frequency.setValueAtTime(f,t);
    o.frequency.exponentialRampToValueAtTime(Math.max(15,end),t+d);
    a.gain.setValueAtTime(.0001,t);
    a.gain.exponentialRampToValueAtTime(Math.max(.0002,g),t+Math.min(attack,d*.4));
    a.gain.exponentialRampToValueAtTime(.0001,t+d);
    o.connect(a); a.connect(bus); o.start(t); o.stop(t+d+.01);
    o.onended=()=>{o.disconnect();a.disconnect();}; sources.push(o);
  }
  // Reproducible filtered impact texture, entirely generated here.
  const noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.23),ctx.sampleRate);
  let seed=81209; const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++){seed=(seed*16807)%2147483647;data[i]=(seed/1073741823.5-1)*Math.exp(-i/(ctx.sampleRate*.047));}
  function strike(t,g,f){
    const src=ctx.createBufferSource(), filt=ctx.createBiquadFilter(), a=ctx.createGain();
    src.buffer=noise;filt.type='bandpass';filt.frequency.value=f;filt.Q.value=.85;
    a.gain.value=g;src.connect(filt);filt.connect(a);a.connect(bus);src.start(t);
    src.onended=()=>{src.disconnect();filt.disconnect();a.disconnect();};sources.push(src);
  }
  for(const e of events){
    const t=start+e.beat*SPB,d=e.duration*SPB,v=e.velocity,f=hz(e.midi);
    switch(e.kind){
      case 'sub':
        voice(t,d,f,f,.23*v,'sine',.026);
        voice(t,d,f*2,f*2,.075*v,'triangle',.02);
        voice(t,d,f*3*.997,f*3*.997,.025*v,'sine',.035);
        if(e.beat>=32){
          voice(t,d,f*2*1.006,f*2*1.006,.038*v,'triangle',.018);
          voice(t,d,f*2*.994,f*2*.994,.038*v,'triangle',.018);
        }break;
      case 'kick':voice(t,.14,126,42,.58*v,'sine',.002);strike(t,.09*v,1500);break;
      case 'metal':
        voice(t,.13,237,185,.11*v,'triangle',.002);
        voice(t,.095,883,691,.045*v,'sine',.002);
        voice(t,.08,1427,1193,.03*v,'sine',.002);
        strike(t,.32*v,2300);break;
      case 'tick':strike(t,.16*v,6800);break;
      case 'bell':
        voice(t,Math.max(.12,d),f,f,.14*v,'sine',.003);
        voice(t,Math.max(.12,d*.82),f*2.01,f*2.01,.052*v,'sine',.003);
        voice(t,Math.max(.07,d*.45),f*3.76,f*3.76,.024*v,'sine',.002);break;
      case 'shepard':
        // Overlapping octave-weighted downward bands; a sketch, not mastered audio.
        for(let i=0;i<5;i++){
          const ff=55*2**i, weight=Math.exp(-((i-2)**2)/1.8);
          voice(t,d,ff,ff/2,.058*v*weight,'sine',Math.min(.5,d*.12));
        }break;
    }
  }
  return ()=>{for(const s of sources){try{s.stop();}catch{}}bus.disconnect();};
}
