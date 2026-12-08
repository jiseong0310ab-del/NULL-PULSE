#!/usr/bin/env node
// Production gate — the automated part of docs/TRACK_PRODUCTION_STANDARD.md. For each track it
// checks the five production stages in order and reports the first one that is not done:
//
//   P0 music    score.js, audio-meta.js and the committed audio match each other and the manifest
//               (E8 EXTERNAL AUDIO: an external recording has analysis.js — the adapter over the
//               detected events — instead of score.js, and its length comes from its beat anchors)
//   P1 engine   every shared engine extension the manifest needs is implemented; track.js loads
//                and agrees with the manifest
//   P2 art      presentation, theme and art painters exist (built-in or the track's art.js plug-in)
//   P3 charts   three independent difficulties at the manifest's levels; cues match the score,
//                telegraphs meet each difficulty's minimum, nothing outlives the clear
//   P4 release  status 'playable', loadable from the registry, spec doc and tests present
//
// A 'playable' track must pass all five; a concept track simply shows how far it has come.
// Full reachability (11 arenas × 2 speeds) is slower and stays in tools/validate-chart.mjs
// (npm run validate:all).
//
//   node tools/track-gate.mjs                 album board (all 13)
//   node tools/track-gate.mjs <id> [...]      details for the given tracks
//   node tools/track-gate.mjs --playable      ids of playable tracks, one per line
//   node tools/track-gate.mjs --json          machine-readable board
// Exit code 1 when a playable track fails a gate, or when an unknown id is given.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { MANIFESTS, TRACKS } from '../src/tracks/registry.js';
import { manifestProblems, beatsOf } from '../src/tracks/manifest-schema.js';
import { IMPLEMENTED_EXTENSIONS } from '../src/engine/extensions.js';
import { ALBUM_ART } from '../src/render/posters.js';
import { LIBRARY_BACKDROP } from '../src/render/library-backdrop.js';
import { artProblems } from '../src/render/track-art.js';
import { checkSync, checkTelegraphs } from '../src/chart/validate.js';

const ROOT = new URL('../', import.meta.url);
const file = rel => new URL(rel, ROOT);
const exists = rel => existsSync(file(rel));
export const AUDIO_WARN_BYTES = Math.round(4.5 * 1024 * 1024);
export const AUDIO_HARD_CEILING_BYTES = 12 * 1024 * 1024;
export const STAGE_NAMES = { P0: 'music', P1: 'engine', P2: 'art', P3: 'charts', P4: 'release' };

/** The module that provides buildScore(): the composition, or for an external recording the analysis adapter. */
async function scoreModule(m) {
  const dir = `src/tracks/${m.id}`;
  if (exists(`${dir}/score.js`)) return import(file(`${dir}/score.js`).href);
  return import(file(`${dir}/analysis.js`).href);
}

async function p0(m, warnings = []) {
  const dir = `src/tracks/${m.id}`, out = [];
  if (!exists(`${dir}/audio-meta.js`)) return [`${dir}/${exists(`${dir}/score.js`) ? 'audio-meta.js missing (render the audio)' : 'score.js missing (composition) — or, for an external recording, audio-meta.js + analysis.js (tools/audio-intel)'}`];
  const { AUDIO_META: a } = await import(file(`${dir}/audio-meta.js`).href);
  const external = a.source === 'external';
  if (!external && !exists(`${dir}/score.js`)) return [`${dir}/score.js missing (composition)`];
  if (external && !exists(`${dir}/analysis.js`)) return [`${dir}/analysis.js missing (external audio needs the analysis adapter)`];
  if (a.id !== m.id) out.push(`audio-meta id "${a.id}" ≠ "${m.id}"`);
  if (!a.file || !exists(a.file)) return [...out, `audio file ${a.file} missing`];
  const buf = readFileSync(file(a.file));
  if (buf.length !== a.mp3Bytes) out.push(`audio is ${buf.length} bytes, audio-meta says ${a.mp3Bytes}`);
  if (createHash('sha256').update(buf).digest('hex').slice(0, 16) !== a.mp3Sha256_16) out.push('audio hash ≠ audio-meta (re-render or regenerate the metadata)');
  if (buf.length > AUDIO_HARD_CEILING_BYTES) {
    out.push(`audio ${(buf.length / (1024 * 1024)).toFixed(2)} MB > ${(AUDIO_HARD_CEILING_BYTES / (1024 * 1024)).toFixed(0)} MB mobile OOM ceiling`);
  } else if (buf.length > AUDIO_WARN_BYTES) {
    warnings.push(`P0: audio ${(buf.length / (1024 * 1024)).toFixed(2)} MB > ${(AUDIO_WARN_BYTES / (1024 * 1024)).toFixed(1)} MB recommended mobile budget`);
  }
  const song = beatsOf(m) * 60 / m.bpm;
  if (external) {
    // the beat anchors are the clock; the manifest's BPM is nominal (± 0.1 s over the song, as lengthSec)
    const { TEMPO } = await scoreModule(m);
    const anchored = TEMPO.beatToSec(beatsOf(m));
    if (!(Math.abs(a.songSec - anchored) < 0.01)) out.push(`songSec ${a.songSec} ≠ ${beatsOf(m)} anchored beats (${anchored.toFixed(3)})`);
    if (!(Math.abs(a.songSec - song) < 0.1)) out.push(`songSec ${a.songSec} is not ${beatsOf(m)} beats at the nominal ${m.bpm} BPM (${song.toFixed(3)} ± 0.1)`);
  } else if (!(Math.abs(a.songSec - song) < 0.01)) out.push(`songSec ${a.songSec} ≠ ${beatsOf(m)} beats @ ${m.bpm} (${song.toFixed(3)})`);
  if (!(a.leadInSec >= 0 && a.fileSec >= a.leadInSec + a.songSec)) out.push('fileSec must cover leadInSec + songSec');
  const s = a.sections ?? [];
  if (!s.length || s[0].fromBar !== 1 || s.at(-1).toBar !== m.bars || s.some((x, i) => i && x.fromBar !== s[i - 1].toBar + 1)) {
    out.push(`sections must cover bars 1–${m.bars} without gaps`);
  }
  return out;
}

