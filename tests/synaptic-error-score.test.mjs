// TRACK 02 — SYNAPTIC ERROR: the composition brief, checked against the score.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScore, SECTIONS, BARS, BPM, SEC_PER_STEP, CHORD_SET, chordAt, noteToMidi, stepOf, MODULATION_BAR, MOTIF } from '../src/tracks/synaptic-error/score.js';
import * as LS from '../src/tracks/lost-signal/score.js';

const s = buildScore();
const bar = n => Math.floor(n.pos / 16) + 1;
const scale = (root, extra = []) => new Set([0, 2, 3, 5, 7, 8, 10, ...extra].map(i => (root + i) % 12));
const CS_MINOR = scale(1, [11]);  // C# natural minor + B# (leading tone, raised 7th)
const D_MINOR = scale(2, [11]);   // D natural minor + C# (leading tone)

test('form: 68 bars of 4/4 at 155 BPM ≈ 105.3 s, seven sections exactly as briefed', () => {
  assert.equal(BPM, 155);
  assert.equal(BARS, 68);
  assert.ok(Math.abs(BARS * 16 * SEC_PER_STEP - 105.2903) < 0.001);
  assert.deepEqual(SECTIONS.map(x => [x.name, x.from, x.to]), [
    ['INTRO', 1, 8], ['BUILD', 9, 16], ['DROP A', 17, 32], ['SWITCH', 33, 40], ['BREAK', 41, 48], ['DROP B', 49, 64], ['OUTRO', 65, 68]]);
  let p = 0; for (const c of s.chords) { assert.equal(c.pos, p); p += c.len; }
  assert.equal(p, BARS * 16);
});

test('C# minor until bar 48, D minor from bar 49 (+1 semitone)', () => {
  assert.equal(MODULATION_BAR, 49);
  for (const n of [...s.melody, ...s.counter]) {
    const key = bar(n) >= MODULATION_BAR ? D_MINOR : CS_MINOR;
    // bar 48 is the pivot: A7 (V of D minor) borrows D and C# — D natural is allowed there
    if (bar(n) === 48 && n.midi % 12 === 2) continue;
    assert.ok(key.has(n.midi % 12), `out of key ${n.midi} at bar ${bar(n)}`);
  }
  assert.ok(s.chords.filter(c => bar(c) >= 49).every(c => !c.name.includes('#')), 'no C# minor chord after the modulation');
});

test('DROP B restates the DROP A hook exactly one semitone higher', () => {
  const a = s.melody.filter(n => bar(n) >= 17 && bar(n) <= 32);
  const b = s.melody.filter(n => bar(n) >= 49 && bar(n) <= 64);
  assert.equal(a.length, b.length);
  a.forEach((n, i) => { assert.equal(b[i].pos, n.pos + 32 * 16); assert.equal(b[i].midi, n.midi + 1); });
  assert.ok(s.counter.length >= 32 && s.counter.every(n => bar(n) >= 49 && bar(n) <= 64), 'counter-melody only in DROP B');
});

