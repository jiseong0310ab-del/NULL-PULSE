// TRACK 01 — LOST SIGNAL : track bundle consumed by the game / preview.
import { TempoMap } from '../../engine/tempo-map.js';
import { compileChart } from '../../chart/schema.js';
import { AUDIO_META } from './audio-meta.js';
import { LOST_SIGNAL_CHART } from './chart.js';
import { SECTIONS, BPM, BARS } from './score.js';
import { HARD, EXPERT } from './challenges.js';
import { presentation } from './presentation.js';

import { rests } from './rhythm-rests.js';
import { lostSignalRhythm } from './rhythm.js';

export const tempo = new TempoMap({ bpm: BPM, beatsPerBar: 4 });

const normal = compileChart(LOST_SIGNAL_CHART, tempo);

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
  sections: SECTIONS.map(s => ({ ...s, start: tempo.posToSec(s.from, 0), end: tempo.posToSec(s.to + 1, 0) })),
  chart: normal,
  difficulties: [
    { id: 'normal', label: 'NORMAL', level: 4, minWarnSec: 0.9, chart: normal, description: '긴 예고를 따라 이동과 회피를 익히세요.' },
    { id: 'hard', label: 'HARD', level: 7, minWarnSec: 0.9, chart: compileChart(HARD, tempo), description: '이동하는 틈을 읽고 교차하는 빔을 돌파하세요.' },
    { id: 'expert', label: 'EXPERT', level: 10, minWarnSec: 0.8, chart: compileChart(EXPERT, tempo), description: '엇박의 궤적 사이로 파고들어 저스트 대시를 노리세요.' },
  ],
  sample: { at: tempo.posToSec(17), duration: 11 },
  // the clear moment: the last piano note (bar 48 downbeat)
  clearAt: tempo.posToSec(48, 0),
  endAt: tempo.posToSec(BARS + 1, 0),
};

for (const difficulty of TRACK.difficulties) {
  const [snare] = compileChart([{ type: 'laser', at: [22,4], x:.49, y:.46, angles:[0],
    cue:'snare', warn:2.5, dur:.36, width:10 }], tempo);
  snare.id = 'backbeat-22';
  difficulty.chart = [...difficulty.chart,snare].sort((a,b)=>a.tHit-b.tHit);
  difficulty.rhythm = lostSignalRhythm(difficulty.id, difficulty.chart, tempo);
  const phase = new Set(difficulty.rhythm.filter(n => n.type === 'phase').map(n => n.attackId));
  difficulty.chart = difficulty.chart.filter(e => phase.has(e.id) || !rests[difficulty.id].has(e.at.join('.') + '.' + e.type))
    .map(e => phase.has(e.id) ? { ...e, angles: [e.angles[0]] } : e.type === 'ring' ? { ...e, x: .78, y: .22, r0: .12 } : e);
}
TRACK.chart = TRACK.difficulties[0].chart;
