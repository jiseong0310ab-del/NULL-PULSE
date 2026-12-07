import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, validateTheme, contrast, hueDistance, HAZARD, themeOf, isAchromatic } from '../src/render/theme.js';
import { TRACKS, trackById } from '../src/tracks/registry.js';
import { beatsOf } from '../src/tracks/manifest-schema.js';
import { SIGNAL } from '../src/render/motifs.js';

test('every playable track has a theme that passes validation', () => {
  for (const entry of TRACKS.filter(e => e.status === 'playable')) {
    assert.ok(entry.theme, entry.id);
    assert.deepEqual(validateTheme(entry.theme), [], entry.id);
  }
});

test('hazards stay the shared hot pink pattern; accents are separate roles', () => {
  for (const theme of [...Object.values(THEMES), ...TRACKS.map(t => t.theme)]) assert.equal(theme.hazard, HAZARD);
  assert.equal(HAZARD, SIGNAL);
  assert.equal(THEMES['lost-signal'].accent, SIGNAL, 'LOST SIGNAL keeps its look');
  assert.ok(hueDistance(THEMES['synaptic-error'].accent, HAZARD) > 60, 'acid green is far from the hazard pink');
  assert.ok(hueDistance(trackById('zero-division').theme.accent, HAZARD) > 60);
});

test('a chromatic accent near the hazard pink is flagged; an achromatic accent is exempt from the hue rule', () => {
  const base = trackById('after-the-end').theme;
  // the original vermilion plan for AFTER THE END, rejected in Phase III and replaced in Phase VI
  assert.ok(validateTheme({ ...base, accent: '#FF4B1F', ground: 'dark', paper: '#F4F1EA' }).some(p => p.includes('hazard')));
  const nullPulse = trackById('null-pulse').theme;
  assert.ok(isAchromatic(nullPulse.accent));
  assert.deepEqual(validateTheme(nullPulse), []);
  assert.ok(!isAchromatic('#C2A15E') && !isAchromatic(HAZARD));
});

test('themeOf: ids, theme objects and registry entries (manifest themes need no entry in THEMES)', () => {
  assert.equal(themeOf('afterlight'), THEMES.afterlight);
  assert.equal(themeOf(trackById('paradox')), trackById('paradox').theme);
  assert.equal(themeOf(trackById('paradox').theme), trackById('paradox').theme);
  assert.equal(themeOf('unknown'), THEMES['lost-signal']);
  assert.equal(THEMES['zero-division'], undefined, 'concept themes live in their manifests');
});

test('accent text contrast and ground contrast', () => {
  for (const theme of TRACKS.map(t => t.theme)) {
    assert.ok(contrast(theme.accent, theme.accentInk) >= 4.5, theme.id);
    assert.ok(contrast(theme.ink, theme.paper) >= 12, theme.id);
  }
});

test('roadmap order and ids are stable (records are keyed by id) — full list in registry.test.mjs', () => {
  assert.deepEqual(TRACKS.slice(0, 4).map(t => [t.no, t.id]), [['01', 'lost-signal'], ['02', 'synaptic-error'], ['03', 'afterlight'], ['04', 'zero-division']]);
  assert.deepEqual([TRACKS.at(-1).no, TRACKS.at(-1).id], ['13', 'after-the-end']);
  for (const t of TRACKS) assert.equal(typeof t.load === 'function', t.status === 'playable', `${t.id}: only playable tracks load`);
});

test('registry timing agrees with itself and with AFTERLIGHT (146 BPM, 64 bars, B♭ major)', () => {
  for (const t of TRACKS) assert.ok(Math.abs(t.lengthSec - beatsOf(t) * 60 / t.bpm) < 0.1, `${t.id}: ${beatsOf(t)} beats @ ${t.bpm} ≠ ${t.lengthSec}s`);
  const afterlight = TRACKS.find(t => t.id === 'afterlight');
  assert.deepEqual([afterlight.bpm, afterlight.bars, afterlight.lengthSec], [146, 64, 105.2]);
  assert.match(afterlight.key, /^B♭ major/);
  assert.equal(afterlight.status, 'playable');
});
