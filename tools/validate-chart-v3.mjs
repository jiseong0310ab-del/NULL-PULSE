#!/usr/bin/env node
// RE:BIRTH chart v3 ergonomics check (card RB1-04).
//   node tools/validate-chart-v3.mjs <chart.json …>   validate files
//   node tools/validate-chart-v3.mjs --lab            validate the lab test charts (labs/rebirth/charts.js)
// Exit 1 when any chart has an error. Warnings never fail.
import { readFileSync } from 'node:fs';
import { validateChartV3 } from '../src/core/chart-v3/validate.js';

const args = process.argv.slice(2);
const charts = [];
if (args.includes('--lab')) {
  const { LAB_CHARTS } = await import('../labs/rebirth/charts.js');
  for (const c of LAB_CHARTS) charts.push([`lab:${c.chartVersion}`, c]);
}
for (const file of args.filter(a => !a.startsWith('--'))) charts.push([file, JSON.parse(readFileSync(file, 'utf8'))]);
if (!charts.length) { console.error('usage: validate-chart-v3.mjs <chart.json …> | --lab'); process.exit(2); }
let failed = 0;
for (const [name, json] of charts) {
  const r = validateChartV3(json);
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${name}${r.stats ? `  notes ${r.stats.heads} heads · ${r.stats.density.toFixed(2)}/s · peak ${r.stats.peakSimultaneous} · ${JSON.stringify(r.stats.counts)}` : ''}`);
  for (const e of r.errors) console.log(`  ERROR ${e.rule} [${e.ids.join(',')}]${e.at != null ? ` @${Math.round(e.at)}ms` : ''} ${e.message}`);
  for (const w of r.warnings) console.log(`  warn  ${w.rule} [${w.ids.join(',')}] ${w.message}`);
  if (!r.ok) failed++;
}
process.exit(failed ? 1 : 0);
