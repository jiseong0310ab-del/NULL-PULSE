// TRACK 03 — AFTERLIGHT : composition brief & musical invariants checked against the score.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildScore, SECTIONS, BARS, BPM, SEC_PER_STEP, CHORD_SET, chordAt,
  noteToMidi, stepOf, MOTIF, ECHO_STEPS,
} from '../src/tracks/afterlight/score.js';
import * as LS from '../src/tracks/lost-signal/score.js';
import * as SE from '../src/tracks/synaptic-error/score.js';

const s = buildScore();
const bar = n => Math.floor(n.pos / 16) + 1;
const intervals = midis => midis.slice(1).map((x, i) => x - midis[i]);

// B♭ major (B♭ C D E♭ F G A) + borrowed B♭ minor tones (D♭ G♭ A♭)
const BB_PALETTE = new Set([10, 0, 2, 3, 5, 7, 9, 1, 6, 8]);

test('form: 64 bars of 4/4 at 146 BPM ≈ 105.21 s, seven sections exactly as briefed', () => {
  assert.equal(BPM, 146);
  assert.equal(BARS, 64);
  assert.ok(Math.abs(BARS * 16 * SEC_PER_STEP - 105.205479) < 0.001);
  assert.deepEqual(SECTIONS.map(x => [x.id, x.name, x.from, x.to]), [
    ['dawn', 'DAWN', 1, 8],
    ['glow', 'GLOW', 9, 16],
    ['light-a', 'LIGHT A', 17, 32],
    ['afterimage', 'AFTERIMAGE', 33, 40],
    ['ascent', 'ASCENT', 41, 48],
    ['light-b', 'LIGHT B', 49, 60],
    ['fade', 'FADE', 61, 64],
  ]);
  let p = 0;
  for (const c of s.chords) {
    assert.equal(c.pos, p);
    assert.ok(CHORD_SET[c.name], `unknown chord ${c.name}`);
    p += c.len;
  }
  assert.equal(p, BARS * 16);
});

test('TRACK 02 → TRACK 03 harmonic link: D5 over Dm7 reinterpreted as B♭maj9 major 3rd at bar 4', () => {
  const seLast = SE.buildScore().lastNote;
  const bar1 = s.melody.find(n => n.pos === stepOf(1, 0));
  const bar4 = s.melody.find(n => n.pos === stepOf(4, 0));
  assert.equal(seLast.midi, noteToMidi('D5'));
  assert.equal(bar1.midi, noteToMidi('D5'), 'opens on TRACK 02 final D5');
  assert.equal(chordAt(stepOf(1, 0)).name, 'Dm7');
  assert.equal(bar4.midi, noteToMidi('D5'), 'D5 returns at bar 4');
  assert.equal(chordAt(stepOf(4, 0)).name, 'Bbmaj9', 'D5 becomes the major 3rd of B♭maj9');
});

test('motif S majorization [+4, +3, −2], augmentation, retrograde, and unique hook rhythm', () => {
  const at = (b, st) => s.melody.find(n => n.pos === stepOf(b, st));
  // Augmentation in DAWN bars 5–6: B♭4, D5, F5, E♭5 in half notes (len 8)
  const aug = [at(5, 0), at(5, 8), at(6, 0), at(6, 8)];
  assert.deepEqual(aug.map(n => [n.midi, n.len]), [
    [noteToMidi('Bb4'), 8], [noteToMidi('D5'), 8], [noteToMidi('F5'), 8], [noteToMidi('Eb5'), 8],
  ]);
  assert.deepEqual(intervals(aug.map(n => n.midi)), [4, 3, -2], 'majorized S intervals [+4, +3, −2]');

  // Original 3+3+2 rhythm majorized in LIGHT A & LIGHT B hooks
  for (const b of MOTIF.majorHook.bars) {
    const hook4 = [0, 3, 6, 8].map(st => at(b, st).midi);
    assert.deepEqual(hook4, ['Bb4', 'D5', 'F5', 'Eb5'].map(noteToMidi), `bar ${b} major S`);
    assert.deepEqual(intervals(hook4), [4, 3, -2]);
  }

  // Retrograde S in AFTERIMAGE (bars 33 & 35): E♭5–F5–D5–B♭4 in mirrored 2+3+3 steps
  for (const b of MOTIF.retrograde.bars) {
    const rev = [0, 2, 5, 8].map(st => at(b, st));
    assert.deepEqual(rev.map(n => n.midi), ['Eb5', 'F5', 'D5', 'Bb4'].map(noteToMidi), `bar ${b} retrograde S`);
    assert.deepEqual(rev.slice(0, 3).map(n => n.len), [2, 3, 3], `bar ${b} mirrored 2+3+3 rhythm`);
  }

  // Hook rhythm is original — not copied from TRACK 01 or TRACK 02
  const hookSpan = sc => sc.melody.filter(n => n.pos >= stepOf(17) && n.pos < stepOf(21)).map(n => n.pos - stepOf(17));
  assert.notDeepEqual(hookSpan(s), hookSpan(LS.buildScore()), 'hook rhythm differs from TRACK 01');
  assert.notDeepEqual(hookSpan(s), hookSpan(SE.buildScore()), 'hook rhythm differs from TRACK 02');
});

