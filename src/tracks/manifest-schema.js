// Track manifest schema — the checks every src/tracks/<id>/manifest.js must pass. Pure (no DOM,
// no fetch), shared by the registry (runtime guard), tools/track-gate.mjs and the tests.
//
// MANIFEST fields
//   id        kebab-case, never changes (records and the last library choice are keyed by it)
//   no        two-digit album position '01'–'13'
//   title     display title (fixed by the album plan)
//   act       'I' | 'II' | 'III' | 'IV' | 'CODA'               (docs/ALBUM_MASTER_PLAN.md §2)
//   status    'concept'    announced only: no production has started
//             'production' P0–P3 under way; still listed as IN PRODUCTION, never loadable
//             'playable'   passed the P4 gate (npm run track:gate -- <id>); the only loadable status
//   stage     next production step 'P0'–'P4', or 'done' once playable
//   bpm, bars, beats?  tempo and length; `beats` only when the meter changes (E1), else bars × 4
//   lengthSec song length = beats × 60 / bpm (± 0.1 s)
//   levels    [NORMAL, HARD, EXPERT], strictly ascending, 1–14
//   genre, key, mood, space   library / index / docs copy
//   engine    shared engine extensions the track needs ('E1'–'E8', docs/ENGINE_EXTENSIONS.md;
//             E8 = EXTERNAL AUDIO: the track plays a recording it did not compose)
//   art       'builtin' (01–03: painters in src/render) | 'module' (src/tracks/<id>/art.js plug-in)
//   doc       the track's spec in docs/
//   theme     TrackVisualTheme (src/render/theme.js) — must pass validateTheme

import { validateTheme } from '../render/theme.js';

export const STATUSES = ['concept', 'production', 'playable'];
export const STAGES = ['P0', 'P1', 'P2', 'P3', 'P4', 'done'];
export const ACTS = ['I', 'II', 'III', 'IV', 'CODA'];
export const EXTENSIONS = ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8'];
export const MAX_LEVEL = 14;

/** Total beats of a manifest (meter changes give an explicit `beats`). */
export const beatsOf = m => m.beats ?? m.bars * 4;

/** Problems that keep a manifest out of the registry as-is (empty = OK). */
export function manifestProblems(m) {
  const p = [];
  const need = (ok, what) => { if (!ok) p.push(what); };
  need(m && typeof m === 'object', 'manifest must be an object');
  if (!m || typeof m !== 'object') return p;
  need(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.id ?? ''), `id "${m.id}" must be kebab-case`);
  need(/^\d{2}$/.test(m.no ?? ''), `no "${m.no}" must be two digits`);
  need(typeof m.title === 'string' && m.title.length > 0, 'title missing');
  need(ACTS.includes(m.act), `act "${m.act}" unknown`);
  need(STATUSES.includes(m.status), `status "${m.status}" unknown`);
  need(STAGES.includes(m.stage), `stage "${m.stage}" unknown`);
  need((m.status === 'playable') === (m.stage === 'done'), 'stage is "done" exactly when the track is playable');
  need(m.bpm > 0 && m.bpm <= 300, 'bpm out of range');
  need(Number.isInteger(m.bars) && m.bars > 0, 'bars must be a positive integer');
  need(m.beats == null || (m.beats > 0 && Number.isFinite(m.beats)), 'beats must be positive');
  need(Number.isFinite(m.lengthSec) && Math.abs(m.lengthSec - beatsOf(m) * 60 / m.bpm) < 0.1,
    `lengthSec ${m.lengthSec} ≠ ${beatsOf(m)} beats @ ${m.bpm} BPM`);
  need(Array.isArray(m.levels) && m.levels.length === 3 && m.levels.every(l => Number.isInteger(l) && l >= 1 && l <= MAX_LEVEL)
    && m.levels[0] < m.levels[1] && m.levels[1] < m.levels[2], 'levels must be three ascending integers 1–14');
  for (const k of ['genre', 'key', 'mood', 'space', 'doc']) need(typeof m[k] === 'string' && m[k].length > 0, `${k} missing`);
  need(Array.isArray(m.engine) && m.engine.every(e => EXTENSIONS.includes(e)), 'engine must list known extensions');
  need(['builtin', 'module'].includes(m.art), 'art must be "builtin" or "module"');
  need(m.theme && typeof m.theme === 'object' && m.theme.id === m.id, 'theme missing or for another track');
  if (m.theme?.accent) for (const problem of validateTheme(m.theme)) p.push(`theme: ${problem}`);
  return p;
}
