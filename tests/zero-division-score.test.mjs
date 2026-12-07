// TRACK 04 — ZERO DIVISION : composition brief and musical invariants checked against the score,
// plus the shipped render (audio-meta, and with ffmpeg the decoded MP3's loudness, peaks and sync).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  buildScore, SECTIONS, BARS, BPM, BEATS, STEPS, METERS, TEMPO, SEC_PER_STEP, CHORD_SET, CHORDS, chordAt,
  noteToMidi, stepOf, barSteps, barOf, SPLIT_S, REASSEMBLED_S, LAST_NOTE,
} from '../src/tracks/zero-division/score.js';
import * as AL from '../src/tracks/afterlight/score.js';
import { AUDIO_META } from '../src/tracks/zero-division/audio-meta.js';
import { measureTrack, decodeMp3 } from '../tools/measure-audio.mjs';

const s = buildScore();
const N = noteToMidi;
const inBars = (list, a, b) => list.filter(n => barOf(n.pos) >= a && barOf(n.pos) <= b);
const figure = (list, bar) => list.filter(n => barOf(n.pos) === bar).map(n => [n.pos - stepOf(bar), n.midi]);

test('form: 96 bars = 368 beats at 180 BPM (122.667 s), DIVISION alternates 7/8 and 5/8', () => {
  assert.equal(BPM, 180);
  assert.equal(BARS, 96);
  assert.equal(BEATS, 368);
  assert.equal(STEPS, 1472);
  assert.ok(Math.abs(STEPS * SEC_PER_STEP - 122.666667) < 1e-5);
  assert.deepEqual(SECTIONS.map(x => [x.id, x.from, x.to]), [
    ['init', 1, 8], ['quotient', 9, 24], ['remainder', 25, 32], ['divide', 33, 48],
    ['division', 49, 64], ['null', 65, 72], ['zero', 73, 92], ['outro', 93, 96],
  ]);
  for (let bar = 1; bar <= BARS; bar++) {
    const want = bar >= 49 && bar <= 64 ? (bar % 2 ? 14 : 10) : 16;
    assert.equal(barSteps(bar), want, `bar ${bar}`);
  }
  assert.deepEqual(METERS.at(-1), { bar: 65, beats: 4 });
  assert.equal(stepOf(49), 768);
  assert.equal(stepOf(65), 960);           // 48 × 16 + 8 × 14 + 8 × 10
  assert.ok(Math.abs(TEMPO.posToSec(65) - 80) < 1e-9);
  assert.ok(Math.abs(TEMPO.posToSec(BARS + 1) - 122.666667) < 1e-5);
  // the chords tile the song exactly
  let p = 0;
  for (const c of CHORDS) { assert.equal(c.pos, p); assert.ok(c.name === 'N' || CHORD_SET[c.name], c.name); p += c.len; }
  assert.equal(p, STEPS);
});

test('every scored event sits inside its own bar — meter-aware positions', () => {
  const lists = [s.melody, s.counter, s.piano, s.bell, s.pad, s.stab, s.bass, s.arp, ...Object.values(s.drums)];
  for (const list of lists) for (const n of list) {
    // 16th steps; only snare rolls use 32nds (half steps)
    assert.ok((Number.isInteger(n.pos) || (n.roll && Number.isInteger(2 * n.pos))) && n.pos >= 0 && n.pos < STEPS, `pos ${n.pos}`);
    assert.ok(n.pos - stepOf(barOf(n.pos)) < barSteps(barOf(n.pos)));
  }
  // DIVISION grooves on the eighth-note groups: 7/8 = 3+2+2 (steps 0, 6, 10), 5/8 = 3+2 (0, 6)
  const D = s.drums, hitAt = (list, bar, step) => list.some(h => h.pos === stepOf(bar, step));
  for (let bar = 49; bar <= 62; bar++) {
    assert.ok(hitAt(D.kick, bar, 0) && hitAt(D.snare, bar, 6), `bar ${bar} downbeat + group 2`);
    if (barSteps(bar) === 14) assert.ok(hitAt(D.kick, bar, 10), `bar ${bar} third group`);
  }
  // the lead's DIVISION phrases start on the group starts, not on a 4/4 grid
  for (let bar = 49; bar <= 62; bar++) assert.ok(s.melody.some(n => n.pos === stepOf(bar, 0)) && s.melody.some(n => n.pos === stepOf(bar, 6)), `bar ${bar}`);
});

