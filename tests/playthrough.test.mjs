import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK } from '../src/tracks/lost-signal/track.js';
import { arenaRect, hazardDistance } from '../src/chart/geometry.js';
import { StageRun } from '../src/engine/stage.js';

// This driver has perfect chart knowledge. It checks that the rendered-size
// runtime can complete a full song using the same bounded drag as a player.
const rect = arenaRect(390, 613);
const beatSec = TRACK.tempo.spb(0);

function nextDrag(run) {
  const { x, y } = run.player;
  let best = -Infinity, direction = [0, 0];
  for (const radius of [0, 27, 65, 108]) {
    const options = radius ? 16 : 1;
    for (let i = 0; i < options; i++) {
      const angle = i * Math.PI / 8;
      const dx = Math.max(rect.l - x, Math.min(rect.r - x, Math.cos(angle) * radius));
      const dy = Math.max(rect.t - y, Math.min(rect.b - y, Math.sin(angle) * radius));
      const distance = Math.hypot(dx, dy);
      let merit = -distance * 0.08;
      for (let dt = 0.025; dt <= 0.65; dt += 0.025) {
        const t = run.t + dt, ratio = distance ? Math.min(1, dt * 410 / distance) : 0;
        let margin = 41;
        for (const e of run.timeline.active(t)) {
          if (t < e.tHit || t >= e.tEnd) continue;
          margin = Math.min(margin, hazardDistance(e, rect, x + dx * ratio, y + dy * ratio, t, beatSec));
        }
        merit += margin < 12 ? (margin - 20) * (1 - dt * 0.7) * 5 : margin * 0.03;
      }
      if (merit > best) { best = merit; direction = [dx / 1.25, dy / 1.25]; }
    }
  }
  return direction;
}

for (const difficulty of TRACK.difficulties) {
  test(`runtime playthrough clears LOST SIGNAL ${difficulty.label} at the mobile field size`, () => {
    const track = { ...TRACK, chart: difficulty.chart };
    const from = -3 * beatSec;
    const run = new StageRun({ track, mode: 'stage', rect, from });
    for (let tick = 1; !run.result && tick < (track.endAt - from + 1) * 60; tick++) {
      if (tick % 3 === 0 && run.t < track.clearAt) {
        run.release();
        run.drag(...nextDrag(run));
      }
      assert.ok(run.advance(from + tick / 60));
    }
    assert.ok(run.result?.cleared);
    assert.equal(run.result.progress, 1);
    if (difficulty.id !== 'expert') assert.equal(run.result.hits, 0);
  });
}
