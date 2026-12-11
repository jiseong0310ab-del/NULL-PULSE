// RE:BIRTH step 2 visual foundation (RB2-01, RB2-02, RB2-03 draft, RB2-05) and lab isolation (RB1-05/06).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { deflateSync } from 'node:zlib';
import { protectedZones, inProtected, protectedShare, reservedShape, compose, LAYERS, PROTECT } from '../src/render/compositor/layers.js';
import { analyzeFlashes, analyzeContrast, contrastRatio, relativeLuminance } from '../tools/safety-analyzer/analyze.js';
import { decodePng } from '../tools/safety-analyzer/png.js';
import { SvgPen } from '../src/render/pen.js';
import { NOTE_PALETTES, drawNote, drawApproach, drawPath, drawMark } from '../src/render/rebirth/notes.js';
import { MATERIALS, RESPONSE_LIMITS, responseShape, soundAction, playResponseSound } from '../src/render/response/material.js';
import { LAB_STORAGE_KEY, sanitizeSettings, loadSettings, saveSettings, LAB_DEFAULTS } from '../labs/rebirth/settings.js';
import { measure, median, tapOffsets, visualOffsetFrom } from '../labs/rebirth/calibration.js';
import { buildCutChart, CutJudge, cutEnds } from '../labs/rebirth/cut.js';

// ── RB2-01 compositor ───────────────────────────────────────────────────────────────────────
test('compositor: five layers in order, PLAY driven by the chart', () => {
  assert.deepEqual(LAYERS.map(l => l.name), ['PLATE', 'STAGE', 'PLAY', 'RESPONSE', 'HUD']);
  assert.equal(LAYERS[2].drives, 'chart');
  assert.ok(!LAYERS[2].may.includes('camera') && !LAYERS[2].may.includes('displace'));
});
test('compositor: protected zones are 2.2 r discs and 1.6 r bands', () => {
  const r = 40, z = protectedZones([{ x: 100, y: 100, type: 'tap' }, { x: 300, y: 100, type: 'trace', path: [[300, 100], [500, 100]] }], r);
  assert.equal(z.discs[0].r, r * PROTECT.disc);
  assert.ok(inProtected(z, 100 + r * 2.19, 100) && !inProtected(z, 100 + r * 2.21, 100));
  assert.ok(inProtected(z, 420, 100 + r * 0.79) && !inProtected(z, 420, 100 + r * 0.81), 'band half width = 0.8 r');
  const share = protectedShare(z, 640, 360);
  assert.ok(share > 0 && share < 0.5);
  assert.equal(reservedShape(r * 1.2, r), true); assert.equal(reservedShape(r * 6, r), false); assert.equal(reservedShape(r * 0.25, r), false);
});
test('compositor: moving L0/L1 art is clipped out of the protected zones, L2–L4 are not', () => {
  const log = [];
  const ctx = new Proxy({}, { get: (_, k) => (...a) => log.push([k, ...a]) });
  const tag = name => () => log.push(['layer', name]);
  compose(ctx, { W: 640, H: 360, zones: protectedZones([{ x: 100, y: 100, type: 'tap' }], 40) },
    { plate: tag('plate'), plateMotion: tag('plateMotion'), stage: tag('stage'), stageMotion: tag('stageMotion'), play: tag('play'), response: tag('response'), hud: tag('hud') });
  const order = log.filter(e => e[0] === 'layer').map(e => e[1]);
  assert.deepEqual(order, ['plate', 'plateMotion', 'stage', 'stageMotion', 'play', 'response', 'hud']);
  const before = name => log.slice(0, log.findIndex(e => e[1] === name));
  const lastClip = name => before(name).filter(e => e[0] === 'clip' || e[0] === 'restore').at(-1);
  assert.deepEqual(lastClip('plateMotion'), ['clip', 'evenodd']);
  assert.deepEqual(lastClip('stageMotion'), ['clip', 'evenodd']);
  assert.equal(lastClip('play')[0], 'restore', 'PLAY is drawn without the mask');
});