test('link: AFTERLIGHT’s last light (D6) opens the track, its E♭5 fades under it; the last D ends it', () => {
  const al = AL.buildScore();
  assert.equal(al.lastNote.midi, N('Eb5'));
  assert.ok(al.bell.some(b => b.resolutionEcho && b.midi === N('D6')));
  const open = s.bell.filter(b => b.pos === 0);
  assert.deepEqual(open.map(b => b.midi).sort(), [N('Eb5'), N('D6')].sort());
  assert.ok(open.find(b => b.midi === N('Eb5')).vel < open.find(b => b.midi === N('D6')).vel / 2, 'E♭5 is a ghost under the D6');
  // OUTRO: only the last D (piano) and the light (bell D6) — no harmony, drums, bass or lead
  assert.equal(LAST_NOTE.pos, stepOf(93));
  assert.equal(LAST_NOTE.midi % 12, 2, 'the last note is a D');
  const after = stepOf(93);
  for (const [name, list] of Object.entries({ melody: s.melody, counter: s.counter, pad: s.pad, stab: s.stab, bass: s.bass, arp: s.arp, piano: s.piano, ...s.drums })) {
    assert.equal(list.filter(n => n.pos >= after).length, 0, `${name} after bar 93`);
  }
  assert.deepEqual(s.bell.filter(b => b.pos >= after).map(b => b.midi), [N('D6')]);
});

test('motif S = D–F–A–G: split, transformed and never the same piano figure three bars running', () => {
  assert.deepEqual(SPLIT_S.map(x => [x.step, N(x.note)]), [[0, N('D4')], [6, N('F5')], [9, N('A3')], [12, N('G6')]]);
  const split = s.piano.filter(n => n.split);
  // INIT: S arrives half at a time (2 → 3 → 4 notes)
  assert.deepEqual([3, 5, 7].map(b => figure(split, b).length), [2, 3, 4]);
  // bar 9 (Dm) states the split S as written
  assert.deepEqual(figure(split, 9), SPLIT_S.map(x => [x.step, N(x.note)]));
  // the ♭II bends it: over E♭ harmony the A becomes B♭
  for (const n of split) if (['Eb/D', 'Eb'].includes(chordAt(n.pos).name)) assert.notEqual(n.midi % 12, 9, `A under E♭ at bar ${barOf(n.pos)}`);
  // retrograde and inversion appear in QUOTIENT
  assert.deepEqual(figure(split, 12).map(([, m]) => m % 12), [7, 10, 5, 2], 'bar 12: G–A(→B♭)–F–D');
  assert.deepEqual(figure(split, 17).map(([, m]) => m % 12), [2, 10, 7, 9], 'bar 17: D–B♭–G–A');
  // NULL erodes it to its remainder: 4 → 3 → 2 → 1 notes, the last one a D
  assert.deepEqual([65, 67, 69, 71].map(b => figure(split, b).length), [4, 3, 2, 1]);
  assert.equal(figure(split, 71)[0][1] % 12, 2);
  // no three consecutive bars with the same piano figure
  const bars = [...new Set(split.map(n => barOf(n.pos)))].sort((a, b) => a - b);
  for (let i = 2; i < bars.length; i++) {
    if (bars[i] - bars[i - 2] !== 2) continue;
    const [a, b, c] = [bars[i - 2], bars[i - 1], bars[i]].map(x => JSON.stringify(figure(split, x)));
    assert.ok(!(a === b && b === c), `bars ${bars[i - 2]}–${bars[i]} repeat one figure`);
  }
  // the piano never sounds below F3 (no mud under the bass)
  assert.ok(Math.min(...s.piano.map(n => n.midi)) >= N('F3'));
});

