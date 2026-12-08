#!/usr/bin/env node
// External audio → runtime data (E8 EXTERNAL AUDIO, tools/audio-intel/README.md).
//
//   node tools/audio-intel/build-track-data.mjs <track-id>
//
// Reads src/tracks/<id>/analysis/*.json (tools/audio-intel/analyze.py + corrections.json) and the
// committed assets/audio/<id>.mp3, then writes two GENERATED modules:
//   src/tracks/<id>/audio-meta.js     the file, its hash, lead-in (song zero), length, sync onset,
//                                     playback gain, loudness before/after, provenance, sections
//   src/tracks/<id>/analysis-data.js  what the adapter (analysis.js) needs at runtime: beat anchors,
//                                     meters, sections and the DETECTED event streams (compact)
// Refuses to run when the committed MP3 is not the file that was analysed (sha256 mismatch).
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeMp3, loudness, truePeak } from '../measure-audio.mjs';
import { detectOnset } from '../../src/engine/sync-onset.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const id = process.argv[2];
if (!id) { console.error('usage: node tools/audio-intel/build-track-data.mjs <track-id>'); process.exit(2); }
const dir = join(ROOT, 'src/tracks', id, 'analysis');
const J = name => JSON.parse(readFileSync(join(dir, name), 'utf8'));
const meta = J('audio-metadata.json'), tempo = J('tempo-map.json'), sectionMap = J('section-map.json');
const onsets = J('onset-map.json'), melody = J('melody-map.json'), vocal = J('vocal-map.json');
const energy = J('energy-map.json'), harmony = J('harmony-map.json'), corr = J('corrections.json');

const file = `assets/audio/${id}.mp3`;
const bytes = readFileSync(join(ROOT, file));
const sha = createHash('sha256').update(bytes).digest('hex');
if (sha !== meta.sha256) throw new Error(`${file} (${sha.slice(0, 16)}) is not the analysed file (${meta.sha256.slice(0, 16)}): re-run analyze.py`);

const gainDb = corr.game?.playbackGainDb ?? 0;
const { L, R, sec } = decodeMp3(join(ROOT, file));
const before = { lufs: loudness(L, R).integrated, tp: truePeak(L, R) };
const k = 10 ** (gainDb / 20);
for (const ch of [L, R]) for (let i = 0; i < ch.length; i++) ch[i] *= k;
const after = { lufs: loudness(L, R).integrated, tp: truePeak(L, R) };
let peak = 0, overs = 0;
for (const ch of [L, R]) for (let i = 0; i < ch.length; i++) { const v = Math.abs(ch[i]); if (v > peak) peak = v; if (v >= 0.999) overs++; }
const syncOnsetSec = detectOnset([L, R], 44100);

const r = (v, n = 6) => Math.round(v * 10 ** n) / 10 ** n;
const lead = tempo.songZero.fileSec;
const anchors = tempo.anchors;
const beatSec = b => { // song seconds of a (fractional) beat, same rule as AnchorTempoMap
  const n = anchors.length - 1;
  if (b <= 0) return b * (anchors[1] - anchors[0]);
  if (b >= n) return anchors[n] + (b - n) * (anchors[n] - anchors[n - 1]);
  const i = Math.floor(b); return anchors[i] + (b - i) * (anchors[i + 1] - anchors[i]);
};
const barBeat = [];
{ let b = 0; const m = new Map(tempo.meters.map(x => [x.bar, x.beats])); let cur = 4;
  for (let bar = 1; bar <= tempo.bars + 1; bar++) { cur = m.get(bar) ?? cur; barBeat[bar] = b; b += cur; } }
const sections = sectionMap.sections.map(s => ({ id: s.id, name: s.name, kind: s.kind, fromBar: s.fromBar, toBar: s.toBar,
  start: r(beatSec(barBeat[s.fromBar])), end: r(beatSec(barBeat[s.toBar + 1])) }));
const c2pa = meta.provenance?.c2pa;

const AUDIO_META = {
  id, file, format: 'mp3', bitrateKbps: meta.bitrateKbps, sampleRate: meta.sampleRate, channels: meta.channels,
  source: 'external',
  leadInSec: r(lead), songSec: r(tempo.songSec), fileSec: r(sec), syncOnsetSec: r(syncOnsetSec),
  playbackGainDb: gainDb,
  mp3Sha256_16: sha.slice(0, 16), mp3Bytes: bytes.length,
  loudness: { originalLufs: r(before.lufs, 2), originalTruePeakDb: r(before.tp, 2), playbackLufs: r(after.lufs, 2),
    playbackTruePeakDb: r(after.tp, 2), playbackSamplePeakDb: r(20 * Math.log10(peak), 2), playbackSamplesAt0dBFS: overs },
  provenance: {
    c2pa: c2pa ? c2pa.actions.map(a => a.description) : null,
    signedBy: c2pa?.signature ? `${c2pa.signature.common_name} (${c2pa.signature.issuer})` : null,
    signedAt: c2pa?.signature?.time ?? null,
    license: 'UNVERIFIED — provenance is not permission; the owner must confirm the usage rights before release',
  },
  tempoModel: tempo.model.chosen, nominalBpm: tempo.nominalBpm,
  analysis: `src/tracks/${id}/analysis/`,
  sections,
  renderedWith: 'tools/audio-intel/build-track-data.mjs',
};

