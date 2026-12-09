import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlayerFeedbackEvent, createRenderSnapshot } from '../src/core/contracts.js';
import { TempoMap } from '../src/engine/tempo-map.js';
import { arenaRect } from '../src/chart/geometry.js';
import {
  ResonanceField,
  normalizeResonanceEvent,
  safeAccent,
  boundedAlpha,
  fadeEnvelope,
  resolvePalette,
  atmosphericWash,
  perspectiveGrid,
  harmonicOscilloscope,
  prismaticShards,
  telemetryTicks,
  phaseGate,
  safeBloomRing,
  synapticCascade,
  meterColumns,
  gravitationalField,
  composeEditorialStage,
} from '../src/render/creative-lib.js';
import { ArenaRenderer } from '../src/render/arena-renderer.js';
import { drawResyncNotes, computeFlowTangent, drawWarpTear } from '../src/render/resync-notes.js';
import { THEMES } from '../src/render/theme.js';
import * as S from '../src/render/shapes.js';

function assertFinite(nums, label) {
  for (const n of nums) {
    assert.ok(typeof n === 'number' && Number.isFinite(n), `${label}: expected finite number, got ${n}`);
  }
}

function createMockCtx() {
  const ops = [];
  const stack = [];
  const state = {
    globalAlpha: 1,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '10px monospace',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalCompositeOperation: 'source-over',
  };

  const record = (op, args = []) => {
    assert.ok(Number.isFinite(state.globalAlpha), `non-finite globalAlpha before ${op}: ${state.globalAlpha}`);
    ops.push({ op, args, alpha: state.globalAlpha, fill: state.fillStyle, stroke: state.strokeStyle, lineWidth: state.lineWidth });
  };

  const ctx = {
    get globalAlpha() { return state.globalAlpha; },
    set globalAlpha(v) { assertFinite([v], 'globalAlpha'); state.globalAlpha = v; },
    get fillStyle() { return state.fillStyle; },
    set fillStyle(v) { state.fillStyle = v; },
    get strokeStyle() { return state.strokeStyle; },
    set strokeStyle(v) { state.strokeStyle = v; },
    get lineWidth() { return state.lineWidth; },
    set lineWidth(v) { assertFinite([v], 'lineWidth'); state.lineWidth = v; },
    get lineCap() { return state.lineCap; },
    set lineCap(v) { state.lineCap = v; },
    get lineJoin() { return state.lineJoin; },
    set lineJoin(v) { state.lineJoin = v; },
    get font() { return state.font; },
    set font(v) { state.font = v; },
    get textAlign() { return state.textAlign; },
    set textAlign(v) { state.textAlign = v; },
    get textBaseline() { return state.textBaseline; },
    set textBaseline(v) { state.textBaseline = v; },
    get globalCompositeOperation() { return state.globalCompositeOperation; },
    set globalCompositeOperation(v) { state.globalCompositeOperation = v; },

    save() { stack.push({ ...state }); record('save'); },
    restore() { Object.assign(state, stack.pop() ?? {}); record('restore'); },
    setTransform(a, b, c, d, e, f) { assertFinite([a, b, c, d, e, f], 'setTransform'); record('setTransform', [a, b, c, d, e, f]); },
    translate(x, y) { assertFinite([x, y], 'translate'); record('translate', [x, y]); },
    rotate(a) { assertFinite([a], 'rotate'); record('rotate', [a]); },
    scale(x, y) { assertFinite([x, y], 'scale'); record('scale', [x, y]); },
    beginPath() { record('beginPath'); },
    closePath() { record('closePath'); },
    moveTo(x, y) { assertFinite([x, y], 'moveTo'); record('moveTo', [x, y]); },
    lineTo(x, y) { assertFinite([x, y], 'lineTo'); record('lineTo', [x, y]); },
    arc(x, y, r, a0, a1, ccw = false) { assertFinite([x, y, r, a0, a1], 'arc'); record('arc', [x, y, r, a0, a1, ccw]); },
    bezierCurveTo(a, b, c, d, e, f) { assertFinite([a, b, c, d, e, f], 'bezierCurveTo'); record('bezierCurveTo', [a, b, c, d, e, f]); },
    rect(x, y, w, h) { assertFinite([x, y, w, h], 'rect'); record('rect', [x, y, w, h]); },
    clip() { record('clip'); },
    fill() { record('fill'); },
    stroke() { record('stroke'); },
    fillRect(x, y, w, h) { assertFinite([x, y, w, h], 'fillRect'); record('fillRect', [x, y, w, h]); },
    strokeRect(x, y, w, h) { assertFinite([x, y, w, h], 'strokeRect'); record('strokeRect', [x, y, w, h]); },
    fillText(txt, x, y) { assertFinite([x, y], 'fillText'); record('fillText', [String(txt), x, y]); },
    strokeText(txt, x, y) { assertFinite([x, y], 'strokeText'); record('strokeText', [String(txt), x, y]); },
    measureText(txt) { return { width: String(txt).length * 7 }; },
    setLineDash(arr) { for (const n of arr) assertFinite([n], 'setLineDash'); record('setLineDash', [...arr]); },
    createPattern() { return { setTransform() {} }; },
    drawImage() { record('drawImage'); },
    ops,
  };
  return ctx;
}

