// AnchorTempoMap — the tempo map of a recording this project did not compose (E8 EXTERNAL AUDIO,
// docs/ENGINE_EXTENSIONS.md). Instead of a BPM it holds the measured song time of every beat
// (`anchors[k]` = second of beat k, anchors[0] = 0 = bar 1 beat 1) and interpolates linearly between
// them, so a performance with drifting tempo or uneven beats maps onto the grid exactly as played.
//
// It IS a TempoMap: every bar / meter / step function (E1 meters included) is inherited unchanged;
// only beat ↔ second conversion is replaced. Outside the anchors it extends the first / last beat
// interval. `bpm` is the nominal tempo (beats ÷ seconds over the anchors) — for display, sorting and
// the few engine paths that take one beat length (`spb(0)`), which is why the analysis reports how
// far the anchors stray from that line (tempo-map.json → model).
import { TempoMap } from './tempo-map.js';

export class AnchorTempoMap extends TempoMap {
  /**
   * @param {{anchors: ArrayLike<number>, beatsPerBar?: number, stepsPerBeat?: number,
   *          meters?: {bar:number, beats:number}[]}} o
   */
  constructor({ anchors, beatsPerBar = 4, stepsPerBeat = 4, meters = [] }) {
    const a = Float64Array.from(anchors ?? []);
    if (a.length < 2) throw new Error('AnchorTempoMap: needs at least two beat anchors');
    if (Math.abs(a[0]) > 1e-9) throw new Error('AnchorTempoMap: anchors[0] must be 0 (bar 1 beat 1 = song second 0)');
    for (let k = 1; k < a.length; k++) {
      if (!(a[k] > a[k - 1])) throw new Error(`AnchorTempoMap: anchors must strictly increase (beat ${k})`);
    }
    const nominal = 60 * (a.length - 1) / a[a.length - 1];
    super({ bpm: nominal, beatsPerBar, stepsPerBeat, meters });
    this.anchors = a;
    this.nominalBpm = nominal;
    this.spbIn = a[1] - a[0];
    this.spbOut = a[a.length - 1] - a[a.length - 2];
  }

  get bpm() { return this.nominalBpm; }
  /** Last anchored beat (beats beyond it use the last interval). */
  get lastBeat() { return this.anchors.length - 1; }

  beatToSec(beat) {
    const a = this.anchors, n = a.length - 1;
    if (beat <= 0) return beat * this.spbIn;
    if (beat >= n) return a[n] + (beat - n) * this.spbOut;
    const k = Math.floor(beat);
    return a[k] + (beat - k) * (a[k + 1] - a[k]);
  }

  secToBeat(sec) {
    const a = this.anchors, n = a.length - 1;
    if (sec <= 0) return sec / this.spbIn;
    if (sec >= a[n]) return n + (sec - a[n]) / this.spbOut;
    let lo = 0, hi = n; // a[lo] <= sec < a[hi]
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (a[mid] <= sec) lo = mid; else hi = mid; }
    return lo + (sec - a[lo]) / (a[lo + 1] - a[lo]);
  }
}
