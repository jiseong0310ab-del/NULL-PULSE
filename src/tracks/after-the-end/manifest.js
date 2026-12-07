// TRACK 13 — AFTER THE END · manifest (CONCEPT). Metadata only — never import audio, charts or renderers here.
// Not playable: there is no audio, chart or presentation yet, so the library lists it as IN PRODUCTION
// only. Full spec: docs/tracks/13-after-the-end.md. Production steps and the gate for each status change:
// docs/TRACK_PRODUCTION_STANDARD.md. Numbers are production targets and may change in P0
// (order and title are fixed; the id never changes — records are keyed by it).
import { INK, SIGNAL } from '../../render/motifs.js';
import { HAZARD } from '../../render/theme.js';

export const MANIFEST = {
  id: 'after-the-end', no: '13', title: 'AFTER THE END', act: 'CODA', status: 'concept', stage: 'P0',
  bpm: 145, bars: 104, lengthSec: 172.1, levels: [7, 10, 13],
  genre: 'Cinematic Artcore', key: 'F minor → A♭ major',
  mood: '해방, 눈물, 응답 — 끝난 뒤에 다시 시작되는 세계',
  space: 'reconstruction — the coordinate grid of TRACK 01 is rebuilt on paper, the signal arc redrawn',
  engine: ['E3', 'E6'], // shared engine extensions this track needs (docs/ENGINE_EXTENSIONS.md)
  art: 'module', // ships its own src/tracks/after-the-end/art.js (src/render/track-art.js), not edits to src/render
  doc: 'docs/tracks/13-after-the-end.md',
  theme: { id: 'after-the-end', name: 'ASH PAPER + HOT PINK / ASH', ink: INK, paper: '#F4F1EA', accent: SIGNAL, second: '#8C8A85', accentInk: INK, hazard: HAZARD, ground: 'paper',
    motifs: ['redrawn signal arc', 'rebuilt coordinate grid', 'ash', 'dawn horizon'],
    ui: { title: 'fill', aspect: 0.72, cut: [0.55, 0.73], slip: 0, entrance: 'drift' } },
};
