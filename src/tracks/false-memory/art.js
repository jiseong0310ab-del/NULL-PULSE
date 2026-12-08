// TRACK 05 — FALSE MEMORY : album cover, library backdrop and result posters ("DOUBLE EXPOSURE").
//
// Painted with the shared pen API (src/render/pen.js), so the same code draws the live canvas, the
// poster tools and SVG. Photo paper, ink hairlines, one periwinkle, pale mint, faint lavender.
//
//   album     an editorial photo page: the remembered room printed twice — the second print
//             (lavender) turned 4° and 2 px off register — a mint window, contact-sheet frame
//             numbers, the title printed twice and not quite aligned
//   backdrop  the faded room drifts out of register on each beat and is pulled back on the bar;
//             film grain; a strip of empty frames on the right
//   result    how well the memory came back, by rank:
//             S  the two prints in perfect register — one photograph
//             A  1 px off register
//             B  the second print turned 4°
//             C  one print only: the other is lost (its frame left empty)
//             F  a bleached, empty frame — nothing came back
//             practice: the frame in outline
import { clamp, hash } from '../../render/motifs.js';
import * as V from '../../render/motion.js';
import { MANIFEST } from './manifest.js';
import { ROOM } from './room.js';
import { isPhantomMode, drawPhantomPrint } from './phantom.js';

const { ink: INK, paper: PAPER, accent: PERI, second: MINT } = MANIFEST.theme;
const LAVENDER = '#9C8FCB';
const PI = Math.PI;
const h01 = (...x) => Math.abs(hash(...x));

/** The room's lines inside the box (x, y, w, h); `upto` draws the first n strokes only. */
function room(p, x, y, w, h, { stroke = INK, width = 1, alpha = 0.6, upto = Infinity } = {}) {
  ROOM.lines.slice(0, upto).forEach(([a, b, c, d]) => p.line(x + a * w, y + b * h, x + c * w, y + d * h, { stroke, width, alpha }));
}
function windowPane(p, x, y, w, h, o) {
  const [wx, wy, ww, wh] = ROOM.window;
  p.rect(x + wx * w + 1, y + wy * h + 1, ww * w - 2, wh * h - 2, o);
}
/** A print: paper card, a faint exposure, the room, a border. */
function print(p, x, y, w, h, { stroke = INK, alpha = 1, width = 1, exposure = 0.07, roomAlpha = 0.55, glow = 0, fill = PAPER } = {}) {
  p.rect(x, y, w, h, { fill, alpha });
  const ix = x + w * 0.05, iy = y + w * 0.05, iw = w * 0.9, ih = h - w * 0.05 - w * 0.12;
  p.rect(ix, iy, iw, ih, { fill: INK, alpha: exposure * alpha });
  if (glow > 0) windowPane(p, ix, iy, iw, ih, { fill: MINT, alpha: glow * alpha });
  room(p, ix, iy, iw, ih, { stroke, width, alpha: roomAlpha * alpha });
  p.rect(x, y, w, h, { stroke, width, alpha: 0.8 * alpha });
}
/** A print rotated by `deg` about its centre and offset (dx, dy). */
function turned(p, x, y, w, h, deg, dx, dy, o) {
  p.group({ translate: [x + w / 2 + dx, y + h / 2 + dy], rotate: deg * PI / 180 }, q => print(q, -w / 2, -h / 2, w, h, o));
}
function cropMarks(p, x, y, w, h, len, { fill = INK, width = 1 } = {}) {
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    p.rect(cx, cy, sx * len, sy * width, { fill }); p.rect(cx, cy, sx * width, sy * len, { fill });
  }
}
function grain(p, W, H, n, seed, alpha = 0.12) {
  for (let i = 0; i < n; i++) p.rect(h01(seed, i, 1) * W, h01(seed, i, 2) * H, 1 + (i % 4 === 0), 1, { fill: INK, alpha: alpha * (0.4 + h01(seed, i, 3)) });
}

