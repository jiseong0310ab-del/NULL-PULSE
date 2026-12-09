// TRACK 04 — ZERO DIVISION : track bundle consumed by the game / preview / tools.
//
// Layers kept apart so any one can be remastered alone (docs/tracks/04-zero-division.md §7):
//   audio        assets/audio/zero-division.mp3 + audio-meta.js (hash, length, sync onset)
//   tempo map    score.js TEMPO (E1 METER MAP: DIVISION 49–64 = 7/8 + 5/8)
//   events       score.js buildScore() (every cue the charts and the art follow)
//   attack chart charts.js (E2 DIVISION ZONES, lasers, PHASE BREAK beams)
//   notes        rhythm.js selection → rhythm-data.js (generated, keyed by stageKey)
//   visuals      presentation.js (in play) + art.js (album, backdrop, result posters)
// CHART_VERSION names the chart generation and the audio it was synced against; a test fails when
// the committed audio's hash no longer matches (tests/zero-division-stage.test.mjs).
import { AUDIO_META } from './audio-meta.js';
import { SECTIONS, BPM, BARS, KEY } from './score.js';
import { MANIFEST } from './manifest.js';
import { presentation } from './presentation.js';
import { tempo, clearAt, endAt, sources } from './stage-source.js';
import { RHYTHM_DATA } from './rhythm-data.js';
import { applyRhythmData } from '../../chart/rhythm-data.js';
import { ZERO_DIVISION_RESYNC } from './resync.js';

export { tempo };

/** Chart generation ↔ audio it was synced to. Bump `chart` on a re-chart; `audio` must equal AUDIO_META.mp3Sha256_16. */
export const CHART_VERSION = { chart: 1, audio: '1ef5c014b616cfc0', tempo: 'meter-map-1' };

const LEVELS = {
  normal: {
    label: 'NORMAL',
    level: 7,
    minWarnSec: 0.75,
    description: '세계가 반으로, 넷으로 나뉩니다. 열린 칸을 찾아 서고, 분할 피아노와 리드를 따라 걸으세요.',
  },
  hard: {
    label: 'HARD',
    level: 10,
    minWarnSec: 0.55,
    description: '여덟 칸 분할과 킥·스네어의 겹박. 7/8과 5/8의 그룹을 따라 노드를 밟고 여섯 번의 PHASE BREAK.',
  },
  expert: {
    label: 'EXPERT',
    level: 12,
    minWarnSec: 0.45,
    description: '안전 지대가 미끄러집니다. 움직이는 나머지 칸, 홀수 박자 전체 리드, 여덟 번의 PHASE BREAK.',
  },
};

const difficulties = sources().map(source => {
  const stage = applyRhythmData(source, RHYTHM_DATA.difficulties[source.id], tempo);
  return { id: source.id, ...LEVELS[source.id], chart: stage.chart, rhythm: stage.rhythm, rested: stage.rested };
});

export const TRACK = {
  id: 'zero-division',
  no: '04',
  title: 'ZERO DIVISION',
  bpm: BPM,
  bars: BARS,
  key: `${KEY} · D Dorian`,
  genre: 'Glitch Hardcore / Artcore',
  difficulty: { label: 'NORMAL', level: 7, minWarnBeats: 2.25, minWarnSec: 0.75 },
  mood: MANIFEST.mood,
  space: MANIFEST.space,
  audio: { ...AUDIO_META, url: new URL(`../../../${AUDIO_META.file}`, import.meta.url).href },
  tempo,
  presentation,
  resync: ZERO_DIVISION_RESYNC,
  theme: MANIFEST.theme,
  chartVersion: CHART_VERSION,
  // D4 (62): the judgement tones sit on the tonic of D minor (as SYNAPTIC ERROR's D-minor ending)
  sfxRoot: () => 62,
  sections: SECTIONS.map(s => ({ ...s, start: tempo.posToSec(s.from, 0), end: tempo.posToSec(s.to + 1, 0) })),
  chart: difficulties[0].chart,
  rhythm: difficulties[0].rhythm,
  difficulties,
  // QUOTIENT bar 17: the division lead's first call (the library's preview rule: whole bars from bar 17)
  sample: { at: tempo.posToSec(17), duration: 12 },
  clearAt,
  endAt,
};
