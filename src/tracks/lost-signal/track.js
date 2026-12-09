// TRACK 01 — LOST SIGNAL : track bundle consumed by the game / preview.
import { AUDIO_META } from './audio-meta.js';
import { SECTIONS, BPM, BARS } from './score.js';
import { presentation } from './presentation.js';
import { tempo, clearAt, endAt, sources } from './stage-source.js';
import { RHYTHM_DATA } from './rhythm-data.js';
import { applyRhythmData } from '../../chart/rhythm-data.js';
import { THEMES } from '../../render/theme.js';
import { LOST_SIGNAL_RESYNC } from './resync.js';

export { tempo };

const LEVELS = {
  normal: { label: 'NORMAL', level: 4, minWarnSec: 0.9, description: '정박의 멜로디를 따라 이동하며 긴 예고로 회피를 익히세요.' },
  hard: { label: 'HARD', level: 7, minWarnSec: 0.9, description: '3+3+2 엇박의 신호를 연결하고 이동하는 틈 사이로 빔을 돌파하세요.' },
  expert: { label: 'EXPERT', level: 10, minWarnSec: 0.8, description: '모든 선율을 밟으며 연속 대시로 빔을 관통하세요.' },
};

const difficulties = sources().map(source => {
  const stage = applyRhythmData(source, RHYTHM_DATA.difficulties[source.id], tempo);
  return { id: source.id, ...LEVELS[source.id], chart: stage.chart, rhythm: stage.rhythm, rested: stage.rested };
});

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
  presentation,
  resync: LOST_SIGNAL_RESYNC,
  theme: THEMES['lost-signal'],
  sfxRoot: () => 65, // F
  sections: SECTIONS.map(s => ({ ...s, start: tempo.posToSec(s.from, 0), end: tempo.posToSec(s.to + 1, 0) })),
  chart: difficulties[0].chart,
  rhythm: difficulties[0].rhythm,
  difficulties,
  sample: { at: tempo.posToSec(17), duration: 11 },
  // the clear moment: the last piano note (bar 48 downbeat)
  clearAt,
  endAt,
};
