// TRACK 02 — SYNAPTIC ERROR · manifest: what the album, the library and the tools know about the track
// before (or without) loading it. Metadata only — never import audio, charts or renderers here.
// The registry (src/tracks/registry.js) builds the roadmap from the 13 manifests; see
// docs/TRACK_PRODUCTION_STANDARD.md for the fields and the gate a status change must pass.
import { THEMES } from '../../render/theme.js';

export const MANIFEST = {
  id: 'synaptic-error', no: '02', title: 'SYNAPTIC ERROR', act: 'I', status: 'playable', stage: 'done',
  bpm: 155, bars: 68, lengthSec: 105.3, levels: [5, 8, 11],
  genre: 'Melodic Drum & Bass / Emotional Artcore', key: 'C# minor → D minor',
  mood: '과부하, 가속, 신경망 폭주, 그 안에서 다시 찾은 선율',
  space: 'NEURAL OVERLOAD — a neural mesh whose nodes fire on the melody and overload on the drop',
  engine: [],
  art: 'module', // ships its own src/tracks/synaptic-error/art.js (src/render/track-art.js)
  resyncVersion: 'se-resync-v1-acbd521a0be66c45',
  doc: 'docs/SYNAPTIC_ERROR_COMPOSITION.md',
  theme: THEMES['synaptic-error'],
};
