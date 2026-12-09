// TRACK 03 — AFTERLIGHT · manifest: what the album, the library and the tools know about the track
// before (or without) loading it. Metadata only — never import audio, charts or renderers here.
// The registry (src/tracks/registry.js) builds the roadmap from the 13 manifests; see
// docs/TRACK_PRODUCTION_STANDARD.md for the fields and the gate a status change must pass.
import { THEMES } from '../../render/theme.js';

export const MANIFEST = {
  id: 'afterlight', no: '03', title: 'AFTERLIGHT', act: 'I', status: 'playable', stage: 'done',
  // numbers follow docs/AFTERLIGHT_CONCEPT.md (§4): 146 BPM × 64 bars = 105.2 s, B♭ major
  bpm: 146, bars: 64, lengthSec: 105.2, levels: [5, 8, 11],
  genre: 'Emotional Artcore / Ambient Breaks', key: 'B♭ major',
  mood: '찬란한 노스탤지어 — 폭주 뒤의 잔광, 안도, 여운',
  space: 'afterimage — light bands and gold rules on a pale field (docs/AFTERLIGHT_CONCEPT.md)',
  engine: [],
  art: 'module', // ships its own src/tracks/afterlight/art.js (src/render/track-art.js)
  resyncVersion: 'al-resync-candidate-7-394d7579ddb8ec29',
  doc: 'docs/AFTERLIGHT_CONCEPT.md',
  theme: THEMES['afterlight'],
};
