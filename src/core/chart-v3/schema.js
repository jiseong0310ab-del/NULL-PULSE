// RE:BIRTH chart schema np-chart-3 (card RB1-04, F_TECH_ARCHITECTURE.md §3.1).
// Parsing only checks structure. Ergonomics (can a human play it fairly?) lives in validate.js.
//
// {
//   schema: 'np-chart-3', track, difficulty, chartVersion,
//   audio?: { hash?, offsetMs? }, tempo?: { bpm, beatsPerBar? } | { anchors },
//   playfield: { aspect: '16:9', stance: 'H' | 'T' },
//   notes: [
//     { id, type:'tap',    t, x, y, hand, role?, pitch?, stance? }
//     { id, type:'chord',  t, members:[tapId…], stance? }          // groups TAPs struck together
//     { id, type:'hold',   t, end, x, y, hand, role?, pitch? }
//     { id, type:'trace',  t, path:[[x,y,t]…], ticks?:[t…], hand, role? }
//     { id, type:'stream', t, points:[[x,y,t]…], hand, role? }
//   ],
//   sections?: [{ name, bars:[from,to], restExempt? }], echo?: [...], meta?: {...}
// }
// Times in ms of song time, coordinates normalized to the 16:9 play rect (core/playfield.js).

export const CHART_SCHEMA = 'np-chart-3';
export const NOTE_TYPES = Object.freeze(['tap', 'chord', 'hold', 'trace', 'stream']);
export const HANDS = Object.freeze(['L', 'R', 'any']);
export const DIFFICULTIES = Object.freeze(['easy', 'normal', 'hard', 'expert', 'master']);
/** Members of a CHORD are struck together: composed simultaneity is within ±10 ms (C §3.3). */
export const CHORD_TOLERANCE = 10;

const num = v => typeof v === 'number' && Number.isFinite(v);
const unit = v => num(v) && v >= 0 && v <= 1;

/**
 * @returns {{ chart: object|null, errors: {rule:string, id:number|null, message:string}[] }}
 * chart.notes is sorted by time then id and every note gets `end` (= t for TAP/CHORD).
 */
export function parseChartV3(json) {
  const errors = [], err = (rule, id, message) => errors.push({ rule, id: id ?? null, message });
  if (!json || typeof json !== 'object') return { chart: null, errors: [{ rule: 'S-ROOT', id: null, message: 'chart must be an object' }] };
  if (json.schema !== CHART_SCHEMA) err('S-SCHEMA', null, `schema must be "${CHART_SCHEMA}"`);
  if (!DIFFICULTIES.includes(json.difficulty)) err('S-DIFFICULTY', null, `difficulty must be one of ${DIFFICULTIES.join(', ')}`);
  const stance = json.playfield?.stance ?? 'H';
  if (!['H', 'T'].includes(stance)) err('S-STANCE', null, 'playfield.stance must be H or T');
  if (json.playfield?.aspect != null && json.playfield.aspect !== '16:9') err('S-ASPECT', null, 'playfield.aspect must be "16:9"');
  if (!Array.isArray(json.notes) || !json.notes.length) { err('S-NOTES', null, 'notes must be a non-empty array'); return { chart: null, errors }; }
  const ids = new Set(), notes = [];
  for (const raw of json.notes) {
    const id = raw?.id;
    if (!Number.isInteger(id) || id < 1) { err('S-ID', null, `note id must be a positive integer (${JSON.stringify(id)})`); continue; }
    if (ids.has(id)) { err('S-ID', id, 'duplicate note id'); continue; }
    ids.add(id);
    if (!NOTE_TYPES.includes(raw.type)) { err('S-TYPE', id, `unknown note type ${JSON.stringify(raw.type)}`); continue; }
    const n = { ...raw };
    if (n.type !== 'chord') {
      if (!HANDS.includes(n.hand)) err('S-HAND', id, 'hand must be L, R or any (C §6.1)');
    }
    if (n.stance != null && !['H', 'T'].includes(n.stance)) err('S-STANCE', id, 'stance must be H or T');
    const pts = n.type === 'trace' ? n.path : n.type === 'stream' ? n.points : null;
    if (pts) {
      if (!Array.isArray(pts) || pts.length < 2) { err('S-PATH', id, `${n.type} needs at least 2 points`); continue; }
      let ok = true;
      pts.forEach((p, i) => {
        if (!Array.isArray(p) || p.length !== 3 || !unit(p[0]) || !unit(p[1]) || !num(p[2])) { ok = false; err('S-PATH', id, `point ${i} must be [x 0–1, y 0–1, t ms]`); }
        else if (i && !(p[2] > pts[i - 1][2])) { ok = false; err('S-PATH', id, `point ${i} time must increase`); }
      });
      if (!ok) continue;
      if (n.t == null) n.t = pts[0][2];
      if (n.t !== pts[0][2]) err('S-TIME', id, `${n.type} t must equal its first point time`);
      n.end = pts[pts.length - 1][2];
      if (n.type === 'trace') {
        n.x = pts[0][0]; n.y = pts[0][1];
        n.ticks = n.ticks ?? [];
        if (!Array.isArray(n.ticks) || n.ticks.some(t => !num(t) || t <= n.t || t >= n.end)) err('S-TICKS', id, 'ticks must be times strictly inside the path');
      } else { n.x = pts[0][0]; n.y = pts[0][1]; }
    } else if (n.type === 'chord') {
      if (!Array.isArray(n.members) || n.members.length < 2) err('S-CHORD', id, 'chord needs at least 2 members');
      n.end = n.t;
    } else {
      if (!unit(n.x) || !unit(n.y)) err('S-POS', id, 'x and y must be in 0–1');
      if (n.type === 'hold') { if (!num(n.end) || !(n.end > n.t)) err('S-TIME', id, 'hold end must be after t'); }
      else n.end = n.t;
    }
    if (!num(n.t)) err('S-TIME', id, 't must be a finite number (ms)');
    notes.push(n);
  }
  const byId = new Map(notes.map(n => [n.id, n]));
  const chords = notes.filter(n => n.type === 'chord');
  const inChord = new Map();
  for (const c of chords) {
    if (!Array.isArray(c.members)) continue;
    for (const m of c.members) {
      const tap = byId.get(m);
      if (!tap || tap.type !== 'tap') { err('S-CHORD', c.id, `member ${m} must be a TAP note`); continue; }
      if (inChord.has(m)) err('S-CHORD', c.id, `member ${m} is already in chord ${inChord.get(m)}`);
      inChord.set(m, c.id);
      if (num(c.t) && Math.abs(tap.t - c.t) > CHORD_TOLERANCE) err('S-CHORD', c.id, `member ${m} is ${Math.abs(tap.t - c.t)} ms from the chord time (> ${CHORD_TOLERANCE})`);
    }
  }
  if (errors.length) return { chart: null, errors };
  notes.sort((a, b) => a.t - b.t || a.id - b.id);
  for (const n of notes) if (n.type === 'tap' && inChord.has(n.id)) n.chord = inChord.get(n.id);
  const chart = { ...json, playfield: { aspect: '16:9', ...json.playfield, stance }, notes, chords };
  return { chart, errors };
}

/** Notes that take a new touch (TAP, HOLD head, TRACE head). */
export const isHead = n => n.type === 'tap' || n.type === 'hold' || n.type === 'trace';
