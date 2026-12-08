#!/usr/bin/env node
// Voice a track's PULSE SYNC notes and rest the attacks that block the musical route.
//
//   node tools/build-rhythm.mjs lost-signal
//
// 1. src/chart/rhythm-voicing.js places every note (pitch → height, phrase → travel) while
//    steering around attacks on four reference fields.
// 2. The reference player (src/engine/autopilot.js) then plays every difficulty on all seven
//    test fields (plus any `FIELDS` the track's stage-source adds) with unlimited integrity; any
//    attack that still hits it is rested, and the loop repeats until a no-hit route exists everywhere.
// 3. The result is written to src/tracks/<id>/rhythm-data.js (generated, committed).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { arenaRect } from '../src/chart/geometry.js';
import { voiceRhythm, restBlockers, TEST_FIELDS } from '../src/chart/rhythm-voicing.js';
import { stageKey } from '../src/chart/rhythm-key.js';
import { perform } from '../src/engine/autopilot.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const id = process.argv[2] || 'lost-signal';
const src = await import(`../src/tracks/${id}/stage-source.js`);
const out = { track: id, generatedBy: 'tools/build-rhythm.mjs', difficulties: {} };
const FIELDS = src.FIELDS ?? TEST_FIELDS;
const t0 = Date.now();

for (const s of src.sources()) {
  const key = stageKey(s.chart, s.notes);
  const voicing = { tempo: src.tempo, ...src.VOICING, ...s.voicing };
  const keep = voicing.keep ?? (() => false);
  let selected = s.notes, notes, chart, rested, report = [], lastSignature = null, selectedBefore = selected;
  const yielded = [], forced = [];
  let lastDrop = [];
  const authored = s.chart;
  // Outer loop: a protected attack that still hits the pilot makes the note it was heading for
  // yield (the note is dropped and the line re-voiced). Inner loop: other blockers are rested.
  for (let round = 1; round <= 12; round++) {
    ({ notes, chart, rested } = voiceRhythm({ ...voicing, notes: selected, chart: s.chart }));
    const protectedIds = new Set(notes.filter(n => n.type === 'phase').map(n => n.attackId));
    rested = [...rested];
    let blocked = null;
    for (let pass = 1; pass <= 16; pass++) {
      const hits = new Map();
      report = [];
      for (const [w, h] of FIELDS) {
        const track = { tempo: src.tempo, clearAt: src.clearAt, endAt: src.endAt, chart, rhythm: notes };
        const run = perform(track, arenaRect(w, h), (e, t) => { if (e.kind === 'hit' && !hits.has(e.id)) hits.set(e.id, t); }, { integrity: 1e6 });
        const off = [...run.rhythm.events.values()].filter(e => e.rating !== 'PERFECT');
        const droppedHolds = [...run.rhythm.holdEvents.values()].filter(e => e.rating !== 'HOLD');
        if (off.length || droppedHolds.length) {
          report.push(`${w}x${h}: ${[...off, ...droppedHolds].map(e => `${e.id}=${e.rating}`).join(' ')}`);
        }
      }
      if (!hits.size) break;
      const kept = [...hits].filter(([id]) => keep(chart.find(e => e.id === id)));
      if (kept.length) { blocked = kept; break; }
      const step = restBlockers(chart, new Set(hits.keys()), protectedIds);
      chart = step.kept;
      rested.push(...step.rested);
      console.log(`  ${s.id} pass ${pass}: rested ${step.rested.length} (${[...hits.keys()].join(',')})`);
    }
    if (!blocked) break;
    // Yielding only helps if the hit moves; a sweep that finds the pilot anyway is rested instead.
    const signature = blocked.map(([id, t]) => `${id}@${t.toFixed(2)}`).join(' ');
    if (signature === lastSignature) {
      const ids = new Set(blocked.map(([id]) => id));
      const step = restBlockers(chart, ids, new Set(notes.filter(n => n.type === 'phase').map(n => n.attackId)));
      forced.push(...step.rested.map(e => e.id));
      s.chart = s.chart.filter(e => !step.rested.some(r => r.id === e.id));
      console.log(`  ${s.id}: protected attack rested after yielding failed: ${[...ids].join(',')}`);
      selected = selectedBefore;
      yielded.splice(yielded.length - lastDrop.length, lastDrop.length);
      lastSignature = null;
      continue;
    }
    lastSignature = signature;
    selectedBefore = selected;
    const drop = new Set();
    for (const [, t] of blocked) {
      const target = selected.find(n => n.type !== 'phase' && (n.endAt ?? n.at) >= t - 0.02);
      if (target) drop.add(target.id);
    }
    if (!drop.size) throw new Error(`${s.id}: protected attack hit with no note to yield`);
    yielded.push(...drop);
    lastDrop = [...drop];
    selected = selected.filter(n => !drop.has(n.id));
    console.log(`  ${s.id} round ${round}: notes yield to protected attacks: ${[...drop].join(' ')} ← ${blocked.map(([id, t]) => { const e = chart.find(x => x.id === id); return `${id}(${e.at.join('.')} ${e.type} ${e.cue} ${e.group ?? ''})@${t.toFixed(2)}`; }).join(' ')}`);
  }
  const hazards = authored.filter(e => e.hazard).length;
  console.log(`${s.id}: ${notes.length} notes, ${hazards - rested.length - forced.length}/${hazards} attacks kept`);
  if (report.length) console.log('  NOT PERFECT\n  ' + report.join('\n  '));
  if (yielded.length) console.log(`  yielded ${yielded.length}: ${yielded.join(' ')}`);
  out.difficulties[s.id] = {
    key, yielded, rested: [...rested.map(e => e.id), ...forced].sort((a, b) => String(a).localeCompare(String(b), 'en', { numeric: true })),
    notes: notes.map(n => {
      const o = { id: n.id, type: n.type, cue: n.cue, beat: n.beat, x: n.x, y: n.y, warnBeats: +(n.beat - src.tempo.secToBeat(n.warnAt)).toFixed(4) };
      for (const k of ['midi', 'len', 'echo', 'chain', 'previous', 'next', 'attackId', 'angle']) if (n[k] !== undefined) o[k] = n[k];
      return o;
    }),
  };
}
const file = join(ROOT, `src/tracks/${id}/rhythm-data.js`);
writeFileSync(file, `// GENERATED by tools/build-rhythm.mjs — do not edit by hand. Rebuild after changing the chart or rhythm selection.\nexport const RHYTHM_DATA = ${JSON.stringify(out)};\n`);
console.log('wrote', file, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
