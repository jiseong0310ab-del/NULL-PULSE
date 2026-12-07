// Runtime side of generated rhythm data: rebuild note objects on a track's tempo map and drop
// the rested attacks from the compiled chart.
export function applyRhythmData(source, data, tempo) {
  const rested = new Set(data.rested);
  const notes = indexChains(data.notes.map(n => {
    const o = { ...n, at: tempo.beatToSec(n.beat), warnAt: tempo.beatToSec(n.beat - n.warnBeats) };
    if (n.len != null) o.endAt = tempo.beatToSec(n.beat + n.len);
    return o;
  }));
  return { chart: source.chart.filter(e => !rested.has(e.id)), rhythm: notes, rested: data.rested.length };
}

/** Number SIGNAL CHAIN links in place: `link` (1-based) and `links` (chain length). */
export function indexChains(notes) {
  const byId = new Map(notes.map(n => [n.id, n]));
  for (const n of notes) {
    if (n.type !== 'chain' || n.previous) continue;
    const chain = [];
    for (let c = n; c; c = c.next && byId.get(c.next)) chain.push(c);
    chain.forEach((c, i) => { c.link = i + 1; c.links = chain.length; });
  }
  return notes;
}
