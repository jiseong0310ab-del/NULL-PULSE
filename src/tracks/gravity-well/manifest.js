// TRACK 06 — GRAVITY WELL · manifest (CONCEPT). Metadata only — never import audio, charts or renderers here.
// Not playable: there is no audio, chart or presentation yet, so the library lists it as IN PRODUCTION
// only. Full spec: docs/tracks/06-gravity-well.md. Production steps and the gate for each status change:
// docs/TRACK_PRODUCTION_STANDARD.md. Numbers are production targets and may change in P0
// (order and title are fixed; the id never changes — records are keyed by it).
import { HAZARD } from '../../render/theme.js';

export const MANIFEST = {
  id: 'gravity-well', no: '06', title: 'GRAVITY WELL', act: 'II', status: 'concept', stage: 'P0',
  bpm: 165, bars: 88, lengthSec: 128.0, levels: [6, 10, 13],
  genre: 'Dark Electronic / Halftime', key: 'C minor',
  mood: '압박, 무게, 끌려 들어가는 공포와 그 안의 고요',
  space: 'gravity well — a warped grid sinking toward a centre, orbits around it',
  engine: ['E4'], // shared engine extensions this track needs (docs/ENGINE_EXTENSIONS.md)
  art: 'module', // ships its own src/tracks/gravity-well/art.js (src/render/track-art.js), not edits to src/render
  doc: 'docs/tracks/06-gravity-well.md',
  theme: { id: 'gravity-well', name: 'DEEP BLACK + SODIUM / GRAPHITE', ink: '#07080B', paper: '#F1F1EC', accent: '#FFD000', second: '#5A5F6B', accentInk: '#07080B', hazard: HAZARD, ground: 'dark',
    motifs: ['concentric elliptic orbits', 'warped grid', 'falling type', 'single point mass'],
    ui: { title: 'fill', aspect: 0.74, cut: [0.62, 0.8], slip: 0, entrance: 'fall' } },
};