async function loadTrack(m) {
  const { TRACK } = await import(file(`src/tracks/${m.id}/track.js`).href);
  return TRACK;
}

async function p1(m) {
  const out = m.engine.filter(e => !IMPLEMENTED_EXTENSIONS[e]).map(e => `engine extension ${e} not implemented (docs/ENGINE_EXTENSIONS.md)`);
  if (!exists(`src/tracks/${m.id}/track.js`)) return [...out, `src/tracks/${m.id}/track.js missing`];
  let T;
  try { T = await loadTrack(m); } catch (error) { return [...out, `track.js does not load: ${error.message}`]; }
  for (const k of ['id', 'no', 'title', 'bpm', 'bars']) if (T[k] !== m[k]) out.push(`track.js ${k} ${JSON.stringify(T[k])} ≠ manifest ${JSON.stringify(m[k])}`);
  if (!T.tempo || !T.audio?.url) out.push('track bundle needs tempo and audio.url');
  return out;
}

async function p2(m) {
  const out = [];
  if (!exists(`src/tracks/${m.id}/presentation.js`)) out.push('presentation.js missing');
  const T = await loadTrack(m);
  if (!T.presentation) out.push('track bundle has no presentation');
  if (T.theme !== m.theme && JSON.stringify(T.theme) !== JSON.stringify(m.theme)) out.push('track.js theme ≠ manifest theme');
  if (m.art === 'builtin') {
    if (!ALBUM_ART[m.id]) out.push('no album art painter (ALBUM_ART)');
    if (!LIBRARY_BACKDROP[m.id]) out.push('no library backdrop painter (LIBRARY_BACKDROP)');
  } else if (!exists(`src/tracks/${m.id}/art.js`)) out.push(`src/tracks/${m.id}/art.js missing (manifest art: 'module')`);
  else out.push(...artProblems((await import(file(`src/tracks/${m.id}/art.js`).href)).ART));
  return out;
}

const signature = chart => chart.filter(e => e.hazard).map(e => `${e.type}@${e.beat.toFixed(3)}:${(e.x ?? 0).toFixed(2)},${(e.y ?? 0).toFixed(2)}`).join('|');

async function p3(m) {
  const out = [], T = await loadTrack(m);
  const ids = (T.difficulties ?? []).map(d => d.id);
  if (ids.join() !== 'normal,hard,expert') return [`difficulties must be normal, hard, expert (got ${ids.join(', ') || 'none'})`];
  const levels = T.difficulties.map(d => d.level);
  if (levels.join() !== m.levels.join()) out.push(`levels ${levels.join('/')} ≠ manifest ${m.levels.join('/')}`);
  const { buildScore } = await scoreModule(m);
  const score = buildScore();
  for (const d of T.difficulties) {
    if (!d.chart?.some(e => e.hazard)) out.push(`${d.label}: no attacks`);
    if (!d.rhythm?.length) out.push(`${d.label}: no rhythm notes`);
    const issues = [...checkSync(d.chart, score), ...checkTelegraphs(d.chart, { minWarnSec: d.minWarnSec })];
    if (issues.length) out.push(`${d.label}: ${issues.length} sync/telegraph issue(s), first: ${String(issues[0])}`);
    if (d.chart.some(e => e.hazard && e.tEnd > T.clearAt)) out.push(`${d.label}: an attack outlives the clear`);
  }
  const sigs = T.difficulties.map(d => signature(d.chart));
  if (new Set(sigs).size !== 3) out.push('two difficulties share the same attack chart (charts must be authored independently)');
  const notes = T.difficulties.map(d => d.rhythm?.length ?? 0);
  if (!(notes[0] < notes[1] && notes[1] < notes[2])) out.push(`rhythm note counts must rise NORMAL < HARD < EXPERT (${notes.join('/')})`);
  return out;
}

