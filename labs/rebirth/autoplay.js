// Synthetic player for the RE:BIRTH lab and tests: turns a parsed np-chart-3 into contact events.
// Each note gets its own finger; jitter(note) shifts the touch-down in ms (0 = perfect play).
export function autoplayEvents(chart, { jitter = () => 0, step = 16, tapMs = 60 } = {}) {
  const ev = []; let id = 0;
  const push = (cid, phase, t, x, y) => ev.push({ id: cid, phase, t, x, y });
  for (const n of chart.notes) {
    if (n.type === 'chord') continue;
    const cid = ++id, d = jitter(n);
    if (n.type === 'tap') { push(cid, 'down', n.t + d, n.x, n.y); push(cid, 'up', n.t + d + tapMs, n.x, n.y); continue; }
    if (n.type === 'hold') { push(cid, 'down', n.t + d, n.x, n.y); push(cid, 'up', Math.max(n.end, n.t + d) + 10, n.x, n.y); continue; }
    const pts = n.type === 'trace' ? n.path : n.points;
    const at = t => { // cursor on the path at time t (linear, clamped)
      if (t <= pts[0][2]) return [pts[0][0], pts[0][1]];
      for (let i = 1; i < pts.length; i++) if (t <= pts[i][2]) {
        const [x0, y0, t0] = pts[i - 1], [x1, y1, t1] = pts[i], u = (t - t0) / (t1 - t0);
        return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u];
      }
      return [pts.at(-1)[0], pts.at(-1)[1]];
    };
    const t0 = n.t + d;
    push(cid, 'down', t0, ...at(t0));
    for (let t = t0 + step; t < n.end; t += step) push(cid, 'move', t, ...at(t));
    push(cid, 'move', n.end, ...at(n.end));
    push(cid, 'up', n.end + 10, ...at(n.end));
  }
  return ev.sort((a, b) => a.t - b.t || a.id - b.id);
}

/** Small deterministic PRNG (mulberry32) for repeatable synthetic runs. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
