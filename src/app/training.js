import { compileChart } from '../chart/schema.js';

export const lessons = [
  ['상대 좌표 드래그', '손가락을 천천히 끌어 코어를 이동하세요.'],
  ['방향성 더블탭', '코어에서 떨어진 목표 방향을 같은 곳에서 두 번 탭하세요.'],
  ['플릭', '가고 싶은 방향으로 빠르게 쓸어 대시하세요.'],
  ['SYNC NODE', '원이 겹치는 순간 드래그로 표적 안에 진입하세요.'],
  ['PHASE BREAK', 'BRK 빔이 켜지는 박자에 위로 대시해 빔을 건너세요.'],
  ['SIGNAL CHAIN', '화살표를 따라 두 신호에 차례로 진입하세요.'],
];

export function trainingChart(song, lesson) {
  const tempo = song.tempo;
  const note = (id,type,beat,x,y) => ({ id,type,beat,x,y,at:tempo.beatToSec(beat),warnAt:tempo.beatToSec(beat-2) });
  const chart = [], rhythm = [];
  if (lesson === 3) rhythm.push(note('touch','node',4,.65,.52));
  if (lesson === 4) {
    const [beam] = compileChart([{type:'laser', at:[2,0], x:.5,y:.44, angles:[0],width:8,warn:2,dur:.45}],tempo);
    chart.push(beam);
    rhythm.push({...note('break','phase',4,.5,.44), attackId:beam.id, angle:0});
  }
  if (lesson === 5) rhythm.push({...note('a','chain',4,.38,.43),next:'b'},
    {...note('b','chain',6,.59,.52),previous:'a'});
  return { chart,rhythm };
}

export function calibrationOffset(samples, currentMs) {
  if (samples.length < 4) return null;
  const sorted = [...samples].sort((a,b)=>a-b), mid = sorted.length >> 1;
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
  return Math.max(-200,Math.min(200,5*Math.round((currentMs-median)/5)));
}