/** Square cover. o: live preview state ({ bass, beat }). */
function album(p, S, t = 1e9, o = {}) {
  const k = V.expoOut(clamp(t / 1.2, 0, 1)), bass = o.bass ?? 0, lw = Math.max(1, S / 560);
  const phantom = o.phantom ?? isPhantomMode();
  p.rect(0, 0, S, S, { fill: PAPER });
  grain(p, S, S, 260, 5, 0.1);
  // contact-sheet strip along the top
  for (let i = 0; i < 7; i++) {
    const fx = S * (0.06 + i * 0.128), fy = S * 0.045, fw = S * 0.11, fh = S * 0.075;
    p.rect(fx, fy, fw, fh, { stroke: INK, width: lw, alpha: 0.35 });
    if (i === 4) p.rect(fx + 2, fy + 2, fw - 4, fh - 4, { fill: MINT, alpha: 0.8 });
    p.micro(`${String(17 + i).padStart(2, '0')}A`, fx, fy + fh + S * 0.018, { size: S * 0.013, fill: INK, alpha: 0.6 });
  }
  const w = S * 0.62, h = w * 0.82, x = S * 0.19, y = S * 0.2;
  const slip = (2 + 1.5 * bass) * (S / 400) * k;
  if (phantom) {
    // PHANTOM pilot cover: keyart print + shifted lavender double-exposure frame + viewfinder ticks
    p.rect(x, y, w, h, { fill: PAPER });
    const ix = x + w * 0.04, iy = y + w * 0.04, iw = w * 0.92, ih = h - w * 0.14;
    drawPhantomPrint(p, ix, iy, iw, ih, { plate: 'keyart', alpha: 0.96, slipX: slip * 1.8, slipY: -slip * 0.5, ghostAlpha: 0.32 });
    p.rect(x, y, w, h, { stroke: INK, width: lw * 1.5, alpha: 0.85 });
    p.group({ translate: [x + w / 2 + slip, y + h / 2 + slip], rotate: 3 * k * PI / 180 }, q => {
      q.rect(-w / 2, -h / 2, w, h, { stroke: LAVENDER, width: lw * 1.3, alpha: 0.55 });
    });
    p.micro('PHANTOM  ·  EXPOSURE 05A', x + w * 0.04, y + h - w * 0.032, { size: S * 0.013, fill: INK, alpha: 0.65 });
  } else {
    // Abstract DOUBLE EXPOSURE cover (original preserved)
    print(p, x, y, w, h, { width: lw * 1.5, glow: 0.75 });
    turned(p, x, y, w, h, 4 * k, slip, slip, { stroke: LAVENDER, width: lw * 1.5, fill: PAPER, alpha: 0.42, exposure: 0, roomAlpha: 0.9 });
  }
  // title, printed twice
  const ts = S * 0.1, ty = y + h + S * 0.045;
  p.word('FALSE', S * 0.06, ty, ts, { fill: INK, mode: 'wire', width: Math.max(1, S / 300), aspect: 0.7 });
  p.word('FALSE', S * 0.06 + S * 0.006, ty + S * 0.004, ts, { fill: LAVENDER, mode: 'wire', width: Math.max(1, S / 300), aspect: 0.7 });
  p.word('MEMORY', S * 0.06, ty + ts + S * 0.012, ts, { fill: INK, aspect: 0.7 });
  p.word('05', S * 0.95, ty, S * 0.15, { align: 'right', fill: PERI, mode: 'wire', width: Math.max(1, S / 300) });
  cropMarks(p, S * 0.035, S * 0.035, S * 0.93, S * 0.93, S * 0.03, { fill: INK, width: Math.max(1, S / 340) });
  p.micro('NULL//PULSE  TR.05  136 BPM  F MINOR  02:20.3', S * 0.06, S * 0.968, { size: S * 0.017, fill: INK, alpha: 0.8 });
  p.micro(phantom ? 'PHANTOM PILOT  ·  VOCAL DREAM POP' : 'THE ROOM NEVER EXISTED  ·  VOCAL DREAM POP', S * 0.975, S * 0.52, { size: S * 0.015, fill: INK, rotate: PI / 2, alpha: 0.6, align: 'center' });
  p.micro('REGISTER  +2 PX  4°', x + w, y - S * 0.012, { size: S * 0.014, fill: LAVENDER, alpha: 0.9, align: 'right' });
}

