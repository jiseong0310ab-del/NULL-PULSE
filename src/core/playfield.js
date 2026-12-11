// RE:BIRTH playfield — the 16:9 logical play rectangle (docs/re-birth/C_GAMEPLAY.md §2.2, card RB1-01).
//
// * Chart coordinates are normalized to the play rect: x 0–1 (left → right), y 0–1 (top → bottom).
// * The play rect keeps a fixed 16:9 aspect on every device. It is centred inside the safe area
//   (notch, Dynamic Island, home indicator excluded) with no letterbox; spare width or height
//   belongs to the PLATE/STAGE art layers, never to notes.
// * Distances are measured in "height units" (1 = play rect height) so a radius means the same
//   physical share of the screen on every device and in both axes.
// Pure module: no DOM access. Callers pass CSS-pixel viewport size and safe-area insets.

export const PLAYFIELD_ASPECT = 16 / 9;
/** Judge radius as a share of play-rect height (C §2.4 starting value; experiment X-06 tries 8–10 %). */
export const DEFAULT_RADIUS = 0.09;
/** Centre margins in judge radii (C §2.2): vertical ×1.2, horizontal ×1.5. */
export const EDGE_MARGIN = Object.freeze({ x: 1.5, y: 1.2 });

const finite = v => Number.isFinite(v) ? v : 0;
const nonNeg = v => Math.max(0, finite(v));

/**
 * Compute the play rect for a viewport.
 * @param {{width:number,height:number}} viewport CSS px
 * @param {{top?:number,right?:number,bottom?:number,left?:number}} [safe] CSS px insets
 * @param {{aspect?:number,pad?:number}} [opts] pad = extra inset in CSS px on every side of the safe area
 */
export function createPlayfield(viewport, safe = {}, { aspect = PLAYFIELD_ASPECT, pad = 0 } = {}) {
  const W = nonNeg(viewport?.width), H = nonNeg(viewport?.height);
  const inset = { top: nonNeg(safe.top) + nonNeg(pad), right: nonNeg(safe.right) + nonNeg(pad),
    bottom: nonNeg(safe.bottom) + nonNeg(pad), left: nonNeg(safe.left) + nonNeg(pad) };
  const sw = Math.max(0, W - inset.left - inset.right), sh = Math.max(0, H - inset.top - inset.bottom);
  let w = sw, h = sw / aspect;
  if (h > sh) { h = sh; w = sh * aspect; }
  const x = inset.left + (sw - w) / 2, y = inset.top + (sh - h) / 2;
  return Object.freeze({
    viewport: Object.freeze({ width: W, height: H }),
    safe: Object.freeze({ x: inset.left, y: inset.top, w: sw, h: sh }),
    x, y, w, h, aspect,
    landscape: W >= H,
    /** spare art margins left/right/top/bottom of the play rect inside the viewport */
    spare: Object.freeze({ left: x, right: W - x - w, top: y, bottom: H - y - h }),
  });
}

/** Normalized play coordinates → CSS px. */
export function toScreen(pf, nx, ny) { return [pf.x + nx * pf.w, pf.y + ny * pf.h]; }

/** CSS px → normalized play coordinates (may fall outside 0–1 for touches in the art margins). */
export function toPlay(pf, sx, sy) { return pf.w > 0 && pf.h > 0 ? [(sx - pf.x) / pf.w, (sy - pf.y) / pf.h] : [NaN, NaN]; }

/** A height-unit length (e.g. a judge radius) in CSS px. */
export function unitPx(pf, units) { return units * pf.h; }

/** Distance between two normalized points in height units (x is stretched by the aspect). */
export function playDistance(ax, ay, bx, by, aspect = PLAYFIELD_ASPECT) { return Math.hypot((ax - bx) * aspect, ay - by); }

/** Allowed range for note centres (C §2.2) for a judge radius in height units. */
export function noteBounds(radius = DEFAULT_RADIUS, aspect = PLAYFIELD_ASPECT) {
  const mx = radius * EDGE_MARGIN.x / aspect, my = radius * EDGE_MARGIN.y;
  return Object.freeze({ x0: mx, x1: 1 - mx, y0: my, y1: 1 - my });
}

/** True when a viewport is too tall to play (portrait): the lab asks the player to rotate. */
export function needsRotation(viewport) { return nonNeg(viewport?.height) > nonNeg(viewport?.width); }