test('3-step (+12 st) FM bell echo canon & unresolved FADE ending with distant D6 echo', () => {
  assert.equal(ECHO_STEPS, 3);
  const bellAt = pos => s.bell.find(b => b.pos === pos);
  // Every LIGHT A melody note has an exact +3 step, +12 semitone bell echo
  const lightANotes = s.melody.filter(n => bar(n) >= 17 && bar(n) <= 32);
  assert.ok(lightANotes.length >= 60);
  for (const n of lightANotes) {
    const e = bellAt(n.pos + 3);
    assert.ok(e, `missing 3-step echo for melody note at pos ${n.pos}`);
    assert.equal(e.midi, n.midi + 12, `echo must be +12 st at pos ${n.pos}`);
  }
  // FADE ends unresolved on E♭5 at bar 64 step 0, with a solitary distant D6 echo at step 3
  assert.equal(s.lastNote.pos, stepOf(64, 0));
  assert.equal(s.lastNote.midi, noteToMidi('Eb5'), 'FADE melody stops unresolved on E♭5');
  const res = bellAt(stepOf(64, 3));
  assert.ok(res && res.resolutionEcho, 'distant resolution echo present at 64.3');
  assert.equal(res.midi, noteToMidi('D6'), 'resolution echo sounds D6 (major 3rd)');
});

test('harmony, counter-melody, choir, arpeggios, and monophonic piano range', () => {
  for (let i = 1; i < s.melody.length; i++) {
    assert.ok(s.melody[i].pos >= s.melody[i - 1].pos + s.melody[i - 1].len, `melody overlap at bar ${bar(s.melody[i])}`);
  }
  for (const n of [...s.melody, ...s.counter]) {
    assert.ok(BB_PALETTE.has(n.midi % 12), `unexpected pitch ${n.midi} at bar ${bar(n)}`);
    assert.ok(n.midi >= noteToMidi('G4') && n.midi <= noteToMidi('G6'), `range ${n.midi}`);
  }
  // LIGHT B counter-melody & golden ♭VI–♭VII–Vsus4–V climax
  assert.ok(s.counter.length >= 30 && s.counter.every(n => bar(n) >= 49 && bar(n) <= 60));
  assert.deepEqual([57, 58, 59, 60].map(b => chordAt(stepOf(b)).name), ['Gbmaj7', 'Abadd9', 'Fsus4', 'F']);
  // Choir blooms in ASCENT & LIGHT B
  const choirBars = new Set(s.choir.map(bar));
  for (const b of [43, 47, 49, 57, 60]) assert.ok(choirBars.has(b), `choir in bar ${b}`);
  // Arpeggios cover GLOW end, LIGHT A2, ASCENT, LIGHT B
  const arpBars = new Set(s.arp.map(bar));
  for (const b of [13, 16, 25, 32, 41, 48, 49, 60]) assert.ok(arpBars.has(b), `arp in bar ${b}`);
});

test('drums & bar 48 beat-4 silence: drumless DAWN, AFTERIMAGE ride+rim echo, total inhale at 48.12–49.0', () => {
  const D = s.drums;
  const allDrums = Object.values(D).flat();
  assert.equal(allDrums.filter(h => bar(h) <= 8).length, 0, 'DAWN (bars 1–8) is drumless');
  // AFTERIMAGE (33–40): ride on quarter notes + rim on 3-step intervals, zero snares
  assert.equal(D.snare.filter(h => bar(h) >= 33 && bar(h) <= 40).length, 0, 'no snare in AFTERIMAGE');
  assert.ok(D.ride.filter(h => bar(h) >= 33 && bar(h) <= 40).length === 32, 'quarter-note ride in AFTERIMAGE');
  assert.ok(D.rim.filter(h => bar(h) >= 33 && bar(h) <= 40).length === 32, '3-step rim echo in AFTERIMAGE');
  // Bar 48 beat 4 (steps 12..15): NO notes, bells, drums, or arps scheduled inside the silent breath!
  const breathFrom = stepOf(48, 12), breathTo = stepOf(49, 0);
  for (const [name, list] of [['melody', s.melody], ['bell', s.bell], ['arp', s.arp], ['drums', allDrums]]) {
    const inside = list.filter(x => x.pos >= breathFrom && x.pos < breathTo);
    assert.equal(inside.length, 0, `${name} must stay silent in bar 48 beat 4`);
  }
});
