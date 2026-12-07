// Beat ↔ second conversion for a track. Supports tempo changes so later tracks
// (e.g. AFTER THE END) can ramp or switch BPM without touching chart code.
//
//   const tm = new TempoMap({ bpm: 130 });
//   tm.posToSec(bar, step)   // bar is 1-based, step = 16th inside the bar (fractions allowed)
//   tm.beatToSec(beat)       // beat 0 = bar 1 downbeat
//   tm.secToBeat(sec)

export class TempoMap {
  /**
   * @param {{bpm:number, beatsPerBar?:number, stepsPerBeat?:number, changes?:{beat:number,bpm:number}[]}} o
   */
  constructor({ bpm, beatsPerBar = 4, stepsPerBeat = 4, changes = [] }) {
    if (!(bpm > 0)) throw new Error('TempoMap: bpm must be > 0');
    this.beatsPerBar = beatsPerBar;
    this.stepsPerBeat = stepsPerBeat;
    const segs = [{ beat: 0, bpm }, ...changes.filter(c => c.beat > 0)].sort((a, b) => a.beat - b.beat);
    let sec = 0;
    this.segments = segs.map((s, i) => {
      if (i > 0) { const p = segs[i - 1]; sec += (s.beat - p.beat) * 60 / p.bpm; }
      return { beat: s.beat, bpm: s.bpm, sec };
    });
  }
  get bpm() { return this.segments[0].bpm; }
  beatToSec(beat) {
    let s = this.segments[0];
    for (const seg of this.segments) if (seg.beat <= beat) s = seg; else break;
    return s.sec + (beat - s.beat) * 60 / s.bpm;
  }
  secToBeat(sec) {
    let s = this.segments[0];
    for (const seg of this.segments) if (seg.sec <= sec) s = seg; else break;
    return s.beat + (sec - s.sec) * s.bpm / 60;
  }
  posToBeat(bar, step = 0) { return (bar - 1) * this.beatsPerBar + step / this.stepsPerBeat; }
  posToSec(bar, step = 0) { return this.beatToSec(this.posToBeat(bar, step)); }
  /** seconds per beat at a given beat */
  spb(beat = 0) { return this.beatToSec(beat + 1) - this.beatToSec(beat); }
  /** {bar, beat, step, phase} for display / HUD */
  describe(sec) {
    const b = this.secToBeat(sec), bar = Math.floor(b / this.beatsPerBar) + 1;
    const inBar = b - (bar - 1) * this.beatsPerBar, beat = Math.floor(inBar) + 1;
    return { bar, beat, step: Math.floor(inBar * this.stepsPerBeat), phase: inBar - Math.floor(inBar), beatFloat: b };
  }
}