test('reassembly: the split S closes its registers in the climax; bar 88 is S whole in unison', () => {
  const split = s.piano.filter(n => n.split);
  const spread = bar => { const m = figure(split, bar).map(([, x]) => x); return Math.max(...m) - Math.min(...m); };
  const span88 = Math.max(...REASSEMBLED_S.map(n => n.midi)) - Math.min(...REASSEMBLED_S.map(n => n.midi));
  assert.ok(spread(85) > spread(86) && spread(86) > spread(87) && spread(87) > span88, 'registers narrow 85 → 88');
  assert.ok(inBars(split, 85, 87).every(n => n.crush === 0), 'the bit-crush clears in the climax');
  const S = [N('D5'), N('F5'), N('A5'), N('G5')], RHYTHM = [0, 3, 6, 8];
  assert.deepEqual(REASSEMBLED_S.map(n => [n.pos - stepOf(88), n.midi]), RHYTHM.map((st, i) => [st, S[i]]));
  const gathered = list => figure(list, 88).filter(([st]) => RHYTHM.includes(st));
  assert.deepEqual(gathered(s.piano.filter(n => n.reassembled)), RHYTHM.map((st, i) => [st, S[i]]), 'piano');
  assert.deepEqual(gathered(s.melody), RHYTHM.map((st, i) => [st, S[i]]), 'lead');
  assert.deepEqual(gathered(s.bell), RHYTHM.map((st, i) => [st, S[i] + 12]), 'bells, an octave up');
  // the piano’s S is divided everywhere else: never D5 F5 A5 G5 together in one bar before 88
  for (let bar = 1; bar < 88; bar++) {
    const m = new Set(s.piano.filter(n => barOf(n.pos) === bar && !n.chord).map(n => n.midi));
    assert.ok(!S.every(x => m.has(x)), `piano S gathered early at bar ${bar}`);
  }
  // the lead gathers S one note per bar 85 → 88
  assert.deepEqual([85, 86, 87, 88].map(b => new Set(figure(s.melody, b).map(([, m]) => m)).size), [1, 2, 3, 4]);
});

test('lead: the hook sings S in the drops, the pulse duty divides 50 → 25 → 12.5 %, one voice', () => {
  assert.deepEqual(figure(s.melody, 33).slice(0, 4), [[0, N('D5')], [3, N('F5')], [6, N('A5')], [8, N('G5')]]);
  for (const n of s.melody) {
    const id = SECTIONS.find(x => barOf(n.pos) >= x.from && barOf(n.pos) <= x.to).id;
    const want = { quotient: 0.5, remainder: 0.5, divide: 0.25, division: 0.25, zero: 0.125 }[id];
    assert.equal(n.duty, want, `bar ${barOf(n.pos)} (${id})`);
  }
  for (let i = 1; i < s.melody.length; i++) assert.ok(s.melody[i].pos >= s.melody[i - 1].pos + s.melody[i - 1].len, `overlap at bar ${barOf(s.melody[i].pos)}`);
  assert.ok(s.counter.length >= 20 && s.counter.every(n => barOf(n.pos) >= 41 && barOf(n.pos) <= 91));
});

test('harmony: the i–♭II division error, and the natural B (D Dorian) only at the climax', () => {
  const names = bars => bars.map(b => chordAt(stepOf(b)).name);
  assert.deepEqual(names([33, 34, 35, 36]), ['Dm', 'Bb', 'C', 'Am']);
  assert.deepEqual(names([73, 74, 75, 76]), ['Dm', 'Eb/D', 'Dm(add9)', 'Bbmaj7#11']);
  assert.deepEqual(names([85, 86, 87, 88]), ['Dm9', 'G/D', 'Em7', 'G']);
  for (const sec of ['quotient', 'division', 'zero']) {
    const x = SECTIONS.find(y => y.id === sec);
    assert.ok(CHORDS.some(c => c.bar >= x.from && c.bar <= x.to && c.name.startsWith('Eb')), `♭II in ${sec}`);
  }
  const voiced = [...s.melody, ...s.counter, ...s.piano, ...s.arp, ...s.bell, ...s.stab.flatMap(x => x.notes.map(midi => ({ pos: x.pos, midi }))), ...s.pad.flatMap(x => x.notes.map(midi => ({ pos: x.pos, midi })))];
  const naturalB = voiced.filter(n => n.midi % 12 === 11);
  assert.ok(naturalB.length > 0);
  assert.ok(naturalB.every(n => barOf(n.pos) >= 86 && barOf(n.pos) <= 88), `B outside the climax: bars ${[...new Set(naturalB.map(n => barOf(n.pos)))]}`);
});

