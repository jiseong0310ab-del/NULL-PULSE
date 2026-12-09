// TRACK 02 — SYNAPTIC ERROR : track bundle consumed by the game / preview.
import { AUDIO_META } from './audio-meta.js';
import { SECTIONS, BPM, BARS, MODULATION_BAR } from './score.js';
import { presentation } from './presentation.js';
import { tempo, clearAt, endAt, sources } from './stage-source.js';
import { RHYTHM_DATA } from './rhythm-data.js';
import { applyRhythmData } from '../../chart/rhythm-data.js';
import { THEMES } from '../../render/theme.js';
import { SYNAPTIC_ERROR_RESYNC } from './resync.js';

export { tempo };

const LEVELS = {
  normal: { label: 'NORMAL', level: 5, minWarnSec: 0.77, description: '정박의 피아노를 밟으며 2-step 킥의 교차 빔과 수축하는 링을 피하세요.' },
  hard: { label: 'HARD', level: 8, minWarnSec: 0.67, description: '3+3+2로 압축된 신호를 잇고, 하프타임 브레이크비트를 체인으로 연결하세요.' },
  expert: { label: 'EXPERT', level: 11, minWarnSec: 0.58, description: '과부하된 신경망 — 모든 16분 선율과 6링크 체인, 아홉 번의 PHASE BREAK.' },
};

const difficulties = sources().map(source => {
  const stage = applyRhythmData(source, RHYTHM_DATA.difficulties[source.id], tempo);
  return { id: source.id, ...LEVELS[source.id], chart: stage.chart, rhythm: stage.rhythm, rested: stage.rested };
});

const modulation = tempo.posToSec(MODULATION_BAR, 0);

export const TRACK = {
  id: 'synaptic-error',
  no: '02',
  title: 'SYNAPTIC ERROR',
  bpm: BPM,
  bars: BARS,
  key: 'C# minor → D minor',
  genre: 'Melodic Drum & Bass / Emotional Artcore',
  difficulty: { label: 'NORMAL', level: 5, minWarnBeats: 2, minWarnSec: 0.77 },
  mood: '과부하, 가속, 신경망 폭주',
  space: 'neural mesh overload',
  audio: { ...AUDIO_META, url: new URL(`../../../${AUDIO_META.file}`, import.meta.url).href },
  tempo,
  presentation,
  resync: SYNAPTIC_ERROR_RESYNC,
  theme: THEMES['synaptic-error'],
  // judgement tones follow the key: C# until the modulation, D after it
  sfxRoot: t => (t >= modulation ? 62 : 61),
  sections: SECTIONS.map(s => ({ ...s, start: tempo.posToSec(s.from, 0), end: tempo.posToSec(s.to + 1, 0) })),
  chart: difficulties[0].chart,
  rhythm: difficulties[0].rhythm,
  difficulties,
  sample: { at: tempo.posToSec(17), duration: 12 },
  clearAt,
  endAt,
};
