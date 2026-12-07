import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, validateTheme, contrast, hueDistance, HAZARD } from '../src/render/theme.js';
import { TRACKS } from '../src/tracks/registry.js';
import { SIGNAL } from '../src/render/motifs.js';

test('every playable track has a theme that passes validation', () => {
  for (const entry of TRACKS.filter(e => e.status === 'playable')) {
    assert.ok(entry.theme, entry.id);
    assert.deepEqual(validateTheme(entry.theme), [], entry.id);
  }
});

test('hazards stay the shared hot pink pattern; accents are separate roles', () => {
  for (const theme of Object.values(THEMES)) assert.equal(theme.hazard, HAZARD);
  assert.equal(HAZARD, SIGNAL);
  assert.equal(THEMES['lost-signal'].accent, SIGNAL, 'LOST SIGNAL keeps its look');
  assert.ok(hueDistance(THEMES['synaptic-error'].accent, HAZARD) > 60, 'acid green is far from the hazard pink');
  assert.ok(hueDistance(THEMES['zero-division'].accent, HAZARD) > 60);
});

test('the vermilion concept accent is flagged: too close to the hazard pink to ship as is', () => {
  assert.ok(validateTheme(THEMES['after-the-end']).some(p => p.includes('hazard')));
});

test('accent text contrast and ground contrast', () => {
  for (const theme of Object.values(THEMES)) {
    assert.ok(contrast(theme.accent, theme.accentInk) >= 4.5, theme.id);
    assert.ok(contrast(theme.ink, theme.paper) >= 12, theme.id);
  }
});

test('roadmap order and ids are stable (records are keyed by id)', () => {
  assert.deepEqual(TRACKS.map(t => [t.no, t.id]), [['01', 'lost-signal'], ['02', 'synaptic-error'], ['03', 'afterlight'], ['04', 'zero-division'], ['05', 'after-the-end']]);
  for (const t of TRACKS) assert.equal(typeof t.load === 'function', t.status === 'playable', `${t.id}: only playable tracks load`);
});

test('registry timing agrees with itself and with the AFTERLIGHT concept (146 BPM, 64 bars, B♭ major)', () => {
  for (const t of TRACKS) assert.ok(Math.abs(t.lengthSec - t.bars * 4 * 60 / t.bpm) < 0.1, `${t.id}: ${t.bars} bars @ ${t.bpm} ≠ ${t.lengthSec}s`);
  const afterlight = TRACKS.find(t => t.id === 'afterlight');
  assert.deepEqual([afterlight.bpm, afterlight.bars, afterlight.lengthSec], [146, 64, 105.2]);
  assert.match(afterlight.key, /^B♭ major/);
  assert.equal(afterlight.status, 'concept', 'not made yet: never listed as playable');
});