test('dynamics plan: NULL has no drums but ticks; sidechain follows every kick', () => {
  const D = s.drums;
  for (const k of ['kick', 'snare', 'clap', 'hat', 'open', 'ride', 'crash', 'tom']) {
    assert.equal(inBars(D[k], 65, 71).length, 0, `${k} in NULL`);
  }
  assert.ok(inBars(D.glitch, 66, 71).length === 6);
  assert.deepEqual(s.sidechain, D.kick.filter(h => !h.soft).map(h => h.pos), 'every full kick pumps the bass');
});

// ------------------------------------------------------------------------------------ the render
const mp3 = new URL(`../${AUDIO_META.file}`, import.meta.url);
const hasFfmpeg = (() => { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();

test('audio-meta matches the shipped MP3, the score and the tempo map', () => {
  assert.ok(existsSync(mp3), 'mp3 missing — run npm run render:zero-division');
  const buf = readFileSync(mp3);
  assert.equal(buf.length, AUDIO_META.mp3Bytes);
  assert.ok(buf.length <= 3.5 * 1024 * 1024, `${(buf.length / 1048576).toFixed(2)} MB`);
  assert.equal(createHash('sha256').update(buf).digest('hex').slice(0, 16), AUDIO_META.mp3Sha256_16);
  assert.equal(AUDIO_META.renderedWith, 'tools/render-zero-division.mjs');
  assert.ok(Math.abs(AUDIO_META.songSec - BEATS * 60 / BPM) < 1e-5);
  assert.ok(AUDIO_META.syncOnsetSec >= AUDIO_META.leadInSec && AUDIO_META.syncOnsetSec < AUDIO_META.leadInSec + 0.01);
  assert.deepEqual(AUDIO_META.sections.map(x => [x.id, x.fromBar, x.toBar]), SECTIONS.map(x => [x.id, x.from, x.to]));
  for (const x of AUDIO_META.sections) {
    assert.ok(Math.abs(x.start - TEMPO.posToSec(x.fromBar)) < 1e-6 && Math.abs(x.end - TEMPO.posToSec(x.toBar + 1)) < 1e-6, x.id);
  }
});

test('decoded MP3: −10.5 ± 1 LUFS, peaks ≤ −1 dB, no clipping, bar 1 recovered, NULL ≥ 8 LU under the drops', { skip: !hasFfmpeg && 'ffmpeg not installed' }, () => {
  const r = measureTrack(AUDIO_META, decodeMp3(mp3.pathname));
  assert.ok(Math.abs(r.integratedLufs + 10.5) <= 1, `${r.integratedLufs} LUFS`);
  assert.ok(r.samplePeakDb <= -1 && r.truePeakDb <= -1, `peak ${r.samplePeakDb} dBFS / ${r.truePeakDb} dBTP`);
  assert.equal(r.clippedSamples, 0);
  assert.ok(Math.abs(r.onsetSec - AUDIO_META.syncOnsetSec) < 0.002, `onset ${r.onsetSec}`);
  assert.ok(Math.abs(r.decodedSec - AUDIO_META.fileSec) < 0.06);
  const lufs = Object.fromEntries(r.sections.map(x => [x.name, x.lufs]));
  assert.ok(lufs.DIVIDE - lufs.NULL >= 8 && lufs.ZERO - lufs.NULL >= 8, JSON.stringify(lufs));
  assert.ok(lufs.ZERO >= lufs.DIVIDE - 0.5, 'drop B is not weaker than drop A');
  assert.ok(lufs.INIT < lufs.QUOTIENT && lufs.REMAINDER < lufs.DIVIDE, 'builds sit under what they feed');
  assert.ok(r.correlation > 0.5, `correlation ${r.correlation}`);
});