function createMockCanvas(W = 390, H = 664) {
  const ctx = createMockCtx();
  return {
    width: W,
    height: H,
    ctx,
    getContext() { return ctx; },
  };
}

class MockPath2D {
  constructor() { this.ops = []; }
  moveTo(x, y) { assertFinite([x, y], 'Path2D.moveTo'); this.ops.push(['M', x, y]); }
  lineTo(x, y) { assertFinite([x, y], 'Path2D.lineTo'); this.ops.push(['L', x, y]); }
  ellipse(x, y, rx, ry, rot, a0, a1) { assertFinite([x, y, rx, ry, rot, a0, a1], 'Path2D.ellipse'); this.ops.push(['E', x, y, rx, ry, a0, a1]); }
  closePath() { this.ops.push(['Z']); }
}

function withMockPath2D(fn) {
  const had = 'Path2D' in globalThis;
  const prev = globalThis.Path2D;
  globalThis.Path2D = MockPath2D;
  try { return fn(); }
  finally {
    if (had) globalThis.Path2D = prev;
    else delete globalThis.Path2D;
  }
}

// ------------------------------------------------------------------ 1. creative-lib primitives

test('creative-lib color, alpha, and envelope helpers enforce safety invariants', () => {
  // Gold (#C2A15E) on bright paper (#F7F8F6) falls back to ink (#101418)
  assert.equal(safeAccent(THEMES.afterlight.accent, THEMES.afterlight.paper, THEMES.afterlight.ink), THEMES.afterlight.ink);
  // Acid green (#B6FF2E) on dark ink (#09090B) stays intact
  assert.equal(safeAccent(THEMES['synaptic-error'].accent, THEMES['synaptic-error'].ink, THEMES['synaptic-error'].paper), THEMES['synaptic-error'].accent);

  assert.equal(boundedAlpha(0.95, 0.36), 0.36);
  assert.equal(boundedAlpha(NaN, 0.36), 0);
  assert.equal(fadeEnvelope(0, 0.4), 0);
  assert.ok(fadeEnvelope(0.1, 0.4) > 0.9);
  assert.equal(fadeEnvelope(0.4, 0.4), 0);

  const pal = resolvePalette({ accent: '#C2A15E' }, THEMES.afterlight);
  assert.equal(pal.bg, THEMES.afterlight.paper);
  assert.equal(pal.accStroke, THEMES.afterlight.ink);
});

