// TRACK 11 — EVENT HORIZON · manifest (CONCEPT). Metadata only — never import audio, charts or renderers here.
// Not playable: there is no audio, chart or presentation yet, so the library lists it as IN PRODUCTION
// only. Full spec: docs/tracks/11-event-horizon.md. Production steps and the gate for each status change:
// docs/TRACK_PRODUCTION_STANDARD.md. Numbers are production targets and may change in P0
// (order and title are fixed; the id never changes — records are keyed by it).
import { HAZARD } from '../../render/theme.js';

export const MANIFEST = {
  id: 'event-horizon', no: '11', title: 'EVENT HORIZON', act: 'IV', status: 'concept', stage: 'P0',
  bpm: 210, bars: 116, lengthSec: 132.6, levels: [9, 12, 14],
  genre: 'Speedcore', key: 'C Phrygian',
  mood: '공포, 가속, 빠져나갈 수 없는 경계 앞의 생존',
  space: 'event horizon — a black disc swallowing a white field; the arena edge closes in',
  engine: ['E5'], // shared engine extensions this track needs (docs/ENGINE_EXTENSIONS.md)
  art: 'module', // ships its own src/tracks/event-horizon/art.js (src/render/track-art.js), not edits to src/render
  doc: 'docs/tracks/11-event-horizon.md',
  theme: { id: 'event-horizon', name: 'WHITE / BLACK + PHOTON', ink: '#050505', paper: '#F5F5F2', accent: '#00C98A', accentInk: '#050505', hazard: HAZARD, ground: 'paper',
    motifs: ['black disc', 'photon ring', 'contracting frame', 'stretched type'],
    ui: { title: 'fill', aspect: 0.6, cut: [0.45, 0.55], slip: 18, entrance: 'fall' } },
};
