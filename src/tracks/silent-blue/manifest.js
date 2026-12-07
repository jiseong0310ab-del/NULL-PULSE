// TRACK 09 — SILENT BLUE · manifest (CONCEPT). Metadata only — never import audio, charts or renderers here.
// Not playable: there is no audio, chart or presentation yet, so the library lists it as IN PRODUCTION
// only. Full spec: docs/tracks/09-silent-blue.md. Production steps and the gate for each status change:
// docs/TRACK_PRODUCTION_STANDARD.md. Numbers are production targets and may change in P0
// (order and title are fixed; the id never changes — records are keyed by it).
import { HAZARD } from '../../render/theme.js';

export const MANIFEST = {
  id: 'silent-blue', no: '09', title: 'SILENT BLUE', act: 'III', status: 'concept', stage: 'P0',
  bpm: 110, bars: 48, lengthSec: 104.7, levels: [3, 7, 11],
  genre: 'Ambient Piano', key: 'D♭ major (Lydian)',
  mood: '정적, 침잠, 숨을 고르는 깊은 밤',
  space: 'near-empty water surface — one horizon, one point, long silences',
  engine: ['E6'], // shared engine extensions this track needs (docs/ENGINE_EXTENSIONS.md)
  art: 'module', // ships its own src/tracks/silent-blue/art.js (src/render/track-art.js), not edits to src/render
  doc: 'docs/tracks/09-silent-blue.md',
  theme: { id: 'silent-blue', name: 'NAVY + ICE / DUSK', ink: '#0A1A30', paper: '#EEF3F7', accent: '#A6E1FF', second: '#3D5A80', accentInk: '#0A1A30', hazard: HAZARD, ground: 'dark',
    motifs: ['one point above a horizon', 'still water', 'long rests', 'hairline type'],
    ui: { title: 'wire', aspect: 0.76, cut: [0.5, 0.5], slip: 0, entrance: 'drift' } },
};
