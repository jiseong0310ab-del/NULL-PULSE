// Lab-only transport lifecycle. Uses existing GameAudio/Conductor via an injected adapter.
export class LabTransport {
  constructor(audio,{onState=()=>{}}={}){
    this.audio=audio;this.onState=onState;
    this.generation=0;this.state='idle';this.conductor=null;this.error=null;
  }
  change(state,error=null){
    this.state=state;this.error=error;this.onState(state,error);
  }
  async start(fixture){
    const generation=++this.generation;
    this.audio.stop();this.conductor=null;
    this.change('loading');
    try{
      // Call start() synchronously from the user's gesture; unlock must precede decoding.
      await this.audio.unlock();
      if(generation!==this.generation)return false;
      const decoded=await this.audio.load(fixture.song);
      if(generation!==this.generation)return false;
      const interrupted=()=>{if(generation===this.generation)this.stop('interrupted');};
      const c=this.audio.attach(fixture.song,decoded,{interrupt:interrupted,end:interrupted});
      this.conductor=c;
      const ok=await c.play(fixture.countIn-c.userOffsetSec);
      if(generation!==this.generation)return false;
      if(!ok||!c.playing)throw new Error('Audio playback unavailable');
      this.change('playing');
      return true;
    }catch(error){
      if(generation!==this.generation)return false;
      this.audio.stop();this.conductor=null;
      this.change('error',error);
      return false;
    }
  }
  get playing(){return this.state==='playing'&&!!this.conductor?.playing;}
  time(){return this.playing?this.conductor.audibleTime():null;}
  stop(state='idle'){
    this.generation++;
    this.audio.stop();this.conductor=null;
    this.change(state);
  }
}
