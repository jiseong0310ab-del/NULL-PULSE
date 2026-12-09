// TRACK 03 — AFTERLIGHT : track bundle consumed by the game / preview / tools.
import { AUDIO_META } from './audio-meta.js';
import { SECTIONS, BPM, BARS } from './score.js';
import { presentation } from './presentation.js';
import { tempo, clearAt, endAt, sources } from './stage-source.js';
import { RHYTHM_DATA } from './rhythm-data.js';
import { applyRhythmData } from '../../chart/rhythm-data.js';
import { THEMES } from '../../render/theme.js';
import { AFTERLIGHT_RESYNC } from './resync.js';

export { tempo };

const LEVELS = {
  normal: {
    label: 'NORMAL',
    level: 5,
    minWarnSec: 1.02,
    description: '빛의 지평선 위에서 피아노 선율과 HOLD NODE를 따라 걸으며 잔상 빔을 피하세요.',
  },
  hard: {
    label: 'HARD',
    level: 8,
    minWarnSec: 0.80,
    description: '벨 메아리를 밟는 ECHO LINK와 두 번 되돌아오는 잔상 광선, 여섯 번의 PHASE BREAK.',
  },
  expert: {
    label: 'EXPERT',
    level: 11,
    minWarnSec: 0.60,
    description: '세 번의 잔상 회랑과 긴 HOLD NODE, 고스트 브레이크 체인, 여덟 번의 PHASE BREAK.',
  },
};

const difficulties = sources().map(source => {
  const stage = applyRhythmData(source, RHYTHM_DATA.difficulties[source.id], tempo);
  return { id: source.id, ...LEVELS[source.id], chart: stage.chart, rhythm: stage.rhythm, rested: stage.rested };
});

export const TRACK = {
  id: 'afterlight',
  no: '03',
  title: 'AFTERLIGHT',
  bpm: BPM,
  bars: BARS,
  key: 'B♭ Major',
  genre: 'Emotional Artcore / Ambient Breaks',
  difficulty: { label: 'NORMAL', level: 5, minWarnBeats: 2.5, minWarnSec: 1.03 },
  mood: '찬란한 노스텔지어, 여운, 사라지지 않는 빛',
  space: 'radiant summer horizon & memory collage',
  audio: { ...AUDIO_META, url: new URL(`../../../${AUDIO_META.file}`, import.meta.url).href },
  tempo,
  presentation,
  resync: AFTERLIGHT_RESYNC,
  theme: THEMES.afterlight,
  // B♭3 (58): PERFECT sounds B♭4 → F5, warm consonant major feedback in key
  sfxRoot: () => 58,
  sections: SECTIONS.map(s => ({ ...s, start: tempo.posToSec(s.from, 0), end: tempo.posToSec(s.to + 1, 0) })),
  chart: difficulties[0].chart,
  rhythm: difficulties[0].rhythm,
  difficulties,
  sample: { at: tempo.posToSec(17), duration: 12 },
  clearAt,
  endAt,
};
