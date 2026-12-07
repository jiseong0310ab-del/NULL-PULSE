import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScore, SECTIONS, BARS, SEC_PER_STEP, CHORD_SET, chordAt, noteToMidi, stepOf } from '../src/tracks/lost-signal/score.js';

const s = buildScore();
const F_MINOR = new Set([5, 7, 8, 10, 0, 1, 3]); // F G Ab Bb C Db Eb
const bar = n => Math.floor(n.pos / 16) + 1;

test('form: 48 bars of 4/4 at 130 BPM ≈ 88.6 s, six sections exactly as briefed', () => {
  assert.equal(BARS, 48);
  assert.ok(Math.abs(BARS * 16 * SEC_PER_STEP - 88.615) < 0.001);
  assert.deepEqual(SECTIONS.map(x => [x.name, x.from, x.to]), [
    ['INTRO', 1, 8], ['BUILD', 9, 16], ['DROP', 17, 28], ['BREAKDOWN', 29, 36], ['FINAL DROP', 37, 44], ['OUTRO', 45, 48]]);
  // every bar has harmony, contiguous, no gaps
  let p = 0; for (const c of s.chords) { assert.equal(c.pos, p); p += c.len; }
  assert.equal(p, BARS * 16);
});

test('melody stays in F minor (E♮ only as the leading tone over C / C7 / C/E)', () => {
  for (const n of s.melody) {
    const pc = n.midi % 12;
    if (F_MINOR.has(pc)) continue;
    assert.equal(pc, 4, `out of key ${n.midi} at bar ${bar(n)}`);
    assert.ok(['C', 'C7', 'C/E', 'Csus4'].includes(chordAt(n.pos).name), `E natural outside dominant at bar ${bar(n)}`);
  }
});

test('melody is monophonic and never crosses the bar line', () => {
  const sorted = [...s.melody].sort((a, b) => a.pos - b.pos);
  for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i].pos >= sorted[i - 1].pos + sorted[i - 1].len, `overlap at bar ${bar(sorted[i])}`);
  for (const n of s.melody) assert.ok((n.pos % 16) + n.len <= 16 || bar(n) === 45, `bar-line crossing at bar ${bar(n)}`);
});

test('motif S (F–Ab–C in 3+3+2) is stated, sequenced, inverted and dissolved', () => {
  const at = (b, st) => s.melody.find(n => n.pos === stepOf(b, st));
  const motif = b => [at(b, 0), at(b, 3), at(b, 6)].map(n => n && n.midi);
  const S = ['F5', 'Ab5', 'C6'].map(noteToMidi);
  for (const b of [1, 5, 9, 12, 13, 17, 21, 33, 37, 46]) assert.deepEqual(motif(b), S, `motif missing in bar ${b}`);
  assert.deepEqual(motif(29), ['C6', 'Ab5', 'F5'].map(noteToMidi), 'breakdown must open with the inversion');
  assert.deepEqual(motif(43), ['F6', 'Ab6', 'C7'].map(noteToMidi), 'climax lifts the motif an octave');
  // outro: 3 notes → 2 → 1
  const count = b => s.melody.filter(n => bar(n) === b).length;
  assert.deepEqual([count(46), count(47), count(48)], [3, 2, 1]);
  assert.equal(s.lastNote.pos, stepOf(48, 0));
});

test('hook has an antecedent (ends on C) and a consequent (ends on F)', () => {
  const last = b => s.melody.filter(n => bar(n) === b).at(-1).midi % 12;
  assert.equal(last(18), 0);  // C
  assert.equal(last(20), 5);  // F
  assert.equal(last(40), 5);  // final drop resolves the same way
});

test('strong-beat semitone rubs against the pad only where intended (suspensions / #11)', () => {
  const INTENDED = new Set(['3:8', '6:12', '7:8', '8:4', '29:8', '34:8']);
  for (const n of [...s.melody, ...s.lead]) {
    const st = n.pos % 16; if (st % 4 || n.len < 2) continue;
    const c = chordAt(n.pos), pcs = new Set(CHORD_SET[c.name].arp.map(m => m % 12));
    if (pcs.has(n.midi % 12)) continue;
    const rub = CHORD_SET[c.name].pad.some(p => [1, 11].includes(((n.midi - p) % 12 + 12) % 12));
    if (rub) assert.ok(INTENDED.has(`${bar(n)}:${st}`), `unintended rub bar ${bar(n)} step ${st}`);
  }
});

test('arrangement: instruments enter where the brief says', () => {
  const first = arr => Math.min(...arr.map(n => bar(n)));
  assert.equal(first(s.arp), 9, 'arpeggio enters at BUILD');
  assert.equal(first(s.drums.hat), 9, 'drums enter at BUILD');
  assert.equal(first(s.lead), 17, 'lead enters at DROP');
  assert.ok(s.drums.kick.every(k => bar(k) < 29 || bar(k) > 32), 'no kick in the first half of BREAKDOWN');
  assert.ok(s.arp.every(n => bar(n) < 29 || bar(n) > 36), 'arp rests during BREAKDOWN');
  assert.ok(s.lead.every(n => bar(n) < 29 || bar(n) > 36), 'lead rests during BREAKDOWN (piano only)');
  assert.ok(s.drums.kick.every(k => bar(k) <= 45), 'no drums after the final impact');
  // the bar-16 / bar-36 pre-drop gap is silent in drums, bass and arp
  for (const g of [16, 36]) {
    const inGap = n => n.pos >= stepOf(g, 14) && n.pos < stepOf(g + 1);
    for (const part of [s.drums.kick, s.drums.snare, s.drums.hat, s.bass, s.arp]) assert.ok(!part.some(inGap), `gap not silent in bar ${g}`);
  }
});

test('final drop is rhythmically denser than the first drop (complex rhythm)', () => {
  const per = (arr, a, b) => arr.filter(n => bar(n) >= a && bar(n) <= b).length / (b - a + 1);
  assert.ok(per(s.drums.kick, 37, 44) > per(s.drums.kick, 17, 28));
  assert.ok(s.arp.some(n => n.layer === 'poly'), 'polyrhythmic arp layer present');
  assert.ok(s.lead.some(n => n.voice === 'harmony' && bar(n) >= 37), 'harmonised lead in final drop');
});

test('every event sits on the 32nd-note grid (chart sync depends on it)', () => {
  const all = [...s.melody, ...s.piano, ...s.lead, ...s.bass, ...s.arp, ...Object.values(s.drums).flat()];
  for (const n of all) assert.ok(Number.isInteger(n.pos * 2), `off-grid event at ${n.pos}`);
});