test('creative-lib primitives produce deterministic, finite, reduced-motion-safe, bounded draws', () => {
  const rect = arenaRect(390, 664);
  const runAll = (opts = {}) => {
    const ctx = createMockCtx();
    atmosphericWash(ctx, rect, { color: '#BCD3E6', secondary: '#C2A15E', alpha: 0.9, shift: 1.2, ...opts });
    perspectiveGrid(ctx, rect, { color: '#FFFFFF', accent: '#B6FF2E', alpha: 0.9, scroll: 0.4, tilt: 0.2, ...opts });
    harmonicOscilloscope(ctx, rect.l + 10, rect.t + 120, rect.r - 10, rect.t + 120, { t: 2.3, glass: true, color: '#FFFFFF', accent: '#B6FF2E', alpha: 0.85, ...opts });
    prismaticShards(ctx, rect.l + rect.w / 2, rect.t + rect.h / 2, { count: 8, radius: 54, rot: 0.9, color: '#FFFFFF', accent: '#FF1E56', alpha: 0.9, ...opts });
    telemetryTicks(ctx, rect.l + 12, rect.t + 16, rect.w - 24, 10, { count: 16, activeIndex: 5, label: 'TELEMETRY', alpha: 0.5, ...opts });
    phaseGate(ctx, rect.l + rect.w / 2, rect.t + rect.h / 2, 72, { sides: 6, progress: 0.75, rot: 0.5, accent: '#B6FF2E', ...opts });
    safeBloomRing(ctx, rect.l + rect.w / 2, rect.t + rect.h / 2, 42, { alpha: 0.95, maxAlpha: 0.42, accent: '#FF1E56', bg: '#09090B', ...opts });
    composeEditorialStage(ctx, rect, 2.3, {
      calm: 0.8,
      motion: !opts.reducedMotion,
      low: !!opts.low,
      scheme: S.SCHEMES.dark,
      accent: '#B6FF2E',
    }, [
      { type: 'wash', alpha: 0.2 },
      { type: 'grid', alpha: 0.2 },
      { type: 'ribbon', glass: true, alpha: 0.4 },
      { type: 'shards', alpha: 0.35 },
      { type: 'gate', alpha: 0.4 },
      { type: 'telemetry', alpha: 0.45 },
      { type: 'bloom', alpha: 0.4 },
    ]);
    return ctx.ops;
  };

  // Determinism check
  const opsA = runAll({ reducedMotion: false });
  const opsB = runAll({ reducedMotion: false });
  assert.ok(opsA.length > 60);
  assert.deepEqual(opsA, opsB);

  // Reduced motion check: freezes dynamic tilt/rotation/oscillation & produces calmer/distinct output
  const opsReduced = runAll({ reducedMotion: true });
  assert.ok(opsReduced.length > 40);
  const dynamicRotsNormal = opsA.filter(o => o.op === 'rotate' && Math.abs(o.args[0]) > 1e-6 && Math.abs(o.args[0] + Math.PI / 6) > 1e-6);
  const dynamicRotsReduced = opsReduced.filter(o => o.op === 'rotate' && Math.abs(o.args[0]) > 1e-6 && Math.abs(o.args[0] + Math.PI / 6) > 1e-6);
  assert.ok(dynamicRotsNormal.length >= 2, 'dynamic rotations execute in normal motion');
  assert.equal(dynamicRotsReduced.length, 0, 'dynamic rotations freeze under reducedMotion');

  // Low-spec check: reduces geometric density cleanly
  const opsLow = runAll({ reducedMotion: false, low: true });
  assert.ok(opsLow.length < opsA.length, 'low spec reduces draw density');

  // Extreme NaN/Infinity inputs never crash or emit non-finite coordinates
  const dirtyCtx = createMockCtx();
  harmonicOscilloscope(dirtyCtx, NaN, Infinity, -Infinity, NaN, { amp: NaN, t: Infinity });
  prismaticShards(dirtyCtx, NaN, Infinity, { radius: NaN, rot: Infinity });
  safeBloomRing(dirtyCtx, NaN, NaN, -5, { alpha: Infinity });
});

// ------------------------------------------------------------------ 2. ResonanceField