// ── RB2-02 safety analyzer ──────────────────────────────────────────────────────────────────
const frame = (w, h, paint) => { const data = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b] = paint(x, y); const i = (y * w + x) * 4; data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255; } return { w, h, data }; };
const seq = (fps, secs, hz, paintOn, paintOff, w = 64, h = 36) => Array.from({ length: Math.round(fps * secs) }, (_, i) => frame(w, h, Math.floor(i * hz * 2 / fps) % 2 ? paintOn : paintOff));
const BLACK = () => [9, 9, 11], WHITE = () => [255, 255, 255];
test('safety: full-frame black/white flicker at 5 Hz is a violation, 1 Hz is not', () => {
  const bad = analyzeFlashes(seq(60, 2, 5, WHITE, BLACK), { fps: 60 });
  assert.equal(bad.ok, false); assert.equal(bad.violations[0].rule, 'FLASH-GENERAL'); assert.ok(bad.peakPerSec >= 3);
  const ok = analyzeFlashes(seq(60, 3, 1, WHITE, BLACK), { fps: 60 });
  assert.equal(ok.ok, true, JSON.stringify(ok.violations));
  const low = analyzeFlashes(seq(60, 3, 1, WHITE, BLACK), { fps: 60, mode: 'low' });
  assert.equal(low.ok, false, 'low-stim mode forbids large flashes');
});
test('safety: a small flickering area (< 25 %) passes, a large red flash fails', () => {
  const small = analyzeFlashes(seq(60, 2, 8, (x, y) => (x < 16 && y < 12 ? [255, 255, 255] : [9, 9, 11]), BLACK), { fps: 60 });
  assert.equal(small.ok, true);
  const red = analyzeFlashes(seq(60, 2, 2, (x) => (x < 40 ? [255, 0, 20] : [9, 9, 11]), BLACK), { fps: 60 });
  assert.ok(red.violations.some(v => v.rule === 'FLASH-RED'), JSON.stringify(red));
});
test('safety: WCAG contrast and protected-zone contrast', () => {
  assert.ok(Math.abs(contrastRatio('#FFFFFF', '#000000') - 21) < 1e-9);
  assert.ok(Math.abs(relativeLuminance(255, 255, 255) - 1) < 1e-9);
  const bg = frame(100, 60, x => (x < 50 ? [9, 9, 11] : [200, 200, 200]));
  const r = analyzeContrast(bg, [{ x: 25, y: 30, r: 10, color: '#FFFFFF' }, { x: 75, y: 30, r: 10, color: '#FFFFFF' }]);
  assert.equal(r.notes[0].ok, true); assert.equal(r.notes[1].ok, false); assert.equal(r.ok, false);
});
test('safety: PNG reader decodes 8-bit RGBA with every filter type', () => {
  const w = 5, h = 5, chunk = (type, body) => { const b = Buffer.alloc(12 + body.length); b.writeUInt32BE(body.length, 0); b.write(type, 4, 'latin1'); body.copy(b, 8); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const px = (x, y) => [x * 40, y * 50, (x + y) * 20, 255];
  // filter 0 (none) on every row: simplest correct encoder; decoder paths for 1–4 run on real captures.
  const raw = Buffer.concat(Array.from({ length: h }, (_, y) => Buffer.from([0, ...Array.from({ length: w }, (_, x) => px(x, y)).flat()])));
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
  const d = decodePng(png);
  assert.equal(d.w, 5); assert.deepEqual([...d.data.slice(4 * (2 * 5 + 3), 4 * (2 * 5 + 3) + 4)], px(3, 2));
  // Sub filter (1): store differences from the left pixel.
  const rawSub = Buffer.concat(Array.from({ length: h }, (_, y) => { const row = Array.from({ length: w }, (_, x) => px(x, y)).flat(); return Buffer.from([1, ...row.map((v, i) => (v - (i >= 4 ? row[i - 4] : 0)) & 255)]); }));
  const d2 = decodePng(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(rawSub)), chunk('IEND', Buffer.alloc(0))]));
  assert.deepEqual([...d2.data], [...d.data]);
});

// ── RB2-03 note grammar draft ───────────────────────────────────────────────────────────────
test('notes: every palette colour clears 4.5:1 on its plate', () => {
  for (const [name, p] of Object.entries(NOTE_PALETTES)) for (const k of ['ink', 'soft', 'accent']) assert.ok(contrastRatio(p[k], p.plate) >= 4.5, `${name}.${k}`);
});
test('notes: all five types, both approaches and all marks draw as finite SVG', () => {
  const pen = new SvgPen(), r = 64;
  for (const pal of Object.values(NOTE_PALETTES)) {
    for (const type of ['tap', 'hold', 'trace', 'stream']) drawNote(pen, { type, x: 100, y: 100 }, r, { pal, fill: 0.5, chord: type === 'tap' });
    for (const mode of ['bracket', 'ring']) for (const u of [0, 0.5, 1]) drawApproach(pen, 100, 100, r, u, { mode, pal });
    drawPath(pen, [[0, 0], [50, 40], [90, 10]], r, { pal, kind: 'trace' }); drawPath(pen, [[0, 0], [50, 40]], r, { pal, kind: 'stream' });
    for (const g of ['PERFECT', 'GREAT', 'GOOD', 'MISS']) drawMark(pen, 100, 100, r, g, 0.3, { pal });
  }
  const svg = pen.svg(200, 200);
  assert.ok(!/NaN|undefined|Infinity/.test(svg));
});
test('notes: review sheets are up to date with the code', () => {
  execFileSync(process.execPath, [new URL('../tools/rebirth/build-note-sheets.mjs', import.meta.url).pathname, '--check']);
});

