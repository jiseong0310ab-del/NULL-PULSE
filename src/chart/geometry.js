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

const laserRotation = (e, t) => (e.sweep ?? 0) * activeProgress(e, t);
const activeProgress = (e, t) => Math.max(0, Math.min(1, (t - e.tHit) / (e.tEnd - e.tHit)));

/** Laser anchor at time t (HORIZON BEAM lasers may slide across the arena while active). */
export function laserAnchor(e, rect, t = e.tHit) {
  const u = e.slide ? activeProgress(e, t) : 0;
  return [
    rect.l + (e.x + (e.slide?.dx ?? 0) * u) * rect.w,
    rect.t + (e.y + (e.slide?.dy ?? 0) * u) * rect.h,
  ];
}

export function laserLines(e, rect, t = e.tHit) {
  const [x, y] = laserAnchor(e, rect, t);
  const rotation = laserRotation(e, t);
  return e.angles.map(a => ({ x, y, ux: Math.cos((a + rotation) * DEG), uy: Math.sin((a + rotation) * DEG) }));
}

// Barricades span the arena with a gap that can slide across the perpendicular axis.
export function gateWidth(e, rect) {
  return e.depth == null ? e.width : e.depth * (e.axis === 'x' ? rect.h : rect.w);
}

export function gateGap(e, rect, t) {
  const vertical = e.axis === 'x';
  const start = vertical ? rect.l : rect.t, extent = vertical ? rect.w : rect.h;
  const stop = e.gapEnd ?? e.gap;
  const center = start + extent * (e.gap + (stop - e.gap) * activeProgress(e, t));
  const half = e.open * extent / 2;
  return [center - half, center + half];
}

export function orbCenter(e, rect, t) {
  const u = activeProgress(e, t), angle = (e.angle + e.turn * u) * DEG;
  const radius = (e.r0 + (e.r1 - e.r0) * u) * Math.min(rect.w, rect.h);
  return [rect.l + e.x * rect.w + Math.cos(angle) * radius, rect.t + e.y * rect.h + Math.sin(angle) * radius];
}

function boxDistance(dx, dy) {
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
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
      const [lx, ly] = laserAnchor(e, rect, t);
      const dx = px - lx, dy = py - ly;
      const rot = laserRotation(e, t);
      for (const a of e.angles) {
        const angle = (a + rot) * DEG;
        d = Math.min(d, Math.abs(dx * Math.sin(angle) - dy * Math.cos(angle)) - e.width / 2);
      }
      return d;
    }
    case 'block': {
      const [cx, cy] = blockCentre(e, rect, t, beatSec), half = e.size * rect.w / 2;
      const dx = Math.abs(px - cx) - half, dy = Math.abs(py - cy) - half;
      return boxDistance(dx, dy);
    }
    case 'gate': {
      const [left, right] = gateGap(e, rect, t);
      const vertical = e.axis === 'x';
      const axis = vertical ? px : py;
      const depth = Math.abs(vertical ? py - (rect.t + e.y * rect.h) : px - (rect.l + e.x * rect.w)) - gateWidth(e, rect) / 2;
      return Math.min(boxDistance(axis - left, depth), boxDistance(right - axis, depth));
    }
    case 'orb': {
      const [x, y] = orbCenter(e, rect, t);
      return Math.hypot(px - x, py - y) - e.radius;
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
