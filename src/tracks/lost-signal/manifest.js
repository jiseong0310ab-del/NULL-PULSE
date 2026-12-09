// TRACK 01 — LOST SIGNAL · manifest: what the album, the library and the tools know about the track
// before (or without) loading it. Metadata only — never import audio, charts or renderers here.
// The registry (src/tracks/registry.js) builds the roadmap from the 13 manifests; see
// docs/TRACK_PRODUCTION_STANDARD.md for the fields and the gate a status change must pass.
import { THEMES } from '../../render/theme.js';

export const MANIFEST = {
  id: 'lost-signal', no: '01', title: 'LOST SIGNAL', act: 'I', status: 'playable', stage: 'done',
  bpm: 130, bars: 48, lengthSec: 88.6, levels: [4, 7, 10],
  genre: 'Emotional Electronic / Piano Glitch', key: 'F minor',
  mood: '고독, 잃어버린 신호, 몽환적인 긴장감',
  space: 'collapsing digital coordinate space — grid that tears, drifts and finally empties',
  engine: [],
  art: 'module', // ships its own src/tracks/lost-signal/art.js (src/render/track-art.js)
  resyncVersion: 'ls-resync-pilot-7',
  doc: 'docs/LOST_SIGNAL_COMPOSITION.md',
  theme: THEMES['lost-signal'],
};