test('ResonanceField normalizes feedback events, caps entity pool, updates/prunes, and distinguishes actions', () => {
  const rect = arenaRect(390, 664);
  const field = new ResonanceField({ maxEvents: 12 });

  // Preserves canonical createPlayerFeedbackEvent fields & raw object fields alike
  const canonical = createPlayerFeedbackEvent(
    { id: 'n1', action: 'pulse', rating: 'PERFECT', x: 0.25, y: 0.4, combo: 12, cadence: true },
    { midi: 74, role: 'piano', intensity: 1.1 },
    { trackId: 'afterlight', root: 62, combo: 12, t: 4.5, rect },
  );
  const raw = { action: 'flow', rating: 'GREAT', x: 0.6, y: 0.5, t: 4.6, dx: 1, dy: -0.5, combo: 13 };
  const normCanon = normalizeResonanceEvent(canonical, { rect });
  assert.equal(normCanon.t, 4.5);
  assert.equal(normCanon.combo, 12);
  assert.equal(normCanon.trackId, 'afterlight');

  field.trigger(canonical);
  field.emit(raw);
  field.trigger({ action: 'trace', rating: 'HOLD', x: 0.5, y: 0.5, t: 4.65, sustain: true, coverage: 0.85 });
  field.trigger({ action: 'phase', rating: 'PERFECT', x: 0.5, y: 0.3, t: 4.7, combo: 26 });
  field.trigger({ action: 'pulse', rating: 'MISS', x: 0.4, y: 0.7, t: 4.72 });

  assert.equal(field.active(4.8).length, 5);

  const ctx = createMockCtx();
  field.draw(ctx, rect, 4.8, { bg: '#09090B', fg: '#FFFFFF', accent: '#B6FF2E' });
  assert.ok(ctx.ops.some(o => o.op === 'arc'), 'draws resonance arcs');
  assert.ok(ctx.ops.some(o => o.op === 'closePath'), 'draws diamond flow wake');

  // Misses draw strictly muted low-alpha dissipation
  const missField = new ResonanceField();
  missField.trigger({ action: 'pulse', rating: 'MISS', x: 0.5, y: 0.5, t: 1.0 });
  const missCtx = createMockCtx();
  missField.draw(missCtx, rect, 1.05, { bg: '#09090B', fg: '#FFFFFF', accent: '#FF1E56' });
  const missStrokes = missCtx.ops.filter(o => o.op === 'stroke');
  assert.ok(missStrokes.length >= 1);
  for (const s of missStrokes) assert.ok(s.alpha <= 0.25, `miss stroke alpha ${s.alpha} must stay muted`);

  // Bounded entity pool: 40 rapid triggers cap cleanly at maxEvents=12
  for (let i = 0; i < 40; i++) {
    field.trigger({ action: 'pulse', rating: 'PERFECT', x: (i % 10) / 10, y: 0.5, t: 5.0 + i * 0.01, combo: i });
  }
  assert.equal(field.items.length, 12);
  assert.equal(field.active(5.45).length, 12);

  // Prune removes expired items by timestamp
  field.prune(10.0);
  assert.equal(field.active(10.0).length, 0);

  // Delta-time update(dt) lifecycle + clear()
  const dtField = new ResonanceField({ maxEvents: 8 });
  dtField.trigger({ action: 'flow', rating: 'PERFECT', x: 0.5, y: 0.5 });
  dtField.update(0.12);
  assert.equal(dtField.active().length, 1);
  dtField.update(1.2);
  assert.equal(dtField.active().length, 0);
  dtField.trigger({ action: 'pulse', rating: 'GOOD', x: 0.5, y: 0.5 });
  dtField.clear();
  assert.equal(dtField.active().length, 0);
});

