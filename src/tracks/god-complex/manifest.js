// TRACK 10 — GOD COMPLEX · manifest (CONCEPT). Metadata only — never import audio, charts or renderers here.
// Not playable: there is no audio, chart or presentation yet, so the library lists it as IN PRODUCTION
// only. Full spec: docs/tracks/10-god-complex.md. Production steps and the gate for each status change:
// docs/TRACK_PRODUCTION_STANDARD.md. Numbers are production targets and may change in P0
// (order and title are fixed; the id never changes — records are keyed by it).
import { HAZARD } from '../../render/theme.js';

export const MANIFEST = {
  id: 'god-complex', no: '10', title: 'GOD COMPLEX', act: 'IV', status: 'concept', stage: 'P0',
  bpm: 200, bars: 112, lengthSec: 134.4, levels: [8, 11, 13],
  genre: 'Orchestral Hardcore', key: 'B♭ minor → C minor',
  mood: '오만, 압도, 신이 되려는 상승의 황홀과 공포',
  space: 'monument — vast symmetric geometry that rotates and towers over the player',
  engine: ['E3'], // shared engine extensions this track needs (docs/ENGINE_EXTENSIONS.md)
  art: 'module', // ships its own src/tracks/god-complex/art.js (src/render/track-art.js), not edits to src/render
  doc: 'docs/tracks/10-god-complex.md',
  theme: { id: 'god-complex', name: 'MARBLE + IMPERIAL VIOLET / GILT', ink: '#0D0B10', paper: '#F2EFE6', accent: '#5B16C9', second: '#B8962E', accentInk: '#F2EFE6', hazard: HAZARD, ground: 'paper',
    motifs: ['concentric polygon mandala', 'monumental scale', 'gilt rules', 'fanfare type'],
    ui: { title: 'fill', aspect: 0.8, cut: [0.7, 0.85], slip: 0, entrance: 'fall' } },
};