// ── runtime event streams (song beats from bar 1 beat 1; grid = nearest 16th when within 30 ms) ──
const q = v => r(v, 4);
const drums = onsets.streams.drums;
const hits = cls => drums.filter(o => o.class.includes(cls)).map(o => [q(o.onGrid ? o.gridBeat : o.beat), Math.round(o.errMs), o.onGrid ? 1 : 0, o.confidence]);
const ANALYSIS = {
  id, generatedBy: 'tools/audio-intel/build-track-data.mjs', audio: sha.slice(0, 16),
  tempo: { model: tempo.model.chosen, anchors: anchors.map(v => r(v, 5)), meters: tempo.meters, bars: tempo.bars, beats: tempo.beats, nominalBpm: tempo.nominalBpm },
  sections: sections.map(({ start, end, ...s }) => s),
  fields: {
    drums: '[beat, errMs, onGrid, confidence]  beat = grid beat when on grid, else the detected beat',
    bass: '[beat, errMs, onGrid, strength]',
    vocal: '[beat, gridBeat, endBeat, midi, confidence, confirmedBy(0–2)]  beat = detected onset (Basic Pitch on the vocal stem)',
    lead: '[beat, gridBeat, endBeat, midi, amp]  top voice of the "other" stem (keys / leads)',
    bars: '[loudnessLUFS, drums, bass, other, vocals (dB re loud level), vocalActivity, chord]',
    phrases: '[startBeat, endBeat, notes]',
  },
  kick: hits('kick'), snare: hits('snare'), hat: hits('hat'),
  bass: onsets.streams.bass.map(o => [q(o.onGrid ? o.gridBeat : o.beat), Math.round(o.errMs), o.onGrid ? 1 : 0, r(o.strength, 2)]),
  vocal: melody.vocalNotes.map(n => [q(n.beat), q(n.gridBeat), q(n.endBeat), n.midi, n.confidence, n.confirmedBy.length]),
  lead: melody.instrumentTopVoice.filter(n => n.amp >= 0.25).map(n => [q(n.beat), q(n.gridBeat), q(n.end ? beatOf(n.end) : n.beat), n.midi, r(n.amp, 2)]),
  bars: energy.bars.map((b, i) => [b.loudnessLUFS, b.stemsRelDB.drums, b.stemsRelDB.bass, b.stemsRelDB.other, b.stemsRelDB.vocals,
    vocal.perBar[i]?.activity ?? 0, harmony.chordsByBar[i]?.chord ?? null]),
  phrases: vocal.phrases.map(p => [q(p.startBeat), q(p.endBeat), p.notes]),
  loudness: energy.shortTermLUFS.filter(([t]) => t >= 0).map(([t, v]) => [r(t, 2), v]),
};
function beatOf(t) { // song second → beat (inverse of beatSec)
  const n = anchors.length - 1;
  if (t <= 0) return t / (anchors[1] - anchors[0]);
  if (t >= anchors[n]) return n + (t - anchors[n]) / (anchors[n] - anchors[n - 1]);
  let i = 0; while (anchors[i + 1] <= t) i++;
  return i + (t - anchors[i]) / (anchors[i + 1] - anchors[i]);
}

const head = (what) => `// GENERATED by tools/audio-intel/build-track-data.mjs from src/tracks/${id}/analysis/ — do not edit by hand.\n// ${what}\n`;
writeFileSync(join(ROOT, 'src/tracks', id, 'audio-meta.js'),
  head('External recording (E8). Song time 0 (bar 1, beat 1) = file time leadInSec. The file is shipped byte-identical; playbackGainDb is applied after decoding.') +
  `export const AUDIO_META = ${JSON.stringify(AUDIO_META, null, 2)};\n`);
writeFileSync(join(ROOT, 'src/tracks', id, 'analysis-data.js'),
  head('Detected events only (nothing composed). Read through analysis.js, never directly.') +
  `export const ANALYSIS = ${JSON.stringify(ANALYSIS)};\n`);
console.log(`${id}: lead-in ${AUDIO_META.leadInSec}s · song ${AUDIO_META.songSec}s · file ${AUDIO_META.fileSec}s · onset ${AUDIO_META.syncOnsetSec}s`);
console.log(`  loudness ${AUDIO_META.loudness.originalLufs} → ${AUDIO_META.loudness.playbackLufs} LUFS · true peak ${AUDIO_META.loudness.originalTruePeakDb} → ${AUDIO_META.loudness.playbackTruePeakDb} dBTP (${gainDb} dB)`);
console.log(`  events: kick ${ANALYSIS.kick.length} · snare ${ANALYSIS.snare.length} · hat ${ANALYSIS.hat.length} · bass ${ANALYSIS.bass.length} · vocal ${ANALYSIS.vocal.length} · lead ${ANALYSIS.lead.length}`);
