import test from 'node:test';
import assert from 'node:assert/strict';
import { resultPoster } from '../src/render/posters.js';
import { SvgPen } from '../src/render/pen.js';
import { posterName } from '../src/app/share.js';
import { indexChains } from '../src/chart/rhythm-data.js';
import { noteName } from '../src/render/pulse-notes.js';

const record = {
  rank: 'A', score: 902150, title: 'LOST SIGNAL', no: '01', difficulty: 'HARD', level: 7, progress: 1, syncRate: 0.9021,
  accuracy: 0.92, counts: { PERFECT: 101, GREAT: 26, GOOD: 5, MISS: 3 }, early: 40, late: 31, maxCombo: 88, phaseBreaks: 5, phases: 6, hits: 1,
  accent: '#B6FF2E', date: '2026.12.07',
};

test('result poster sets the judgement record as data, in the track accent', () => {
  const pen = new SvgPen();
  resultPoster(pen, 1080, 1350, 1e9, record);
  const svg = pen.svg(1080, 1350);
  for (const text of ['ACCURACY 92.0%', 'SYNC RATE 90.2%', 'PERFECT 101', 'GREAT 26', 'GOOD 5', 'MISS 3', 'EARLY 40', 'LATE 31', 'MAX COMBO 88', 'PHASE BREAK 5/6', 'HIT 1', 'TR.01 LOST SIGNAL / HARD LV7'])
    assert.ok(svg.includes(text), text);
  assert.ok(svg.includes('#B6FF2E'), 'accent colour is used');
});

test('practice poster has no rank and an older-style record still renders', () => {
  const pen = new SvgPen();
  resultPoster(pen, 320, 400, 1e9, { practice: true, score: 0, title: 'LOST SIGNAL' });
  assert.ok(pen.svg(320, 400).includes('PRACTICE RUN'));
});

test('poster file names are stable and safe', () => {
  assert.equal(posterName(record, new Date('2026-12-07T10:00:00Z')), 'nullpulse-01-lost-signal-hard-A-0902150-20261207.png');
  assert.equal(posterName({ ...record, practice: true }, new Date('2026-12-07T10:00:00Z')), 'nullpulse-01-lost-signal-hard-practice-20261207.png');
});

test('chain links are numbered along their path; note names follow MIDI', () => {
  const notes = indexChains([
    { id: 'a', type: 'chain', next: 'b' }, { id: 'b', type: 'chain', previous: 'a', next: 'c' }, { id: 'c', type: 'chain', previous: 'b' },
    { id: 'n', type: 'node' },
  ]);
  assert.deepEqual(notes.map(n => [n.link, n.links]), [[1, 3], [2, 3], [3, 3], [undefined, undefined]]);
  assert.equal(noteName(61), 'C#4');
  assert.equal(noteName(77), 'F5');
});

test('TRACK 02 brings its own result composition: the heart is completed as far as the run stayed in sync', () => {
  const se = { ...record, title: 'SYNAPTIC ERROR', no: '02', track: 'synaptic-error' };
  const draw = o => { const pen = new SvgPen(); resultPoster(pen, 1080, 1350, 1e9, o); return pen.svg(1080, 1350); };
  const shared = draw(record), own = draw(se);
  assert.ok(own.includes('SYNAPSE 25/28'), 'SYNC RATE 90.2% → 25 of 28 heart segments');
  assert.ok(!shared.includes('SYNAPSE'), 'other tracks keep the shared rank figures');
  assert.ok(own.includes('TR.02 SYNAPTIC ERROR / HARD LV7') && own.includes('ACCURACY 92.0%'), 'the record block is shared');
  for (const rank of ['S', 'B', 'C', 'F']) assert.ok(draw({ ...se, rank }).includes('SYNAPSE'), rank);
  assert.ok(draw({ ...se, practice: true }).includes('SYNAPSE 00/28'));
});

test('TRACK 01 result: the signal stays connected as far as the run stayed in sync; only S restores the lost piece', () => {
  const ls = { ...record, track: 'lost-signal' };
  const draw = o => { const pen = new SvgPen(); resultPoster(pen, 1080, 1350, 1e9, o); return pen.svg(1080, 1350); };
  assert.ok(draw(ls).includes('SIGNAL 16/18'), 'SYNC RATE 90.2% → 16 of 18 segments');
  assert.ok(draw({ ...ls, rank: 'S', syncRate: 0.99 }).includes('SIGNAL RESTORED 18/18'));
  assert.ok(!draw({ ...ls, rank: 'A', syncRate: 0.999 }).includes('RESTORED'), 'below S the lost piece stays lost (at most 17/18)');
  assert.ok(draw({ ...ls, rank: 'F', syncRate: 0.05 }).includes('SIGNAL 02/18'));
  assert.ok(!/SIGNAL (\d\d\/18|RESTORED)/.test(draw({ ...ls, practice: true })), 'a practice run is not a reading of the signal');
  assert.ok(draw(ls).includes('TR.01 LOST SIGNAL / HARD LV7'), 'the record block is shared');
});

test('TRACK 03 AFTERLIGHT: daylight album art and memory-restoration result poster (no gold text on paper)', async () => {
  const { afterlightArt } = await import('../src/render/posters.js');
  const artPen = new SvgPen();
  afterlightArt(artPen, 640);
  const artSvg = artPen.svg(640, 640, 'AFTERLIGHT');
  assert.ok(artSvg.includes('#F7F8F6') && artSvg.includes('#C2A15E') && artSvg.includes('#BCD3E6') && artSvg.includes('#101418'));
  assert.ok(artSvg.includes('TR.03  146 BPM') && artSvg.includes('Bb4') && artSvg.includes('Eb5'));
  // Every <text> element on paper must use Ink #101418, never Faded Gold #C2A15E
  assert.ok(!/<text[^>]*fill="#C2A15E"/i.test(artSvg), 'no gold text on paper in album art');

  const al = { ...record, title: 'AFTERLIGHT', no: '03', track: 'afterlight', accent: '#C2A15E', level: 8 };
  const draw = o => { const pen = new SvgPen(); resultPoster(pen, 1080, 1350, 1e9, o); return pen.svg(1080, 1350); };
  const svgA = draw(al);
  assert.ok(svgA.includes('MEMORY 16/18'), 'SYNC RATE 90.2% → 16/18 memory units');
  assert.ok(svgA.includes('#F7F8F6'), 'rank A uses AFTERLIGHT daylight paper');
  assert.ok(!/<text[^>]*fill="#C2A15E"/i.test(svgA), 'no gold text on daylight paper in result poster');
  assert.ok(draw({ ...al, rank: 'S', syncRate: 0.99 }).includes('MEMORY RESTORED 18/18'));
  assert.ok(!draw({ ...al, rank: 'A', syncRate: 0.999 }).includes('RESTORED'), 'below S stays unfinished');
  assert.ok(draw({ ...al, rank: 'F', syncRate: 0.05 }).includes('MEMORY 02/18'));
  assert.ok(!/MEMORY (\d\d\/18|RESTORED)/.test(draw({ ...al, practice: true })), 'practice does not report memory score');
  assert.ok(svgA.includes('TR.03 AFTERLIGHT / HARD LV8'));
});
