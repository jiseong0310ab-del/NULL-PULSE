// Hazard geometry in pixel space. Shared by the renderer, collision/graze judgement and the
// offline playability validator, so what is drawn is exactly what is tested.

export const CORE = 7;      // player hit radius (px) — same as index.html
export const GRAZE = 15;    // graze band outside the core (px)
const DEG = Math.PI / 180;

/** Playable rectangle for a field of W×H CSS px (identical to bounds() in index.html). */
export function arenaRect(W, H) {
  const l = 12, r = Math.max(l, W - 12), t = Math.min(78, H * 0.25), b = Math.max(t, H - 65);
  return { l, t, r, b, w: r - l, h: b - t, W, H };
}
export const toPx = (rect, x, y) => [rect.l + x * rect.w, rect.t + y * rect.h];

/** 'idle' | 'warn' | 'active' | 'done' */
export function phaseOf(e, t) {
  if (t < e.tWarn) return 'idle';
  if (t < e.tHit) return 'warn';
  if (t < e.tEnd) return 'active';
  return 'done';
}

/** Block centre at time t (blocks may move; motion starts with the telegraph). */
export function blockCentre(e, rect, t, beatSec) {
  let { x, y } = e;
  if (e.move) { const beats = Math.max(0, t - e.tWarn) / beatSec; x += e.move.dx * beats; y += e.move.dy * beats; }
  return toPx(rect, x, y);
}

export function laserLines(e, rect) {
  const [ax, ay] = toPx(rect, e.x, e.y);
  return e.angles.map(a => ({ x: ax, y: ay, ux: Math.cos(a * DEG), uy: Math.sin(a * DEG) }));
}

export function ringRadius(e, rect, t) {
  const r0 = e.r0 * Math.hypot(rect.w, rect.h);
  const p = Math.min(1, Math.max(0, (t - e.tHit) / (e.tEnd - e.tHit)));
  return r0 * (1 - p);
}

const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/**
 * Signed distance (px) from point (px,py) to the lethal surface of hazard e at time t.
 * Collision when distance ≤ CORE; graze when ≤ CORE + GRAZE.
 */
export function hazardDistance(e, rect, px, py, t, beatSec) {
  switch (e.type) {
    case 'laser': {
      let d = Infinity;
      for (const l of laserLines(e, rect)) d = Math.min(d, Math.abs((px - l.x) * l.uy - (py - l.y) * l.ux) - e.width / 2);
      return d;
    }
    case 'block': {
      const [cx, cy] = blockCentre(e, rect, t, beatSec), half = e.size * rect.w / 2;
      const dx = Math.abs(px - cx) - half, dy = Math.abs(py - cy) - half;
      return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
    }
    case 'ring': {
      const [cx, cy] = toPx(rect, e.x, e.y), R = ringRadius(e, rect, t);
      const dx = px - cx, dy = py - cy, r = Math.hypot(dx, dy), gap = e.gap * DEG, half = e.half * DEG;
      const rel = angleDiff(Math.atan2(dy, dx), gap);
      if (Math.abs(rel) >= half) return Math.abs(r - R) - e.width / 2;
      const edge = gap + (rel < 0 ? -half : half);
      return Math.hypot(dx - Math.cos(edge) * R, dy - Math.sin(edge) * R) - e.width / 2;
    }
    default: return Infinity;
  }
}