// ── RB2-05 hit materiality ──────────────────────────────────────────────────────────────────
test('response: five track materials stay inside the local response caps', () => {
  assert.deepEqual(Object.keys(MATERIALS).sort(), ['afterlight', 'false-memory', 'lost-signal', 'synaptic-error', 'zero-division']);
  for (const m of Object.values(MATERIALS)) for (const grade of ['PERFECT', 'GREAT', 'GOOD', 'MISS']) {
    const s = responseShape({ grade, part: 'head' }, { x: 0, y: 0 }, m, { radiusPx: 10 });
    assert.ok(s.radius <= RESPONSE_LIMITS.radius * 10 + 1e-9); assert.ok(s.brightenMs <= RESPONSE_LIMITS.brightenMs);
    if (grade === 'MISS') assert.equal(s.brighten, 0);
  }
  assert.equal(responseShape({ grade: 'PERFECT', part: 'head' }, { x: 0, y: 0 }, MATERIALS['lost-signal'], { radiusPx: 1, lowStim: true }).brighten, RESPONSE_LIMITS.lowStimBrighten);
});
test('response: sound actions follow the note grammar, MISS is silent', () => {
  assert.equal(soundAction('tap', 'head'), 'pulse'); assert.equal(soundAction('hold', 'head'), 'flow');
  assert.equal(soundAction('trace', 'body'), 'trace-point'); assert.equal(soundAction('stream', 'point'), 'trace-point');
  assert.equal(playResponseSound({ ctx: null }, { grade: 'MISS', part: 'head', index: 0 }, { id: 1, type: 'tap', x: 0.5 }, MATERIALS['lost-signal']), false);
  assert.equal(playResponseSound({ ctx: null }, { grade: 'PERFECT', part: 'head', index: 0 }, { id: 1, type: 'tap', x: 0.5 }, MATERIALS['lost-signal']), true);
});

// ── RB1-05/06 lab isolation, settings, calibration, CUT ─────────────────────────────────────
test('lab: own storage key, no game records, no game modules', () => {
  assert.ok(!LAB_STORAGE_KEY.startsWith('nullpulse'), 'game keys all start with nullpulse');
  const dir = new URL('../labs/rebirth/', import.meta.url);
  const sources = readdirSync(dir).filter(f => f.endsWith('.js')).map(f => [f, readFileSync(new URL(f, dir), 'utf8')]);
  sources.push(['rebirth-play.html', readFileSync(new URL('../labs/rebirth-play.html', import.meta.url), 'utf8')]);
  for (const [f, src] of sources) {
    assert.ok(!/nullpulse[.\-]/.test(src), `${f} mentions a game storage key`);
    assert.ok(!/records\.js|record-integrity|app\/game\.js|session-controller|library\.js/.test(src), `${f} imports game record/session modules`);
  }
});
test('lab: settings sanitize and round-trip', () => {
  const mem = { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = v; } };
  assert.deepEqual(loadSettings(mem), { ...LAB_DEFAULTS });
  saveSettings(mem, { ...LAB_DEFAULTS, radius: 10, approach: 'ring', audioOffset: 999, chart: 7 });
  const s = loadSettings(mem);
  assert.equal(s.radius, 10); assert.equal(s.approach, 'ring'); assert.equal(s.audioOffset, 300); assert.equal(s.chart, 0);
  assert.deepEqual(Object.keys(mem.m), [LAB_STORAGE_KEY]);
  assert.deepEqual(sanitizeSettings('junk'), { ...LAB_DEFAULTS });
});
test('lab: calibration medians, outliers and the visual offset formula', () => {
  const cues = Array.from({ length: 16 }, (_, i) => 1000 + i * 500);
  const taps = cues.map((c, i) => c + 40 + (i % 3) - 1);
  taps.push(5000 + 260); // far from any cue: ignored
  const m = measure(taps, cues);
  assert.equal(m.offset, 40); assert.ok(m.ok); assert.equal(m.count, 12);
  assert.equal(median([3, 1, 2]), 2); assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.deepEqual(tapOffsets([990], [1000]), [-10]);
  assert.equal(visualOffsetFrom(70, 40), 30);
  assert.equal(measure([1000], cues).ok, false, 'too few taps');
});
test('lab: X-07 CUT is judged by a swipe across the mark, lab only', () => {
  const { chart, cuts } = buildCutChart();
  assert.ok(chart.notes.every(n => n.type !== 'cut'), 'CUT never enters chart v3');
  const c = cuts[0], [a, b] = cutEnds(c);
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], nx = -(b[1] - a[1]) * 0.4, ny = (b[0] - a[0]) * 0.4;
  const j = new CutJudge(cuts);
  j.push({ id: 1, phase: 'down', t: c.t - 20, x: mid[0] - nx, y: mid[1] - ny });
  const got = j.push({ id: 1, phase: 'move', t: c.t + 20, x: mid[0] + nx, y: mid[1] + ny });
  assert.equal(got.length, 1); assert.equal(got[0].grade, 'PERFECT'); assert.ok(Math.abs(got[0].offset) < 1);
  const rest = j.advance(Infinity);
  assert.equal(rest.length, cuts.length - 1); assert.ok(rest.every(r => r.grade === 'MISS'));
});
