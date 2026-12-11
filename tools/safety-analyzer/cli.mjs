#!/usr/bin/env node
// node tools/safety-analyzer/cli.mjs <dir-of-numbered-png-frames> --fps 60 [--mode low] [--json]
// Prints the flash report for a captured frame sequence (B §4.5). Exit 1 on a violation.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePng } from './png.js';
import { analyzeFlashes } from './analyze.js';

const args = process.argv.slice(2), dir = args.find(a => !a.startsWith('--'));
const opt = k => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : null; };
if (!dir) { console.error('usage: cli.mjs <frames-dir> --fps 60 [--mode low] [--json]'); process.exit(2); }
const files = readdirSync(dir).filter(f => f.toLowerCase().endsWith('.png')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
const frames = files.map(f => decodePng(readFileSync(join(dir, f))));
const r = analyzeFlashes(frames, { fps: Number(opt('fps') ?? 60), mode: opt('mode') ?? 'default' });
if (args.includes('--json')) console.log(JSON.stringify({ frames: files.length, ...r }, null, 1));
else {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${files.length} frames · peak ${r.peakPerSec} flashes/s · red ${r.redPeakPerSec}/s`);
  for (const v of [...r.violations, ...r.warnings]) console.log(`  ${v.rule}: ${v.message}`);
  console.log('Automatic check only. Human review (H-11) is still required.');
}
process.exit(r.ok ? 0 : 1);