async function p4(m) {
  const out = [], entry = TRACKS.find(t => t.id === m.id);
  if (m.status !== 'playable') out.push(`status is "${m.status}" (set 'playable' and stage 'done' in the manifest once P0–P3 pass)`);
  else if (typeof entry?.load !== 'function') out.push('registry demoted the track (manifest schema problems)');
  if (!exists(m.doc)) out.push(`spec ${m.doc} missing`);
  const tests = readdirSync(file('tests/')).filter(f => f.endsWith('.test.mjs'))
    .filter(f => readFileSync(file(`tests/${f}`), 'utf8').includes(`tracks/${m.id}/`));
  if (!tests.length) out.push(`no test imports src/tracks/${m.id}/ (add tests/${m.id}-*.test.mjs)`);
  return out;
}

const GATES = { P0: p0, P1: p1, P2: p2, P3: p3, P4: p4 };

/** Gate report for one manifest: { id, no, title, status, schema[], stages: {P0: [] | null…}, reached, ok }. */
export async function gateTrack(m) {
  const report = { id: m.id, no: m.no, title: m.title, status: m.status, schema: manifestProblems(m), stages: {}, warnings: [], reached: 'P0' };
  let blocked = false;
  for (const [stage, check] of Object.entries(GATES)) {
    if (blocked) { report.stages[stage] = null; continue; } // not reached: an earlier stage is open
    let problems;
    try { problems = await check(m, report.warnings); } catch (error) { problems = [`${stage} check crashed: ${error.message}`]; }
    report.stages[stage] = problems;
    if (problems.length) { blocked = true; report.reached = stage; }
  }
  if (!blocked) report.reached = 'done';
  report.ok = report.schema.length === 0 && report.reached === 'done';
  return report;
}

/** Board for every manifest in album order. */
export const gateAll = () => Promise.all(MANIFESTS.map(gateTrack));

/** True when the report breaks a release rule (a playable track must pass every gate). */
export const violates = r => r.status === 'playable' && !r.ok;

function printBoard(reports, details) {
  const mark = p => (p == null ? '·' : p.length ? '✗' : '✓');
  console.log('NO  TRACK            STATUS       P0 P1 P2 P3 P4  NEXT');
  for (const r of reports) {
    const marks = Object.values(r.stages).map(mark).join('  ');
    const next = r.reached === 'done' ? 'done' : `${r.reached} ${STAGE_NAMES[r.reached]}`;
    console.log(`${r.no}  ${r.title.padEnd(16)} ${r.status.padEnd(12)} ${marks}   ${next}${violates(r) ? '   ← PLAYABLE BUT FAILS ITS GATE' : ''}`);
    if (details || violates(r)) {
      for (const s of r.schema) console.log(`      schema: ${s}`);
      for (const [stage, problems] of Object.entries(r.stages)) for (const p of problems ?? []) console.log(`      ${stage}: ${p}`);
    }
    for (const w of r.warnings ?? []) console.log(`      warn: ${w}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), json = args.includes('--json');
  const ids = args.filter(a => !a.startsWith('--'));
  if (args.includes('--playable')) {
    for (const t of TRACKS.filter(t => t.status === 'playable')) console.log(t.id);
  } else {
    const unknown = ids.filter(id => !MANIFESTS.some(m => m.id === id));
    if (unknown.length) { console.error(`unknown track id: ${unknown.join(', ')}`); process.exit(1); }
    const reports = ids.length ? await Promise.all(MANIFESTS.filter(m => ids.includes(m.id)).map(gateTrack)) : await gateAll();
    if (json) console.log(JSON.stringify(reports, null, 2));
    else printBoard(reports, ids.length > 0);
    if (!json) {
      const total = MANIFESTS.reduce((s, m) => s + m.lengthSec, 0);
      if (!ids.length) console.log(`\nalbum ${MANIFESTS.length} tracks · ${Math.floor(total / 60)}:${String(Math.round(total % 60)).padStart(2, '0')} · playable ${TRACKS.filter(t => t.status === 'playable').length}`);
    }
    process.exitCode = reports.some(violates) ? 1 : 0;
  }
}