test('motif S from TRACK 01 is transformed, not copied: compressed, augmented, then D minor', () => {
  // TRACK 01 S = F–Ab–C–(Bb): minor triad up, then the step down to the sus4. Same intervals here.
  const ls = LS.buildScore().melody.filter(n => n.pos < 16).map(n => n.midi);
  const intervals = m => m.slice(1).map((x, i) => x - m[i]);
  const at = (b, st) => s.melody.find(n => n.pos === stepOf(b, st));
  const first = [0, 3, 6, 8].map(st => at(1, st).midi);
  assert.deepEqual(intervals(first), intervals(ls.slice(0, 4)), 'bar 1 = S in C# minor (3+3+2)');
  assert.deepEqual(first, ['C#5', 'E5', 'G#5', 'F#5'].map(noteToMidi));
  // diminution: the hook fires S as a 16th burst (three one-step notes) and leaps an octave
  for (const b of MOTIF.compressed.bars.filter(b => b >= 13)) {
    const burst = [0, 1, 2, 3].map(st => at(b, st)), up = b >= MODULATION_BAR ? 1 : 0;
    assert.ok(burst.slice(0, 3).every(n => n.len === 1), `bar ${b}: compressed burst`);
    assert.deepEqual(burst.map(n => n.midi - up), ['C#5', 'E5', 'G#5', 'C#6'].map(noteToMidi), `bar ${b}: S + octave`);
  }
  // augmentation: half notes in the BREAK
  assert.deepEqual([at(41, 0), at(41, 8), at(42, 0)].map(n => [n.midi, n.len]), [[noteToMidi('C#5'), 8], [noteToMidi('E5'), 8], [noteToMidi('G#5'), 8]]);
  // the outro restates S in D minor and stops on D, unresolved over Dm9
  assert.deepEqual([0, 3, 6, 8].map(st => at(65, st).midi), ['D5', 'F5', 'A5', 'G5'].map(noteToMidi));
  assert.equal(s.lastNote.pos, stepOf(68, 0));
  assert.equal(s.lastNote.midi, noteToMidi('D5'));
  // not a transposed copy of TRACK 01's melody
  const lsHook = LS.buildScore().melody.filter(n => n.pos >= 16 * 16 && n.pos < 20 * 16).map(n => n.pos % 64);
  const seHook = s.melody.filter(n => n.pos >= 16 * 16 && n.pos < 20 * 16).map(n => n.pos % 64);
  assert.notDeepEqual(seHook, lsHook, 'hook rhythm must be its own');
});

test('melody is monophonic, inside the piano range the voicing expects', () => {
  for (let i = 1; i < s.melody.length; i++) assert.ok(s.melody[i].pos >= s.melody[i - 1].pos + s.melody[i - 1].len, `overlap at bar ${bar(s.melody[i])}`);
  for (const n of s.melody) assert.ok(n.midi >= noteToMidi('G#4') - 1 && n.midi <= noteToMidi('C7'), `range ${n.midi}`);
});

test('drums: two-step in the drops, halftime in the SWITCH, quiet BREAK', () => {
  const D = s.drums, at = (arr, b, st) => arr.some(h => h.pos === stepOf(b, st));
  for (const b of [17, 20, 27, 50, 61]) {
    assert.ok(at(D.kick, b, 0) && at(D.kick, b, 10), `bar ${b}: kick on 1 and the "and" of 3`);
    assert.ok(at(D.snare, b, 4) && at(D.snare, b, 12), `bar ${b}: snare on 2 and 4`);
  }
  for (let b = 33; b <= 40; b++) {
    const main = D.snare.filter(h => bar(h) === b && !h.ghost);
    assert.deepEqual(main.map(h => h.pos % 16), [8], `bar ${b}: halftime snare on 3 only`);
  }
  const brk = [...D.kick, ...D.snare, ...D.hat].filter(h => bar(h) >= 42 && bar(h) <= 44);
  assert.equal(brk.length, 0, 'BREAK bars 42–44 are drumless (piano alone)');
  // tape stop: nothing is scheduled in bar 66
  const all = [...s.piano, ...s.bass, ...s.arp, ...Object.values(D).flat()];
  assert.equal(all.filter(n => bar(n) === 66).length, 0);
});

test('every harmony entry is a known voicing and the pivot chord leads into D minor', () => {
  for (const c of s.chords) assert.ok(CHORD_SET[c.name], c.name);
  assert.equal(chordAt(stepOf(48, 8)).name, 'A7');
  assert.equal(chordAt(stepOf(49)).name, 'Dm9');
});

test('arps cover the BUILD, the second half of DROP A, the end of BREAK and all of DROP B', () => {
  const bars = new Set(s.arp.map(bar));
  for (const b of [9, 16, 25, 32, 45, 48, 49, 64]) assert.ok(bars.has(b), `arp in bar ${b}`);
  for (const b of [17, 24, 33, 40, 41, 44]) assert.ok(!bars.has(b), `no arp in bar ${b}`);
});
