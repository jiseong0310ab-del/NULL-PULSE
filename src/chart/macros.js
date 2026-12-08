// E3 CHART MACROS — authoring-time transforms (docs/ENGINE_EXTENSIONS.md §E3).
//
// Pure functions over AUTHORING events ({ at: [bar, step], type, … }, src/chart/schema.js). They
// return NEW events and never touch their input; the result is an ordinary event array, so the
// engine, renderer, validator and reference player do not know macros exist. Every produced event
// keeps its `cue` (checkSync re-checks it at its new position, so a macro cannot detach an attack
// from the music) and records `origin: { macro, sourceIndex }` for overlays and validator messages.
//
// `recall`'s `shift: [bars, steps]` moves bars and steps independently (an event stays in "its"
// step of the target bar). `delay` / `reverse` count steps between the source and the target: 16
// per bar (4/4) unless `tempo` (a TempoMap) is given, which makes them follow its meters (E1 — e.g.
// FALSE MEMORY's 2/4 bar 36). compileChart re-validates every position against the real meter, so a
// macro that lands an event outside a bar fails loudly at compile time.

const STEPS = 16;
const copy = e => structuredClone(e);
const posOf = ([bar, step], tempo) => (tempo ? tempo.posToStep(bar, step) : (bar - 1) * STEPS + step);
function atOf(pos, tempo) {
  if (tempo) { const { bar, step } = tempo.beatToPos(pos / tempo.stepsPerBeat); return [bar, round(step)]; }
  const bar = Math.floor(pos / STEPS) + 1;
  return [bar, round(pos - (bar - 1) * STEPS)];
}
const round = v => Math.round(v * 1e9) / 1e9;
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1];
const norm = deg => round(((deg % 360) + 540) % 360 - 180); // (−180, 180]
const mark = (e, macro, sourceIndex, extra = {}) => ({ ...e, origin: { macro, sourceIndex, ...extra } });

/**
 * Copy the events in [from, to) (positions [bar, step]) and move them by `shift` ([bars, steps]).
 * `transform(copy, original, index)` may edit and return the copy, return a replacement, or return
 * null to drop it (a memory that comes back incomplete).
 */
export function recall(events, { from, to, shift, transform }) {
  if (!Array.isArray(shift) || !Number.isInteger(shift[0])) throw new Error('recall: shift must be [bars, steps]');
  const out = [];
  events.forEach((e, i) => {
    if (!(cmp(e.at, from) >= 0 && cmp(e.at, to) < 0)) return;
    let c = copy(e);
    c.at = [e.at[0] + shift[0], round(e.at[1] + (shift[1] ?? 0))];
    if (transform) { const t = transform(c, e, i); if (t === null) return; if (t !== undefined) c = t; }
    out.push(mark(c, 'recall', i, { from: e.at }));
  });
  return out;
}

/** One event mirrored across the arena's vertical centre line (axis 'x': x → 1 − x) or horizontal one ('y'). */
function mirrorOne(e, axis) {
  const c = copy(e), X = axis === 'x';
  const flipAngle = a => norm(X ? 180 - a : -a);
  // an event without a position (text, space…) stays without one; a hazard's default centre is 0.5
  if (X) { if (e.x != null) c.x = round(1 - e.x); } else if (e.y != null) c.y = round(1 - e.y);
  if (e.angles) c.angles = e.angles.map(flipAngle);
  if (e.sweep) c.sweep = -e.sweep;
  if (e.slide) c.slide = { dx: X ? -e.slide.dx : e.slide.dx, dy: X ? e.slide.dy : -e.slide.dy };
  if (e.move) c.move = { dx: X ? -e.move.dx : e.move.dx, dy: X ? e.move.dy : -e.move.dy };
  if (e.type === 'ring' && e.gap != null) c.gap = flipAngle(e.gap);
  if (e.type === 'orb') { c.angle = flipAngle(e.angle ?? 0); if (e.turn) c.turn = -e.turn; }
  if (e.type === 'gate') {
    // axis 'x' = a horizontal barricade at y whose gap runs along x; axis 'y' = a vertical one at x
    const along = (e.axis ?? 'x') === axis;
    if (along) { c.gap = round(1 - e.gap); if (e.gapEnd != null) c.gapEnd = round(1 - e.gapEnd); }
  }
  return c;
}

