// Interactive tutorial (six playable lessons) and beat-tap calibration.
//
// Every lesson is a short loop of real music with a visible target. A lesson only advances when
// the player actually performs the action (checked by `lessonPassed` from the run's own data);
// otherwise it repeats with a hint. Nothing here writes a stage record.
import { compileChart } from '../chart/schema.js';
import { toPx } from '../chart/geometry.js';
import { indexChains } from '../chart/rhythm-data.js';

export const AIM_TOLERANCE_DEG = 30;

export const LESSONS = [
  { id: 'drag', title: '상대 좌표 드래그', help: '화면 어디서든 손가락을 끌어 코어를 표적 안으로 옮기세요.',
    retry: '손가락을 떼지 말고 천천히 끌어 보세요.', goal: { x: .74, y: .32, label: 'MOVE HERE' }, beats: 8 },
  { id: 'aim', title: '방향성 더블탭', help: '표적이 있는 쪽을 같은 자리에서 빠르게 두 번 탭하세요. 탭한 방향으로 대시합니다.',
    retry: '코어가 아니라 표적 쪽 화면을 두 번 탭하세요.', goal: { x: .2, y: .28, label: 'DOUBLE-TAP AIM' }, beats: 8 },
  { id: 'flick', title: '플릭', help: '표적 방향으로 손가락을 빠르고 곧게 쓸어 대시하세요.',
    retry: '짧고 빠르게, 표적 방향으로 곧게 쓸어 주세요.', goal: { x: .8, y: .74, label: 'FLICK AIM' }, beats: 8 },
  { id: 'node', title: 'SYNC NODE', help: '사각 프레임이 줄어들어 원에 닫히는 박자에 맞춰 원 안으로 들어가세요.',
    retry: '미리 들어가 기다리지 말고, 프레임이 닫히는 순간 진입하세요.', beats: 8 },
  { id: 'phase', title: 'PHASE BREAK', help: '점선 표시에 서서 기다렸다가, 화살표가 다 그려지는 박자에 빔 너머로 대시하세요.',
    retry: '빔 가까이에서 기다렸다가 박자에 맞춰 빔을 건너 대시하세요.', beats: 9 },
  { id: 'chain', title: 'SIGNAL CHAIN', help: '자라나는 경로의 끝을 따라가며 박자마다 다음 신호를 밟으세요.',
    retry: '첫 신호부터 박자마다 한 칸씩 이동하세요.', beats: 8 },
  { id: 'hold', title: 'HOLD NODE', help: '긴 음표입니다. 박자에 맞춰 원 안으로 들어간 뒤 바깥 호가 다 줄어들 때까지 머무르세요.',
    retry: '박자에 맞춰 들어간 뒤 바깥 호가 사라질 때까지 원 안에 머물러 주세요.', beats: 10 },
];
// Back-compat tuple view for older callers.
export const lessons = LESSONS.map(l => [l.title, l.help]);

export function trainingChart(song, lesson) {
  const tempo = song.tempo;
  const note = (id, type, beat, x, y, extra = {}) => ({ id, type, beat, x, y, at: tempo.beatToSec(beat), warnAt: tempo.beatToSec(beat - 2), cue: 'lesson', ...extra });
  const chart = [], rhythm = [];
  const spec = LESSONS[lesson];
  if (spec.id === 'node') rhythm.push(note('n1', 'node', 3, .66, .4), note('n2', 'node', 5, .34, .56), note('n3', 'node', 7, .64, .66));
  if (spec.id === 'phase') {
    const beams = compileChart([
      { type: 'laser', at: [2, 0], x: .5, y: .42, angles: [0], width: 10, warn: 2.5, dur: .45 },
      { type: 'laser', at: [2, 12], x: .5, y: .5, angles: [0], width: 10, warn: 2.5, dur: .45 },
    ], tempo);
    chart.push(...beams);
    rhythm.push(note('b1', 'phase', 4, .5, .42, { attackId: beams[0].id, angle: 0 }),
      note('b2', 'phase', 7, .5, .5, { attackId: beams[1].id, angle: 0 }));
  }
  if (spec.id === 'chain') {
    const links = [[.3, .62], [.44, .5], [.58, .4], [.72, .3]];
    links.forEach(([x, y], i) => rhythm.push(note('c' + i, 'chain', 3 + i, x, y, {
      previous: i ? 'c' + (i - 1) : undefined, next: i < links.length - 1 ? 'c' + (i + 1) : undefined })));
  }
  if (spec.id === 'hold') {
    rhythm.push(
      note('h1', 'hold', 3, .36, .46, { len: 2, endAt: tempo.beatToSec(5), midi: 74 }),
      note('h2', 'hold', 6.5, .64, .54, { len: 2, endAt: tempo.beatToSec(8.5), midi: 77 }),
    );
  }
  indexChains(rhythm);
  return { chart, rhythm, goal: spec.goal ?? null, section: { start: 0, end: tempo.beatToSec(spec.beats) } };
}

/** Angle (deg) between a dash direction and the direction from the core to the lesson goal. */
export function aimError(goal, rect, from, dx, dy) {
  const [gx, gy] = toPx(rect, goal.x, goal.y);
  const want = Math.atan2(gy - from.y, gx - from.x), got = Math.atan2(dy, dx);
  return Math.abs(Math.atan2(Math.sin(want - got), Math.cos(want - got))) * 180 / Math.PI;
}

export function insideGoal(goal, rect, p, radius = 30) {
  const [gx, gy] = toPx(rect, goal.x, goal.y);
  return Math.hypot(p.x - gx, p.y - gy) <= radius;
}

/**
 * Lesson verdict from what actually happened.
 * log: { reached?: bool, dashes: [{ via:'tap'|'flick', aim:deg }], rhythm: PulseSync }
 */
export function lessonPassed(lesson, log) {
  const id = LESSONS[lesson].id, hits = r => r && [...r.events.values()].filter(e => e.rating !== 'MISS');
  if (id === 'drag') return !!log.reached;
  if (id === 'aim') return log.dashes.some(d => d.via === 'tap' && d.aim <= AIM_TOLERANCE_DEG);
  if (id === 'flick') return log.dashes.some(d => d.via === 'flick' && d.aim <= AIM_TOLERANCE_DEG);
  if (id === 'node' || id === 'phase') return hits(log.rhythm).length >= 1;
  if (id === 'chain') return (log.rhythm?.links ?? 0) >= 1;
  if (id === 'hold') return (log.rhythm?.holds ?? 0) >= 1;
  return false;
}

export function calibrationOffset(samples, currentMs) {
  if (samples.length < 4) return null;
  const sorted = [...samples].sort((a,b)=>a-b), mid = sorted.length >> 1;
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid-1]+sorted[mid])/2;
  return Math.max(-200,Math.min(200,5*Math.round((currentMs-median)/5)));
}

/** Spread of the taps (ms) — a wide spread means the result should not be trusted. */
export function calibrationSpread(samples) {
  if (samples.length < 2) return Infinity;
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  return Math.sqrt(samples.reduce((a, b) => a + (b - mean) ** 2, 0) / samples.length);
}
