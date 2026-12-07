// Runtime side of generated rhythm data: rebuild note objects on a track's tempo map and drop
// the rested attacks from the compiled chart.
export function applyRhythmData(source, data, tempo) {
  const rested = new Set(data.rested);
  const notes = data.notes.map(n => ({ ...n, at: tempo.beatToSec(n.beat), warnAt: tempo.beatToSec(n.beat - n.warnBeats) }));
  return { chart: source.chart.filter(e => !rested.has(e.id)), rhythm: notes, rested: data.rested.length };
}