test('ResonanceField honors reducedMotion calm mode', () => {
  const rect = arenaRect(390, 664);
  const normal = new ResonanceField({ reducedMotion: false });
  const calm = new ResonanceField({ reducedMotion: true });

  const ev = { action: 'phase', rating: 'PERFECT', x: 0.5, y: 0.5, t: 2.0, combo: 25 };
  const nItem = normal.trigger(ev);
  const cItem = calm.trigger(ev);
  assert.ok(cItem.dur < nItem.dur, 'reducedMotion shortens resonance lifetime');

  const nCtx = createMockCtx();
  const cCtx = createMockCtx();
  normal.draw(nCtx, rect, 2.08, { bg: '#09090B', fg: '#FFFFFF', accent: '#B6FF2E' }, { reducedMotion: false });
  calm.draw(cCtx, rect, 2.08, { bg: '#09090B', fg: '#FFFFFF', accent: '#B6FF2E' }, { reducedMotion: true });

  const maxAlphaNormal = Math.max(...nCtx.ops.filter(o => o.op === 'stroke').map(o => o.alpha));
  const maxAlphaCalm = Math.max(...cCtx.ops.filter(o => o.op === 'stroke').map(o => o.alpha));
  assert.ok(maxAlphaCalm < maxAlphaNormal, 'reducedMotion lowers peak stroke alpha');
});

// ------------------------------------------------------------------ 3. ArenaRenderer integration

test('ArenaRenderer attaches ResonanceField, exposes resonate/reset, invokes presentation.onResonance, and stays backward-compatible', () => {
  withMockPath2D(() => {
    const canvas = createMockCanvas(390, 664);
    const renderer = new ArenaRenderer(canvas);
    renderer.resize(390, 664, 1);
    assert.ok(renderer.resonance instanceof ResonanceField);

    const tempo = new TempoMap({ bpm: 120 });
    const onResonanceCalls = [];
    const trackWithHook = {
      id: 'test-track',
      no: '01',
      title: 'TEST',
      bpm: 120,
      key: 'Cm',
      tempo,
      clearAt: 16,
      endAt: 18,
      sections: [{ id: 'intro', name: 'INTRO', from: 1, to: 8, start: 0, end: 16 }],
      chart: [],
      rhythm: [],
      rhythmRules: 'resync-1',
      theme: THEMES['synaptic-error'],
      presentation: {
        ownsText: true,
        scheme: () => 'dark',
        draw() {},
        onResonance(ctx, rect, t, st, events, resonance) {
          onResonanceCalls.push({ ctx, rect, t, st, events: [...events], resonance });
        },
      },
    };

    // Baseline draw without calling resonate() works identically
    renderer.draw(1.0, createRenderSnapshot({ track: trackWithHook, game: true }));
    assert.equal(onResonanceCalls.length, 1);
    assert.equal(onResonanceCalls[0].events.length, 0);

    // Trigger resonance via canonical feedback event
    const fe = createPlayerFeedbackEvent(
      { id: 'p1', action: 'pulse', rating: 'PERFECT', x: 0.45, y: 0.55, combo: 8 },
      { midi: 69, role: 'piano', intensity: 1.05 },
      { trackId: 'test-track', combo: 8, t: 1.0, rect: renderer.rect },
    );
    renderer.resonate(fe);
    assert.equal(renderer.resonanceEvents.length, 1);

    renderer.draw(1.1, createRenderSnapshot({ track: trackWithHook, game: true }));
    assert.equal(onResonanceCalls.length, 2);
    assert.equal(onResonanceCalls[1].events.length, 1);
    assert.equal(onResonanceCalls[1].events[0].id, 'p1');
    assert.strictEqual(onResonanceCalls[1].resonance, renderer.resonance);

    // Reset clears both resonance field and buffered events
    renderer.reset();
    assert.equal(renderer.resonance.active(1.1).length, 0);
    assert.equal(renderer.resonanceEvents.length, 0);

    // Track omitting onResonance and presentation entirely works identically
    const trackPlain = { ...trackWithHook, presentation: { ownsText: true, scheme: () => 'dark', draw() {} } };
    renderer.resonate({ action: 'flow', rating: 'PERFECT', x: 0.5, y: 0.5, t: 2.0 });
    renderer.draw(2.08, createRenderSnapshot({ track: trackPlain, game: true }));
    assert.equal(renderer.resonance.active(2.08).length, 1);
    // Drawing well past expiration prunes cleanly
    renderer.draw(4.5, createRenderSnapshot({ track: trackPlain, game: true }));
    assert.equal(renderer.resonance.active(4.5).length, 0);
  });
});

// ------------------------------------------------------------------ 4. resync-notes.js grammar & reducedMotion

