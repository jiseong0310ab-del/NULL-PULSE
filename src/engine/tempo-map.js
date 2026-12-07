// Beat ↔ second conversion for a track. Supports tempo changes so later tracks
// (e.g. AFTER THE END) can ramp or switch BPM without touching chart code, and — opt-in, E1
// METER MAP — time-signature changes (ZERO DIVISION's 7/8 + 5/8 section).
//
//   const tm = new TempoMap({ bpm: 130 });
//   tm.posToSec(bar, step)   // bar is 1-based, step = 16th inside the bar (fractions allowed)
//   tm.beatToSec(beat)       // beat 0 = bar 1 downbeat
//   tm.secToBeat(sec)
//
// The beat is always a quarter note. A meter entry `{ bar, beats }` sets the bar length in
// quarter-note beats from that bar on (7/8 = 3.5, 5/8 = 2.5) until the next entry; bars before
// the first entry use `beatsPerBar`. Without `meters` every function returns exactly what the
// 4/4-only map returned (tests/meter-map.test.mjs pins the existing tracks' compiled charts).

export class TempoMap {
  /**
   * @param {{bpm:number, beatsPerBar?:number, stepsPerBeat?:number,
   *          changes?:{beat:number,bpm:number}[], meters?:{bar:number,beats:number}[]}} o
   */
  constructor({ bpm, beatsPerBar = 4, stepsPerBeat = 4, changes = [], meters = [] }) {
    if (!(bpm > 0)) throw new Error('TempoMap: bpm must be > 0');
    this.beatsPerBar = beatsPerBar;
    this.stepsPerBeat = stepsPerBeat;
    const segs = [{ beat: 0, bpm }, ...changes.filter(c => c.beat > 0)].sort((a, b) => a.beat - b.beat);
    let sec = 0;
    this.segments = segs.map((s, i) => {
      if (i > 0) { const p = segs[i - 1]; sec += (s.beat - p.beat) * 60 / p.bpm; }
      return { beat: s.beat, bpm: s.bpm, sec };
    });
    this.meters = meterSegments(meters, beatsPerBar, stepsPerBeat);
  }
  get bpm() { return this.segments[0].bpm; }
  /** True when the map has any time-signature change (E1). */
  get hasMeters() { return this.meters.length > 0; }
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
  /** The meter segment a bar belongs to (bars before the first entry use beatsPerBar). */
  meterAt(bar) {
    let m = null;
    for (const seg of this.meters) if (seg.bar <= bar) m = seg; else break;
    return m;
  }
  /** Beat at which a 1-based bar starts. */
  barStartBeat(bar) {
    const m = this.meterAt(bar);
    return m ? m.start + (bar - m.bar) * m.beats : (bar - 1) * this.beatsPerBar;
  }
  /** Length of a bar in quarter-note beats. */
  beatsInBar(bar) { return this.meterAt(bar)?.beats ?? this.beatsPerBar; }
  /** Length of a bar in grid steps (16ths by default). */
  stepsInBar(bar) { return this.beatsInBar(bar) * this.stepsPerBeat; }
  posToBeat(bar, step = 0) { return this.barStartBeat(bar) + step / this.stepsPerBeat; }
  posToSec(bar, step = 0) { return this.beatToSec(this.posToBeat(bar, step)); }
  /** Absolute grid step from the song start (the `pos` a score uses). 4/4: (bar-1)*16 + step. */
  posToStep(bar, step = 0) { return this.barStartBeat(bar) * this.stepsPerBeat + step; }
  /** {bar, step} of a beat — inverse of posToBeat. */
  beatToPos(beat) {
    let m = null;
    for (const seg of this.meters) if (seg.start <= beat) m = seg; else break;
    if (!m) {
      const bar = Math.floor(beat / this.beatsPerBar) + 1;
      return { bar, step: (beat - (bar - 1) * this.beatsPerBar) * this.stepsPerBeat };
    }
    const k = Math.floor((beat - m.start) / m.beats);
    return { bar: m.bar + k, step: (beat - m.start - k * m.beats) * this.stepsPerBeat };
  }
  /** Beats in the first `bars` bars (the song length for a manifest of that many bars). */
  totalBeats(bars) { return this.barStartBeat(bars + 1); }
  /** seconds per beat at a given beat */
  spb(beat = 0) { return this.beatToSec(beat + 1) - this.beatToSec(beat); }
  /** {bar, beat, step, phase, beats} for display / HUD — `beats` is the length of that bar. */
  describe(sec) {
    const b = this.secToBeat(sec);
    if (!this.meters.length) {
      const bar = Math.floor(b / this.beatsPerBar) + 1;
      const inBar = b - (bar - 1) * this.beatsPerBar, beat = Math.floor(inBar) + 1;
      return { bar, beat, step: Math.floor(inBar * this.stepsPerBeat), phase: inBar - Math.floor(inBar), beatFloat: b, beats: this.beatsPerBar };
    }
    const { bar } = this.beatToPos(b), inBar = b - this.barStartBeat(bar), beat = Math.floor(inBar) + 1;
    return { bar, beat, step: Math.floor(inBar * this.stepsPerBeat), phase: inBar - Math.floor(inBar), beatFloat: b, beats: this.beatsInBar(bar) };
  }
  /** Beats (song-relative) on which a bar starts, for metronome downbeats: bars 1..bars. */
  downbeats(bars) { return Array.from({ length: bars }, (_, i) => this.barStartBeat(i + 1)); }
}

function meterSegments(meters, beatsPerBar, stepsPerBeat) {
  const list = [...meters].sort((a, b) => a.bar - b.bar);
  let start = 0, prev = { bar: 1, beats: beatsPerBar };
  return list.map((m, i) => {
    if (i > 0 && m.bar === list[i - 1].bar) throw new Error(`TempoMap: duplicate meter at bar ${m.bar}`);
    if (!(Number.isInteger(m.bar) && m.bar >= 1)) throw new Error(`TempoMap: meter bar ${m.bar} must be an integer ≥ 1`);
    if (!(m.beats > 0) || Math.abs(m.beats * stepsPerBeat - Math.round(m.beats * stepsPerBeat)) > 1e-9) {
      throw new Error(`TempoMap: meter at bar ${m.bar} must be a positive whole number of steps (got ${m.beats} beats)`);
    }
    start += (m.bar - prev.bar) * prev.beats;
    prev = { bar: m.bar, beats: m.beats };
    return Object.freeze({ bar: m.bar, beats: m.beats, start });
  });
}
