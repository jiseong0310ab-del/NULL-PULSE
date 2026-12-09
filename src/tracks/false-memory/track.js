// TRACK 05 — FALSE MEMORY : track bundle consumed by the game / preview / tools.
//
// An EXTERNAL RECORDING (E8): nothing here was composed. Layers kept apart so any one can be redone
// alone (docs/tracks/05-false-memory.md §6):
//   audio        assets/audio/false-memory.mp3 (byte-identical upload) + audio-meta.js (hash, sync
//                onset, playbackGainDb, provenance — licence UNVERIFIED)
//   analysis     analysis/*.json (tools/audio-intel/analyze.py) → analysis-data.js
//   tempo map    analysis.js TEMPO (E8 AnchorTempoMap over the measured beats, E1 2/4 bar 36)
//   events       analysis.js buildScore() — detected events only, in the shared cue vocabulary
//   attack chart charts.js (E3 RECALL of the recording's own repetitions)
//   notes        rhythm.js selection → rhythm-data.js (generated, keyed by stageKey)
//   visuals      presentation.js (in play) + art.js (album, backdrop, result posters)
// CHART_VERSION names the chart generation, the audio it was synced against and the tempo model;
// records are stamped with it (records.chartTag) and a test fails when the committed audio's hash
// or the analysis no longer match.
import { AUDIO_META } from './audio-meta.js';
import { SECTIONS, BPM, BARS, KEY } from './analysis.js';
import { MANIFEST } from './manifest.js';
import { presentation } from './presentation.js';
import { tempo, clearAt, endAt, sources } from './stage-source.js';
import { RHYTHM_DATA } from './rhythm-data.js';
import { applyRhythmData } from '../../chart/rhythm-data.js';
import { FALSE_MEMORY_RESYNC } from './resync.js';

export { tempo };

/** Chart generation ↔ audio it was synced to. Bump `chart` on a re-chart; `audio` must equal AUDIO_META.mp3Sha256_16. */
export const CHART_VERSION = { chart: 1, audio: '2f800e4dfaee2bb7', tempo: 'anchor-1' };

const LEVELS = {
  normal: {
    label: 'NORMAL',
    level: 5,
    minWarnSec: 0.95,
    description: '기억은 조금씩 틀립니다. 점선 윤곽은 기억일 뿐 — 판정은 실선 예고만. 목소리를 따라 걸으세요.',
  },
  hard: {
    label: 'HARD',
    level: 9,
    minWarnSec: 0.7,
    description: '돌아온 공격 넷 중 둘이 다른 자리에 옵니다. 킥과 스네어, 드롭의 잔상, 건반의 연쇄.',
  },
  expert: {
    label: 'EXPERT',
    level: 12,
    minWarnSec: 0.55,
    description: '모든 기억이 좌우로 뒤집혀 돌아옵니다. 드롭의 모든 킥과 스네어, 하이햇 연쇄, 클라이맥스의 재구성.',
  },
};

const difficulties = sources().map(source => {
  const stage = applyRhythmData(source, RHYTHM_DATA.difficulties[source.id], tempo);
  return { id: source.id, ...LEVELS[source.id], chart: stage.chart, rhythm: stage.rhythm, rested: stage.rested };
});

export const TRACK = {
  id: 'false-memory',
  no: '05',
  title: 'FALSE MEMORY',
  bpm: BPM,
  bars: BARS,
  key: KEY,
  genre: MANIFEST.genre,
  difficulty: { label: 'NORMAL', level: 5, minWarnBeats: 2.25, minWarnSec: 0.95 },
  mood: MANIFEST.mood,
  space: MANIFEST.space,
  audio: { ...AUDIO_META, url: new URL(`../../../${AUDIO_META.file}`, import.meta.url).href },
  tempo,
  presentation,
  resync: FALSE_MEMORY_RESYNC,
  theme: MANIFEST.theme,
  chartVersion: CHART_VERSION,
  // F4 (65): the judgement tones sit on the tonic of F minor (the recording's measured key)
  sfxRoot: () => 65,
  sections: SECTIONS.map(s => ({ ...s, start: tempo.posToSec(s.from, 0), end: tempo.posToSec(s.to + 1, 0) })),
  chart: difficulties[0].chart,
  rhythm: difficulties[0].rhythm,
  difficulties,
  // DÉJÀ VU bar 17: the intro's piano coming back with the held A♭ (the library's preview rule: whole bars from bar 17)
  sample: { at: tempo.posToSec(17), duration: 12 },
  clearAt,
  endAt,
};
