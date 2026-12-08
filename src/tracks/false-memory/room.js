// TRACK 05 — FALSE MEMORY : the remembered room (shared by presentation.js and art.js).
// One-point perspective in unit space (0..1 × 0..1): back wall, the four corners running out to
// the frame, a window with its mullions, two floorboards and a chair by the window. Only lines —
// the room is a memory, never a picture.
export const ROOM = (() => {
  const bw = 0.4, bh = 0.34, bx = 0.5 - bw / 2, by = 0.44 - bh / 2, lines = [];
  const seg = (a, b, c, d) => lines.push([a, b, c, d]);
  seg(bx, by, bx + bw, by); seg(bx + bw, by, bx + bw, by + bh); seg(bx + bw, by + bh, bx, by + bh); seg(bx, by + bh, bx, by);
  seg(bx, by, 0.02, 0.02); seg(bx + bw, by, 0.98, 0.02); seg(bx, by + bh, 0.02, 0.98); seg(bx + bw, by + bh, 0.98, 0.98);
  const wx = bx + bw * 0.22, wy = by + bh * 0.16, ww = bw * 0.56, wh = bh * 0.46;
  seg(wx, wy, wx + ww, wy); seg(wx + ww, wy, wx + ww, wy + wh); seg(wx + ww, wy + wh, wx, wy + wh); seg(wx, wy + wh, wx, wy);
  seg(wx + ww / 2, wy, wx + ww / 2, wy + wh); seg(wx, wy + wh / 2, wx + ww, wy + wh / 2);
  for (const f of [0.3, 0.7]) seg(bx + bw * f, by + bh, 0.02 + 0.96 * f, 0.98);
  const cx = bx + bw * 0.78, cy = by + bh * 1.02;
  seg(cx, cy, cx, cy - 0.1); seg(cx, cy - 0.05, cx + 0.06, cy - 0.05); seg(cx + 0.06, cy - 0.05, cx + 0.06, cy + 0.02);
  return Object.freeze({ lines: Object.freeze(lines), window: Object.freeze([wx, wy, ww, wh]) });
})();
