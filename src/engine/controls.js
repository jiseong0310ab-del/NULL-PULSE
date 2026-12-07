// Touch controls. One captured primary pointer drives relative drag and flicks; double taps are
// recognised on any pointer, so a player can keep dragging with one finger and aim a dash with a
// double tap of a second finger.
//
//   drag        relative movement of the primary pointer (the core follows the finger's delta)
//   flick       a fast, straight segment of the primary pointer → dash along the flick
//   double tap  two short, stationary touches in the same area → dash toward the second touch
//
// Every action carries the event's timeStamp so the game can judge on input time rather than
// on handler time (touch events can be delivered up to a frame late on mobile Safari).
export const TAP = { maxMs: 200, maxMove: 10, gapMs: 285, radius: 36 };
export const FLICK = { windowMs: 82, minMs: 8, maxMs: 95, minPx: 36, minSpeed: 1.35, straight: 0.9 };

export function bindControls(canvas, { ready, drag, dash, dashTo, release }) {
  let pointer = null, tap = null;
  const extra = new Map(); // non-primary pointers: tap candidates only
  function reset() {
    const id = pointer?.id;
    pointer = tap = null;
    extra.clear();
    if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    release();
  }
  function local(x, y) {
    const box = canvas.getBoundingClientRect();
    return [x - box.left, y - box.top];
  }
  // A second touch near the last tap, soon enough, is a double tap: aim at it immediately.
  function second(x, y, t) {
    const hit = tap && t - tap.t < TAP.gapMs && t >= tap.t && Math.hypot(x - tap.x, y - tap.y) < TAP.radius;
    tap = null;
    if (hit) dashTo(...local(x, y), t);
    return Boolean(hit);
  }
  function remember(x, y, t, down, moved) {
    tap = moved < TAP.maxMove && t - down < TAP.maxMs ? { x, y, t } : null;
  }

  canvas.addEventListener('pointerdown', e => {
    if ((e.pointerType === 'mouse' && e.button !== 0) || !ready()) return;
    e.preventDefault();
    const { clientX: x, clientY: y, timeStamp: t } = e;
    if (pointer || !e.isPrimary) {
      // Secondary finger: never moves the core, may complete a double tap.
      if (pointer && e.pointerId === pointer.id) return;
      extra.set(e.pointerId, { x, y, t, moved: 0, consumed: second(x, y, t) });
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    const consumed = second(x, y, t);
    pointer = { id: e.pointerId, x, y, t, moved: 0, consumed, sx: x, sy: y, st: t, path: 0 };
  });
  function move(e) {
    const side = extra.get(e.pointerId);
    if (side) { side.moved += Math.hypot(e.clientX - side.x, e.clientY - side.y); side.x = e.clientX; side.y = e.clientY; return; }
    if (e.pointerId !== pointer?.id) return;
    if (!ready()) { reset(); return; }
    const p = pointer;
    const { clientX: x, clientY: y, timeStamp: t } = e;
    const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
    if (t - p.st > FLICK.windowMs) {
      p.sx = p.x; p.sy = p.y; p.st = p.last ?? p.t; p.path = 0;
    }
    p.x = x; p.y = y; p.last = t; p.moved += d; p.path += d;
    const fx = x - p.sx, fy = y - p.sy, span = Math.hypot(fx, fy), ms = t - p.st;
    if (!p.consumed && ms >= FLICK.minMs && ms <= FLICK.maxMs && span >= FLICK.minPx &&
        span / ms >= FLICK.minSpeed && span >= p.path * FLICK.straight) {
      p.consumed = true;
      dash(fx, fy, t);
    }
    drag(dx, dy);
  }
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', e => {
    // Safari can deliver the last displacement only on lift, including a complete flick.
    const last = extra.get(e.pointerId) ?? (e.pointerId === pointer?.id ? pointer : null);
    if (last && (e.clientX !== last.x || e.clientY !== last.y)) move(e);
    const side = extra.get(e.pointerId);
    if (side) {
      extra.delete(e.pointerId);
      if (ready() && !side.consumed) remember(e.clientX, e.clientY, e.timeStamp, side.t, side.moved);
      return;
    }
    if (e.pointerId !== pointer?.id) return;
    const p = pointer;
    pointer = null;
    if (!ready()) { reset(); return; }
    if (!p.consumed) remember(e.clientX, e.clientY, e.timeStamp, p.t, p.moved);
    else tap = null;
  });
  for (const event of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, e => {
      if (extra.delete(e.pointerId)) return;
      if (e.pointerId === pointer?.id) reset();
    });
  }
  return reset;
}
