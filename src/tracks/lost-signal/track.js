// TRACK 01 — LOST SIGNAL : track bundle consumed by the game / preview.
import { TempoMap } from '../../engine/tempo-map.js';
import { compileChart } from '../../chart/schema.js';
import { AUDIO_META } from './audio-meta.js';
import { LOST_SIGNAL_CHART } from './chart.js';
import { SECTIONS, BPM, BARS } from './score.js';

export const tempo = new TempoMap({ bpm: BPM, beatsPerBar: 4 });

export const TRACK = {
  id: 'lost-signal',
  no: '01',
  title: 'LOST SIGNAL',
  bpm: BPM,
  bars: BARS,
  key: 'F minor',
  genre: 'Emotional Electronic / Piano Glitch',
  difficulty: { label: 'NORMAL', level: 4, minWarnBeats: 2, minWarnSec: 0.9 },
  mood: '고독, 잃어버린 신호, 몽환적인 긴장감',
  space: 'collapsing digital coordinate space',
  audio: { ...AUDIO_META, url: new URL(`../../../${AUDIO_META.file}`, import.meta.url).href },
  tempo,
  sections: SECTIONS.map(s => ({ ...s, start: tempo.posToSec(s.from, 0), end: tempo.posToSec(s.to + 1, 0) })),
  chart: compileChart(LOST_SIGNAL_CHART, tempo),
  // the clear moment: the last piano note (bar 48 downbeat)
  clearAt: tempo.posToSec(48, 0),
  endAt: tempo.posToSec(BARS + 1, 0),
};
