// A short fingerprint of a stage's authored inputs. rhythm-data.js stores the key it was built
// from; the tests fail if chart or note selection changed without rebuilding the data.
export function stageKey(chart, notes) {
  const parts = chart.filter(e => e.hazard).map(e => {
    const base = [e.id, e.type, e.tHit.toFixed(4), e.x, e.y, e.group ?? ''].join(':');
    const ext = [e.slide ? `s${e.slide.dx},${e.slide.dy}` : '', e.echoIndex != null ? `e${e.echoIndex}` : ''].filter(Boolean).join(':');
    return ext ? `${base}:${ext}` : base;
  }).concat(notes.map(n => {
    const base = [n.id, n.type, n.at.toFixed(4), n.midi ?? '', n.attackId ?? ''].join(':');
    const ext = [n.len != null ? `l${n.len}` : '', n.echo ? 'ec' : ''].filter(Boolean).join(':');
    return ext ? `${base}:${ext}` : base;
  }));
  let h1 = 0x811c9dc5, h2 = 0x1234567;
  for (const ch of parts.join('|')) {
    const c = ch.codePointAt(0);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ c, 2246822519) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}