/** Library backdrop: the faded room drifts out of register on each beat, pulled back on the bar. o: { beat, live, bass, enter } */
function backdrop(p, W, H, t, o = {}) {
  const beat = o.beat ?? 0, live = o.live ?? 0, k = V.expoOut(clamp((o.enter ?? 1e9) / 0.8, 0, 1));
  const phantom = o.phantom ?? isPhantomMode();
  p.rect(0, 0, W, H, { fill: PAPER });
  grain(p, W, H, 140, Math.floor(t * 8), 0.08 + 0.04 * live);
  const inBar = beat % 4, drift = inBar < 0.25 ? 0 : (inBar / 4) * 10 * k;
  if (phantom) {
    const ph = Math.min(H * 0.86, W * 0.92), pw = ph * 0.75;
    const px = W * 0.54 - pw * 0.45, py = H * 0.52 - ph * 0.48;
    drawPhantomPrint(p, px, py, pw, ph, { plate: 'stage', alpha: (0.44 + 0.12 * live) * k, slipX: drift * 0.9, slipY: -drift * 0.3, ghostAlpha: 0.36 });
  }
  room(p, 0, 0, W, H, { stroke: INK, width: 1, alpha: (phantom ? 0.09 : 0.12) + 0.05 * live });
  p.group({ translate: [drift, -drift * 0.4] }, q => room(q, 0, 0, W, H, { stroke: LAVENDER, width: 1.2, alpha: (0.18 + 0.1 * live) * k }));
  windowPane(p, 0, 0, W, H, { fill: MINT, alpha: (0.18 + 0.2 * live) * (1 - (beat % 1)) * k });
  // a strip of empty frames on the right
  const fw = Math.min(W, H) * 0.16, fh = fw * 0.72;
  for (let i = 0; i < 6; i++) {
    const y = H * 0.12 + i * (fh + 14);
    p.rect(W * 0.86 - fw / 2, y, fw, fh, { stroke: INK, width: 1, alpha: 0.18 });
    p.micro(`${String(i + 1).padStart(2, '0')}`, W * 0.86 - fw / 2, y + fh + 10, { size: 8, fill: INK, alpha: 0.3 });
  }
}

