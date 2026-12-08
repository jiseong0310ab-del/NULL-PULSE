// Isolated A/B fixture: same authored timings and hazard chart, no production edits.
import { TRACK } from '../src/tracks/lost-signal/track.js';
import { RHYTHM_DATA } from '../src/tracks/lost-signal/rhythm-data.js';
import { WINDOW } from '../src/engine/pulse-sync.js';

import { MISS_GRACE } from './rules.js';
export { WORLD, WORLD_RECT, fitWorld, toWorld } from './world.js';
export { MISS_GRACE } from './rules.js';
const allowed = new Set(['normal', 'hard']);

/** Bars 1–12 of the original recording, tap-only experimental adaptation. */
export function makeFixture(difficulty = 'normal') {
  if (!allowed.has(difficulty)) throw new Error('Unsupported lab difficulty: ' + difficulty);
  const source = TRACK.difficulties.find(d => d.id === difficulty);
  if (!source) throw new Error('Missing source difficulty');
  const start = TRACK.tempo.posToSec(1, 0);
  const end = TRACK.tempo.posToSec(13, 0);
  const original = source.rhythm.filter(n => n.at >= start && n.at < end);
  const excluded = [], notes = [];
  for (const n of original) {
    if (!['node', 'chain'].includes(n.type) || n.at + WINDOW + MISS_GRACE >= end) {
      excluded.push(Object.freeze({ id: n.id, type: n.type, at: n.at }));
      continue;
    }
    // Strip chain links deliberately: trial E01 measures direct taps vs movement only.
    notes.push(Object.freeze({ id: n.id, type: 'node', sourceType: n.type,
      cue: n.cue, midi: n.midi, x: n.x, y: n.y, at: n.at, warnAt: n.warnAt }));
  }
  notes.sort((a,b) => a.at-b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (!notes.length || new Set(notes.map(n => n.id)).size !== notes.length ||
      notes.some(n => ![n.x,n.y,n.at,n.warnAt].every(Number.isFinite) ||
        n.x < 0 || n.x > 1 || n.y < 0 || n.y > 1 || n.warnAt > n.at)) {
    throw new Error('Invalid source fixture');
  }
  const rhythm = Object.freeze(notes);
  // Keep the exact full original compiled hazard timeline; simulation stops at segment end.
  // Neither source arrays nor original notes are modified; chart consumers are read-only.
  const song = Object.freeze({ ...TRACK, chart: source.chart, rhythm });
  return Object.freeze({ id: 'ls-intro-build-v1-' + difficulty,
    difficulty, start, end, countIn: TRACK.tempo.beatToSec(-3),
    song, notes: rhythm, excluded: Object.freeze(excluded),
    provenance: Object.freeze({ audioHash: TRACK.audio.mp3Sha256_16,
      bakedChartKey: RHYTHM_DATA.difficulties[difficulty].key,
      sourceTrack: TRACK.id, sourceBars: '1–12' }) });
}