/** Mirror every event across the arena centre: axis 'x' flips left/right, 'y' flips top/bottom. mirror∘mirror = id. */
export function mirror(events, { axis }) {
  if (axis !== 'x' && axis !== 'y') throw new Error(`mirror: axis must be 'x' or 'y'`);
  return events.map((e, i) => mark(mirrorOne(e, axis), 'mirror', i, { axis }));
}

/**
 * Time palindrome around `pivot`: an attack hitting d steps after the pivot now hits d steps before
 * it. Motion is played backwards (lasers sweep back, blocks move back, gates close the other way),
 * the telegraph (`warn`) is NOT reversed — it always comes before the attack. reverse∘reverse = id.
 */
export function reverse(events, { pivot, tempo }) {
  const p = posOf(pivot, tempo);
  return events.map((e, i) => {
    const c = copy(e), dur = e.dur ?? 0;
    c.at = atOf(2 * p - posOf(e.at, tempo), tempo);
    if (e.sweep) { c.angles = e.angles.map(a => norm(a + e.sweep)); c.sweep = -e.sweep; }
    if (e.slide) { c.x = round(e.x + e.slide.dx); c.y = round(e.y + e.slide.dy); c.slide = { dx: -e.slide.dx, dy: -e.slide.dy }; }
    if (e.move) { c.x = round(e.x + e.move.dx * dur); c.y = round(e.y + e.move.dy * dur); c.move = { dx: -e.move.dx, dy: -e.move.dy }; }
    if (e.type === 'gate' && e.gapEnd != null) { c.gap = e.gapEnd; c.gapEnd = e.gap; }
    if (e.type === 'orb' && e.turn != null) { c.angle = norm((e.angle ?? 0) + e.turn); c.turn = -e.turn; if (e.r1 != null) { c.r0 = e.r1; c.r1 = e.r0; } }
    return mark(c, 'reverse', i, { pivot });
  });
}

/** The same attacks again `beats` later; the original acts as their telegraph. `markAs` tags them for presentation. */
export function delay(events, { beats, mark: markAs = 'delay', tempo }) {
  if (!(beats > 0)) throw new Error('delay: beats must be > 0');
  const perBeat = tempo?.stepsPerBeat ?? 4;
  return events.map((e, i) => {
    const c = copy(e);
    c.at = atOf(posOf(e.at, tempo) + beats * perBeat, tempo);
    if (markAs) c.mark = markAs;
    return mark(c, 'delay', i, { beats });
  });
}

/** Rotate a group about `center` ([x, y], arena units) by `deg` (screen degrees, clockwise ↘). Gates only by multiples of 90°. */
export function rotateGroup(events, { center = [0.5, 0.5], deg }) {
  const r = deg * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
  const rot = (x, y) => [round(center[0] + (x - center[0]) * cs - (y - center[1]) * sn), round(center[1] + (x - center[0]) * sn + (y - center[1]) * cs)];
  const vec = v => v && { dx: round(v.dx * cs - v.dy * sn), dy: round(v.dx * sn + v.dy * cs) };
  return events.map((e, i) => {
    const c = copy(e);
    if (e.x != null || e.y != null) [c.x, c.y] = rot(e.x ?? 0.5, e.y ?? 0.5);
    if (e.angles) c.angles = e.angles.map(a => norm(a + deg));
    if (e.slide) c.slide = vec(e.slide);
    if (e.move) c.move = vec(e.move);
    if (e.type === 'ring' && e.gap != null) c.gap = norm(e.gap + deg);
    if (e.type === 'orb') c.angle = norm((e.angle ?? 0) + deg);
    if (e.type === 'gate') {
      const q = ((Math.round(deg / 90) % 4) + 4) % 4;
      if (Math.abs(deg / 90 - Math.round(deg / 90)) > 1e-9) throw new Error('rotateGroup: gates rotate by multiples of 90°');
      if (q % 2) c.axis = (e.axis ?? 'x') === 'x' ? 'y' : 'x';
      // the gap position follows the rotation of its axis direction
      const flip = (e.axis ?? 'x') === 'x' ? (q === 2 || q === 3) : (q === 1 || q === 2);
      if (flip) { c.gap = round(1 - e.gap); if (e.gapEnd != null) c.gapEnd = round(1 - e.gapEnd); }
    }
    return mark(c, 'rotateGroup', i, { deg });
  });
}

/** Presentation-only fields (e.g. { memory: 'room' }); the engine ignores them. */
export function tag(events, fields) {
  return events.map(e => ({ ...copy(e), ...fields }));
}

/** Strip macro bookkeeping (origin) — for comparisons in tests. */
export const plain = events => events.map(({ origin, ...e }) => e);