/** Result poster composition (upper field of the 4:5 print). */
function result(p, W, H, t, o, [bg, fg, acc], rank, k, settle) {
  const practice = rank === 'P', lw = Math.max(1, W / 540), grow = settle ? 1 : k;
  const phantom = o.phantom ?? isPhantomMode();
  const w = W * 0.7, h = w * 0.8, x = (W - w) / 2, y = H * 0.07;
  const label = phantom
    ? ({ S: 'PHANTOM  ·  IN REGISTER 00 PX', A: 'PHANTOM  ·  +1 PX', B: 'PHANTOM  ·  TURNED 4°', C: 'SECOND PRINT LOST', F: 'BLEACHED  ·  UNDEVELOPED', P: 'PHANTOM PROOF' }[rank] ?? '')
    : ({ S: 'IN REGISTER  ·  00 PX', A: 'REGISTER  +1 PX', B: 'TURNED  4°', C: 'ONE PRINT LOST', F: 'BLEACHED  ·  NOTHING CAME BACK', P: 'PRACTICE PRINT' }[rank] ?? '');
  if (phantom) {
    const ix = x + w * 0.04, iy = y + w * 0.04, iw = w * 0.92, ih = h - w * 0.13;
    p.rect(x, y, w, h, { fill: bg, alpha: 1 });
    if (practice) {
      drawPhantomPrint(p, ix, iy, iw, ih, { plate: 'keyart', alpha: 0.32 * grow });
      p.rect(x, y, w, h, { stroke: fg, width: lw * 1.5, alpha: 0.7 });
    } else if (rank === 'F') {
      drawPhantomPrint(p, ix, iy, iw, ih, { plate: 'stage', alpha: 0.14 * grow });
      p.rect(x, y, w, h, { stroke: fg, width: lw, alpha: 0.5 });
    } else {
      const slip = rank === 'S' ? 0 : rank === 'A' ? W * 0.005 * grow : W * 0.016 * grow;
      drawPhantomPrint(p, ix, iy, iw, ih, { plate: 'keyart', alpha: (rank === 'C' ? 0.62 : 0.95) * grow, slipX: slip, slipY: -slip * 0.4, ghostAlpha: rank === 'S' ? 0 : 0.34 });
      p.rect(x, y, w, h, { stroke: fg, width: lw * 1.5, alpha: 0.85 });
      if (rank === 'B') p.group({ translate: [x + w / 2 + slip, y + h / 2 + slip], rotate: 4 * grow * PI / 180 }, q => q.rect(-w / 2, -h / 2, w, h, { stroke: LAVENDER, width: lw * 1.5, alpha: 0.55 }));
      if (rank === 'C') p.rect(x + W * 0.03, y + W * 0.03, w, h, { stroke: LAVENDER, width: lw, alpha: 0.6 * grow, dash: [2, 5] });
      if (rank === 'S') p.rect(x - lw * 3, y - lw * 3, w + lw * 6, h + lw * 6, { stroke: acc, width: lw * 2, alpha: 0.9 * grow });
    }
  } else if (practice) {
    p.rect(x, y, w, h, { stroke: fg, width: lw * 1.5, alpha: 0.7 });
    room(p, x + w * 0.05, y + w * 0.05, w * 0.9, h - w * 0.17, { stroke: fg, width: lw, alpha: 0.35 });
  } else if (rank === 'F') {
    // bleached: an empty frame, the room's ghost barely there
    p.rect(x, y, w, h, { fill: bg, alpha: 1 });
    p.rect(x, y, w, h, { stroke: fg, width: lw, alpha: 0.5 });
    room(p, x + w * 0.05, y + w * 0.05, w * 0.9, h - w * 0.17, { stroke: fg, width: lw, alpha: 0.06 * grow });
  } else {
    const glow = rank === 'S' ? 0.8 : 0.5;
    print(p, x, y, w, h, { stroke: fg, width: lw * 1.5, glow, fill: bg });
    if (rank === 'A') turned(p, x, y, w, h, 0, lw * 1.5 * grow, lw * 1.5 * grow, { stroke: LAVENDER, width: lw * 1.5, fill: bg, alpha: 0.4, exposure: 0, roomAlpha: 0.9 });
    if (rank === 'B') turned(p, x, y, w, h, 4 * grow, W * 0.01, W * 0.01, { stroke: LAVENDER, width: lw * 1.5, fill: bg, alpha: 0.42, exposure: 0, roomAlpha: 0.9 });
    if (rank === 'C') {
      // the second print is gone: only its empty frame, dotted, where it should have been
      p.rect(x + W * 0.03, y + W * 0.03, w, h, { stroke: LAVENDER, width: lw, alpha: 0.6 * grow, dash: [2, 5] });
    }
    if (rank === 'S') p.rect(x - lw * 3, y - lw * 3, w + lw * 6, h + lw * 6, { stroke: acc, width: lw * 2, alpha: 0.9 * grow });
  }
  const ms = Math.max(8, H * 0.014);
  p.micro(label, x + w, y + h + ms * 2, { size: ms, fill: fg, align: 'right', alpha: 0.8 });
  p.micro(`SYNC ${Math.round(clamp(o.syncRate ?? 0, 0, 1) * 100)}%`, x, y + h + ms * 2, { size: ms, fill: fg, alpha: practice ? 0.3 : 0.7 });
}

export const ART = { album, backdrop, result };
export { room as roomLines, print };