test('resync-notes renders upgraded FLOW tangent chevrons + tail, HOLD/TRACE lock halos + tether + progress ring, and tapered warp tears', () => {
  withMockPath2D(() => {
    const rect = arenaRect(390, 664);
    const t = 2.0;

    // Tangent computation along a horizontal/diagonal FLOW sequence
    const flowA = { id: 'f1', type: 'flow', at: 1.8, warnAt: 1.2, x: 0.2, y: 0.5, progress: 0.9, late: 0 };
    const flowB = { id: 'f2', type: 'flow', at: 2.0, warnAt: 1.4, x: 0.5, y: 0.5, progress: 1.0, late: 0 };
    const flowC = { id: 'f3', type: 'flow', at: 2.2, warnAt: 1.6, x: 0.8, y: 0.35, progress: 0.7, late: 0 };
    const tanB = computeFlowTangent(flowB, [flowA, flowB, flowC], rect);
    assert.ok(tanB.ux > 0.7, `expected positive rightward tangent ux, got ${tanB.ux}`);
    assert.ok(tanB.uy < 0, `expected upward diagonal turn uy < 0, got ${tanB.uy}`);

    // Stationary HOLD TRACE + Moving TRACE + PULSE warp accent
    const holdHead = { id: 'h0', type: 'trace', group: 'g-hold', at: 1.6, warnAt: 1.0, x: 0.3, y: 0.7, progress: 1, late: 0 };
    const holdEnd = { id: 'h1', type: 'trace-point', group: 'g-hold', at: 2.6, warnAt: 1.0, x: 0.3, y: 0.7, sustain: true, progress: 1, late: 0 };
    const pulseWarp = { id: 'p1', type: 'pulse', at: 2.02, warnAt: 1.4, x: 0.75, y: 0.72, progress: 0.96, late: 0, warp: true, cadence: true, midi: 74 };

    const rhythm = [flowA, flowB, flowC, holdHead, holdEnd, pulseWarp];
    const snap = {
      track: { rhythm, theme: THEMES.afterlight },
      notes: [flowB, flowC, holdHead, pulseWarp],
      resolved: [{ n: flowA, event: { rating: 'PERFECT', errorMs: -11 }, t: 1.88 }],
      trace: { group: 'g-hold', x: rect.l + rect.w * 0.34, y: rect.t + rect.h * 0.68 },
      player: {
        x: rect.l + rect.w * 0.36,
        y: rect.t + rect.h * 0.66,
        warpFromX: rect.l + rect.w * 0.2,
        warpFromY: rect.t + rect.h * 0.3,
        warpAt: 1.92,
      },
    };

    const stMotion = {
      scheme: S.schemeFor('paper', THEMES.afterlight),
      accent: THEMES.afterlight.accent,
      motion: true,
      low: false,
      d: { beatFloat: 4 },
    };

    const ctx = createMockCtx();
    drawResyncNotes(ctx, rect, t, snap, stMotion);

    // Check high-contrast paper rule: weak gold (#C2A15E) must never be used as a stroke on #F7F8F6
    const goldStrokes = ctx.ops.filter(o => o.op === 'stroke' && o.stroke === THEMES.afterlight.accent);
    assert.equal(goldStrokes.length, 0, 'weak gold accent must fall back to high-contrast ink on daylight paper');

    // Verify HOLD label, tether dashed lines, lock halo arcs, and tapered cleave fills rendered
    assert.ok(ctx.ops.some(o => o.op === 'fillText' && o.args[0] === 'HOLDING'));
    assert.ok(ctx.ops.some(o => o.op === 'setLineDash' && o.args.length === 2));
    assert.ok(ctx.ops.some(o => o.op === 'arc'), 'draws lock-on halo & progress ring arcs');
    assert.ok(ctx.ops.some(o => o.op === 'fill'), 'draws tapered cleave and kinetic flow tail polygons');

    // Moving TRACE progress ring path
    const traceHead = { id: 't0', type: 'trace', group: 'g-move', at: 1.7, warnAt: 1.1, x: 0.25, y: 0.3, progress: 1, late: 0 };
    const traceMid = { id: 't1', type: 'trace-point', group: 'g-move', at: 2.1, warnAt: 1.1, x: 0.55, y: 0.4, progress: 1, late: 0 };
    const traceEnd = { id: 't2', type: 'trace-point', group: 'g-move', at: 2.5, warnAt: 1.1, x: 0.8, y: 0.28, progress: 0.8, late: 0 };
    const moveCtx = createMockCtx();
    drawResyncNotes(moveCtx, rect, 2.0, {
      track: { theme: THEMES['synaptic-error'] }, // omit rhythm intentionally to verify safe fallback
      notes: [traceHead, traceMid, traceEnd],
      resolved: [],
      trace: { group: 'g-move' },
      player: { x: rect.l + rect.w * 0.45, y: rect.t + rect.h * 0.36 },
    }, {
      scheme: S.SCHEMES.dark,
      accent: THEMES['synaptic-error'].accent,
      motion: true,
      low: false,
      d: { beatFloat: 2 },
    });
    assert.ok(moveCtx.ops.some(o => o.op === 'arc' && Math.abs(o.args[2] - 11) < 1e-6), 'draws active progress ring on trace pace bead');

    // Tapered warp tear under reducedMotion: renders calm, low-alpha, non-expanding vector without strobing
    const warpFull = createMockCtx();
    const warpCalm = createMockCtx();
    const player = { x: 260, y: 420, warpFromX: 90, warpFromY: 160, warpAt: 1.94 };
    drawWarpTear(warpFull, player, 2.0, { motion: true, low: false }, '#FFFFFF', '#B6FF2E', '#09090B');
    drawWarpTear(warpCalm, player, 2.0, { motion: false, low: false }, '#FFFFFF', '#B6FF2E', '#09090B');
    assert.ok(warpFull.ops.length > warpCalm.ops.length, 'full motion draws cleave + wake chevrons; reducedMotion stays calm');
    const maxCalmAlpha = Math.max(...warpCalm.ops.filter(o => o.op === 'stroke' || o.op === 'fill').map(o => o.alpha));
    assert.ok(maxCalmAlpha <= 0.35, `reducedMotion warp tear alpha ${maxCalmAlpha} stays calm`);
  });
});

