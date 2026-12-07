// TRACK 04 — ZERO DIVISION · manifest (PRODUCTION, P0–P2 done → P3 chart verification). Metadata only —
// never import audio, charts or renderers here. Not playable yet: the charts pass their gates but the
// stage tests and the P4 QA are still open, so the library lists it as IN PRODUCTION only. Full spec and production record: docs/tracks/04-zero-division.md.
// Production steps and the gate for each status change: docs/TRACK_PRODUCTION_STANDARD.md. bpm, bars, beats
// and lengthSec are the rendered song's (score.js / audio-meta.js); the id never changes — records are keyed by it.
import { INK, PAPER } from '../../render/motifs.js';
import { HAZARD } from '../../render/theme.js';

export const MANIFEST = {
  id: 'zero-division', no: '04', title: 'ZERO DIVISION', act: 'II', status: 'production', stage: 'P3',
  bpm: 180, bars: 96, beats: 368, lengthSec: 122.7, levels: [7, 10, 12],
  genre: 'Glitch Hardcore / Artcore', key: 'D minor',
  mood: '혼돈, 계산의 쾌감, 쪼개지고 다시 모이는 세계',
  space: 'recursive subdivision — the arena divides into halves, quarters, eighths and reassembles',
  engine: ['E1', 'E2'], // shared engine extensions this track needs (docs/ENGINE_EXTENSIONS.md)
  art: 'module', // ships its own src/tracks/zero-division/art.js (src/render/track-art.js), not edits to src/render
  doc: 'docs/tracks/04-zero-division.md',
  theme: { id: 'zero-division', name: 'INK + ELECTRIC BLUE', ink: INK, paper: PAPER, accent: '#2F5BFF', accentInk: PAPER, hazard: HAZARD, ground: 'dark',
    motifs: ['division sign', 'recursive subdivision', 'split cover', 'odd-meter grid'],
    ui: { title: 'stencil', aspect: 0.62, cut: [0.5, 0.5], slip: 14, entrance: 'snap' } },
};
