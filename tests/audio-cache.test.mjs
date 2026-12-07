// Phase VI — decoded-audio cache bounded by memory, not only by count (13 albums on a phone).
import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioCache, AUDIO_BUDGET, decodedBytes } from '../src/app/audio-cache.js';
import { AUDIO_META as AL } from '../src/tracks/afterlight/audio-meta.js';
import { TRACKS } from '../src/tracks/registry.js';

const MB = 2 ** 20;

test('decoded size estimate: Float32 PCM at the context rate', () => {
  assert.equal(decodedBytes({ fileSec: 1, channels: 2 }, 48000), 384000);
  const al = decodedBytes(AL, 48000) / MB;
  assert.ok(al > 38 && al < 42, `AFTERLIGHT ≈ ${al.toFixed(1)} MB`);
  // the longest planned track (AFTER THE END, 2:52 + tail) still fits the normal budget on its own
  const longest = Math.max(...TRACKS.map(t => t.lengthSec));
  assert.ok(decodedBytes({ fileSec: longest + 6, channels: 2 }, 48000) < AUDIO_BUDGET.normal / 2);
});

test('LRU within the budget; the newest entry always stays; evictions are reported', () => {
  let budget = 100, evicted = [];
  const c = new AudioCache({ budget: () => budget, maxEntries: 3, onEvict: id => evicted.push(id) });
  c.put('a', 'A', 40); c.put('b', 'B', 40);
  assert.deepEqual(c.ids(), ['a', 'b']);
  assert.equal(c.get('a'), 'A'); // a becomes most recent
  c.put('c', 'C', 40);           // 120 > 100 → evict LRU (b)
  assert.deepEqual(c.ids(), ['a', 'c']);
  assert.deepEqual(evicted, ['b']);
  c.put('huge', 'H', 500);       // over budget alone: kept, everything else goes
  assert.deepEqual(c.ids(), ['huge']);
  budget = 1000;
  c.put('x', 1, 1); c.put('y', 1, 1); c.put('z', 1, 1);
  assert.equal(c.size, 3, 'maxEntries still applies');
  assert.equal(c.get('missing'), undefined);
});

test('delete only removes the matching entry (a stale failed download cannot drop a newer one)', () => {
  const c = new AudioCache({ budget: () => 1e9 });
  const first = {}, second = {};
  c.put('t', first, 1);
  c.put('t', second, 1);
  assert.equal(c.delete('t', first), false);
  assert.equal(c.get('t'), second);
  assert.equal(c.delete('t', second), true);
  assert.equal(c.has('t'), false);
});

test('low-spec budget keeps a single album of the planned lengths; normal keeps the usual pair', () => {
  const bytes = t => decodedBytes({ fileSec: t.lengthSec + 5, channels: 2 }, 48000);
  const sizes = TRACKS.map(bytes);
  const pairs = sizes.flatMap((a, i) => sizes.slice(i + 1).map(b => a + b));
  assert.ok(pairs.every(p => p <= AUDIO_BUDGET.normal), 'any two tracks fit the normal budget (preview + stage)');
  assert.ok(sizes.every(s => s <= AUDIO_BUDGET.low), 'any one track fits the low-spec budget');
});