test('RM-02: synapticCascade, meterColumns, and gravitationalField are deterministic, finite, and respect low/reducedMotion', () => {
  const rect = arenaRect(390, 664);
  const nodes = [
    { x: 0.16, y: 0.32 },
    { x: 0.42, y: 0.24 },
    { x: 0.68, y: 0.48 },
    { x: 0.84, y: 0.62 },
  ];

  const runNew = (opts = {}) => {
    const ctx = createMockCtx();
    synapticCascade(ctx, rect, nodes, { activeIndex: 1, progress: 0.6, accent: '#B6FF2E', ...opts });
    meterColumns(ctx, rect, { subdivisions: [3, 2, 2], activeStep: 3, accent: '#2F5BFF', ...opts });
    gravitationalField(ctx, rect, rect.l + rect.w / 2, rect.t + rect.h * 0.42, { pull: 0.65, phase: 0.4, accent: '#FFD000', ...opts });
    return ctx.ops;
  };

  const a = runNew();
  const b = runNew();
  assert.ok(a.length > 40);
  assert.deepEqual(a, b);
  assert.ok(a.some(o => o.op === 'bezierCurveTo'), 'gravitationalField renders curved geodesic spokes');

  const lowOps = runNew({ low: true });
  assert.ok(lowOps.length < a.length, 'low mode trims density across new primitives');

  const dirty = createMockCtx();
  synapticCascade(dirty, rect, [{ x: NaN, y: Infinity }, { x: -5, y: 9 }], { activeIndex: NaN, progress: Infinity });
  meterColumns(dirty, rect, { subdivisions: [0, NaN, 2], activeStep: Infinity });
  gravitationalField(dirty, rect, NaN, Infinity, { pull: NaN, phase: Infinity, rings: NaN });
});

