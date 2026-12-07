// One captured primary pointer. A flick is a fast, straight segment, while a
// double tap must be two short, stationary touches in the same area.
export function bindControls(canvas, { ready, drag, dash, dashTo, release }) {
  let pointer = null, tap = null;
  function reset() {
    const id = pointer?.id;
    pointer = tap = null;
    if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    release();
  }
  canvas.addEventListener('pointerdown', e => {
    if (pointer || !e.isPrimary || e.button !== 0 || !ready()) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const { clientX: x, clientY: y, timeStamp: t } = e;
    const second = tap && t - tap.t < 285 && Math.hypot(x - tap.x, y - tap.y) < 32;
    tap = null;
    pointer = { id: e.pointerId, x, y, t, moved: 0, consumed: Boolean(second), sx: x, sy: y, st: t, path: 0 };
    if (second) {
      const box = canvas.getBoundingClientRect();
      dashTo(x - box.left, y - box.top);
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== pointer?.id) return;
    if (!ready()) { reset(); return; }
    const p = pointer;
    if (!p) return;
    const { clientX: x, clientY: y, timeStamp: t } = e;
    const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
    if (t - p.st > 82) {
      p.sx = p.x; p.sy = p.y; p.st = p.last ?? p.t; p.path = 0;
    }
    p.x = x; p.y = y; p.last = t; p.moved += d; p.path += d;
    const fx = x - p.sx, fy = y - p.sy, span = Math.hypot(fx, fy), ms = t - p.st;
    if (p.moved > 10) tap = null;
    if (!p.consumed && ms >= 8 && ms <= 95 && span >= 36 && span / ms >= 1.35 && span >= p.path * 0.9) {
      p.consumed = true;
      dash(fx, fy);
    }
    drag(dx, dy);
  });
  canvas.addEventListener('pointerup', e => {
    if (e.pointerId !== pointer?.id) return;
    const p = pointer;
    pointer = null;
    if (!ready()) { reset(); return; }
    if (p.moved < 10 && !p.consumed && e.timeStamp - p.t < 200) {
      tap = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    } else tap = null;
  });
  for (const event of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, e => { if (e.pointerId === pointer?.id) reset(); });
  }
  return reset;
}
