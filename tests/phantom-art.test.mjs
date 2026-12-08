import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ART } from '../src/tracks/false-memory/art.js';
import { drawPhantomLocation, setPhantomMode } from '../src/tracks/false-memory/phantom.js';

test('PHANTOM locations follow the score without touching classic or low-quality rendering', () => {
  const oldWindow = globalThis.window, oldImage = globalThis.Image;
  const requests = new Set(), draws = [], photos = [];
  globalThis.window = { location: { search: '?phantom=1' } };
  globalThis.Image = class {
    complete = true;
    naturalWidth = 1600;
    naturalHeight = 900;
    set src(v) {
      this.url = v;
      const bytes = readFileSync(new URL(v));
      requests.add(v.split('/').at(-1));
      if (v.endsWith('.jpg')) assert.equal(bytes.readUInt16BE(0), 0xffd8);
    }
  };
  const ctx = {
    globalAlpha: 1, save() {}, restore() { this.globalAlpha = 1; },
    drawImage(img, ...rect) { draws.push([img.url.split('/').at(-1), this.globalAlpha, ...rect]); },
  };
  const rect = { l: 12, t: 24, w: 366, h: 780 };
  const options = {
    ctx, rect, t: 4, sec: { id: 'rewind', from: 0, to: 3 },
    m: { at: bar => 2 * bar }, calm: 1, motion: true, low: false,
  };
  const p = new Proxy({
    group(_o, paint) { paint(p); },
    photo(img) { photos.push(img.url.split('/').at(-1)); },
  }, { get: (obj, prop) => obj[prop] ?? (() => {}) });
  try {
    assert.equal(drawPhantomLocation({ ...options, t: 0 }), false);
    assert.equal(drawPhantomLocation({ ...options, low: true }), false);
    assert.equal(drawPhantomLocation({ ...options, sec: { ...options.sec, id: 'exposure' } }), false);
    for (const id of ['rewind', 'room', 'deja-vu']) {
      assert.equal(drawPhantomLocation({ ...options, sec: { ...options.sec, id } }), true);
    }
    assert.deepEqual(draws.map(d => d[0]), ['phantom-station.jpg', 'phantom-room.jpg', 'phantom-room-recall.jpg']);
    for (const [, alpha, sx, sy, sw, sh, x, y, w, h] of draws) {
      assert.equal(alpha, 0.13);
      assert.ok(sx >= 0 && sy >= 0 && sw <= 1600 && sh <= 900);
      assert.deepEqual([x, y, w, h], [rect.l, rect.t, rect.w, rect.h]);
    }
    assert.equal(drawPhantomLocation({ ...options, t: 0, motion: false }), true);
    ART.backdrop(p, 390, 844, 0, { phantom: true });
    assert.deepEqual(photos.filter(name => name.startsWith('phantom-memory')), [
      'phantom-memory-01.jpg', 'phantom-memory-02.jpg', 'phantom-memory-03.jpg',
    ]);
    photos.length = 0;
    ART.backdrop(p, 390, 844, 0, { phantom: false });
    assert.equal(photos.length, 0);
    setPhantomMode(false);
    assert.equal(drawPhantomLocation(options), false);
    assert.equal([...requests].filter(f => f.startsWith('phantom-memory')).length, 3);
  } finally {
    globalThis.window = oldWindow;
    globalThis.Image = oldImage;
  }
});
