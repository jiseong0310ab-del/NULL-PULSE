// TRACK 05 — FALSE MEMORY : album cover, library backdrop and result posters ("DOUBLE EXPOSURE" + PHANTOM Pilot).
//
// Painted with the shared pen API (src/render/pen.js), so the same code draws the live canvas, the
// poster tools and SVG. Photo paper, ink hairlines, one periwinkle, pale mint, faint lavender.
//
//   album     abstract mode: editorial photo page with double-printed room
//             PHANTOM mode: museum-grade full-bleed framed gallery jacket featuring `phantom-keyart.jpg`,
//             offset lavender registration frame, 35mm contact strip, and integrated NP GRID typography
//   backdrop  abstract mode: faded room drifting out of register on each beat
//             PHANTOM mode: `phantom-stage.jpg` anchored + transparent `phantom-echo.png` drifting in parallax
//   result    how well the memory came back, by rank:
//             S  CONVERGED 00 PX (PHANTOM uses radiant `phantom-climax.jpg` with periwinkle-mint frame)
//             A  +1 PX (`phantom-poster.jpg` close-up + subtle `echo` ghost)
//             B  TURNED 4° (`phantom-poster.jpg` + 4° rotated `echo` print)
//             C  ONE PRINT LOST (`phantom-poster.jpg` faded + dashed missing frame)
//             F  BLEACHED (only faint `phantom-echo.png` silhouette lingers on paper)
//             P  PROOF PRINT
import { clamp, hash } from '../../render/motifs.js';
import * as V from '../../render/motion.js';
import { MANIFEST } from './manifest.js';
import { ROOM } from './room.js';
import { isPhantomMode, drawPhantomPrint, phantomPlate, phantomMemoryPlate } from './phantom.js';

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
  const k = V.expoOut(clamp(t / 1.15, 0, 1)), bass = o.bass ?? 0, lw = Math.max(1, S / 540);
  const phantom = o.phantom ?? isPhantomMode();
  p.rect(0, 0, S, S, { fill: PAPER });

  if (phantom) {
    // Flagship commercial album jacket composition: generous editorial keyart plate + integrated typography
    const fx = S * 0.055, fy = S * 0.115, fw = S * 0.89, fh = S * 0.685;
    const slip = (2.2 + 2.4 * bass) * (S / 420) * k;

    // Top 35mm contact-sheet header strip
    for (let i = 0; i < 7; i++) {
      const sx = S * (0.055 + i * 0.128), sy = S * 0.036, sw = S * 0.112, sh = S * 0.048;
      p.rect(sx, sy, sw, sh, { stroke: INK, width: lw, alpha: 0.34 });
      if (i === 4) p.rect(sx + 2, sy + 2, sw - 4, sh - 4, { fill: MINT, alpha: 0.9 });
      p.micro(`${String(17 + i).padStart(2, '0')}A`, sx, sy + sh + S * 0.017, { size: S * 0.0125, fill: INK, alpha: 0.62 });
    }

    // Offset lavender double-exposure registration frame behind main jacket plate
    p.group({ translate: [fx + fw / 2 + slip * 1.4, fy + fh / 2 + slip * 0.9], rotate: 1.8 * k * PI / 180 }, q => {
      q.rect(-fw / 2, -fh / 2, fw, fh, { stroke: LAVENDER, width: lw * 1.5, alpha: 0.65 });
    });

    // Main museum-grade keyart plate (cropped gracefully to emphasize face, prism & diagonal glass light)
    drawPhantomPrint(p, fx, fy, fw, fh, {
      plate: 'keyart',
      crop: [0.02, 0.01, 0.96, 0.78],
      alpha: 0.98 * k,
      slipX: slip * 2.2,
      slipY: -slip * 0.6,
      ghostAlpha: 0.14 + 0.08 * bass,
    });
    // Subtle darkroom edge frame & pale-mint corner viewfinder ticks
    p.rect(fx, fy, fw, fh, { stroke: INK, width: lw * 1.6, alpha: 0.86 });
    p.rect(fx + S * 0.018, fy + S * 0.018, S * 0.012, S * 0.012, { fill: MINT });
    p.micro('PHANTOM // EXP 05A', fx + S * 0.038, fy + S * 0.03, { size: S * 0.014, fill: INK, alpha: 0.82 });
    p.micro('REGISTER  +2 PX  3°', fx + fw - S * 0.016, fy + S * 0.03, { size: S * 0.013, fill: INK, alpha: 0.72, align: 'right' });

    // Lower cream editorial title strip overlapping bottom edge of jacket cleanly
    const bandY = S * 0.745;
    p.rect(S * 0.045, bandY, S * 0.91, S * 0.215, { fill: PAPER, alpha: 0.94 });
    p.line(S * 0.045, bandY, S * 0.955, bandY, { stroke: INK, width: lw * 1.5, alpha: 0.9 });
    p.rect(S * 0.045, bandY, S * 0.24, lw * 3.5, { fill: PERI });

    const ts = S * 0.078, ty = bandY + S * 0.024;
    p.word('FALSE', S * 0.06, ty, ts, { fill: INK, mode: 'wire', width: Math.max(1.2, S / 310), aspect: 0.72 });
    p.word('FALSE', S * 0.06 + S * 0.005, ty + S * 0.003, ts, { fill: LAVENDER, mode: 'wire', width: Math.max(1, S / 340), aspect: 0.72, alpha: 0.85 });
    p.word('MEMORY', S * 0.06, ty + ts + S * 0.012, ts, { fill: INK, aspect: 0.72 });
    p.word('05', S * 0.94, ty + S * 0.004, S * 0.155, { align: 'right', fill: PERI, mode: 'wire', width: Math.max(1.3, S / 280) });
    grain(p, S, S, 180, 5, 0.08);
    cropMarks(p, S * 0.028, S * 0.028, S * 0.944, S * 0.944, S * 0.028, { fill: INK, width: Math.max(1, S / 340) });
    p.micro('NULL//PULSE  TR.05  136 BPM  F MINOR  02:20.3', S * 0.06, S * 0.976, { size: S * 0.016, fill: INK, alpha: 0.82 });
    p.micro('PHANTOM EDITION  ·  VOCAL DREAM POP', S * 0.978, S * 0.45, { size: S * 0.014, fill: INK, rotate: PI / 2, alpha: 0.62, align: 'center' });
    return;
  }

  // Abstract DOUBLE EXPOSURE cover (original preserved 100%)
  grain(p, S, S, 260, 5, 0.1);
  for (let i = 0; i < 7; i++) {
    const fx = S * (0.06 + i * 0.128), fy = S * 0.045, fw = S * 0.11, fh = S * 0.075;
    p.rect(fx, fy, fw, fh, { stroke: INK, width: lw, alpha: 0.35 });
    if (i === 4) p.rect(fx + 2, fy + 2, fw - 4, fh - 4, { fill: MINT, alpha: 0.8 });
    p.micro(`${String(17 + i).padStart(2, '0')}A`, fx, fy + fh + S * 0.018, { size: S * 0.013, fill: INK, alpha: 0.6 });
  }
  const w = S * 0.62, h = w * 0.82, x = S * 0.19, y = S * 0.2;
  const slip = (2 + 1.5 * bass) * (S / 400) * k;
  print(p, x, y, w, h, { width: lw * 1.5, glow: 0.75 });
  turned(p, x, y, w, h, 4 * k, slip, slip, { stroke: LAVENDER, width: lw * 1.5, fill: PAPER, alpha: 0.42, exposure: 0, roomAlpha: 0.9 });
  const ts = S * 0.1, ty = y + h + S * 0.045;
  p.word('FALSE', S * 0.06, ty, ts, { fill: INK, mode: 'wire', width: Math.max(1, S / 300), aspect: 0.7 });
  p.word('FALSE', S * 0.06 + S * 0.006, ty + S * 0.004, ts, { fill: LAVENDER, mode: 'wire', width: Math.max(1, S / 300), aspect: 0.7 });
  p.word('MEMORY', S * 0.06, ty + ts + S * 0.012, ts, { fill: INK, aspect: 0.7 });
  p.word('05', S * 0.95, ty, S * 0.15, { align: 'right', fill: PERI, mode: 'wire', width: Math.max(1, S / 300) });
  cropMarks(p, S * 0.035, S * 0.035, S * 0.93, S * 0.93, S * 0.03, { fill: INK, width: Math.max(1, S / 340) });
  p.micro('NULL//PULSE  TR.05  136 BPM  F MINOR  02:20.3', S * 0.06, S * 0.968, { size: S * 0.017, fill: INK, alpha: 0.8 });
  p.micro('THE ROOM NEVER EXISTED  ·  VOCAL DREAM POP', S * 0.975, S * 0.52, { size: S * 0.015, fill: INK, rotate: PI / 2, alpha: 0.6, align: 'center' });
  p.micro('REGISTER  +2 PX  4°', x + w, y - S * 0.012, { size: S * 0.014, fill: LAVENDER, alpha: 0.9, align: 'right' });
}

/** Library backdrop: the faded room drifts out of register on each beat, pulled back on the bar. o: { beat, live, bass, enter } */
function backdrop(p, W, H, t, o = {}) {
  const beat = o.beat ?? 0, live = o.live ?? 0, bass = o.bass ?? 0, k = V.expoOut(clamp((o.enter ?? 1e9) / 0.8, 0, 1));
  const phantom = o.phantom ?? isPhantomMode();
  p.rect(0, 0, W, H, { fill: PAPER });
  grain(p, W, H, 140, Math.floor(t * 8), 0.08 + 0.04 * live);
  const inBar = beat % 4, drift = inBar < 0.25 ? 0 : (inBar / 4) * 11 * k;
  if (phantom) {
    const ph = Math.min(H * 0.92, W * 1.05), pw = ph * 0.75;
    const px = W * 0.52 - pw * 0.48, py = H * 0.52 - ph * 0.48;
    // Stage figure anchored softly + true transparent divergent `echo` breathing in beat parallax
    drawPhantomPrint(p, px, py, pw, ph, {
      plate: 'stage',
      echo: true,
      alpha: (0.42 + 0.14 * live) * k,
      slipX: drift * 1.4 + bass * 8,
      slipY: -drift * 0.4,
      rotDeg: 1.6 * (inBar / 4),
      ghostAlpha: 0.46,
    });
  }
  room(p, 0, 0, W, H, { stroke: INK, width: 1, alpha: (phantom ? 0.08 : 0.12) + 0.05 * live });
  p.group({ translate: [drift, -drift * 0.4] }, q => room(q, 0, 0, W, H, { stroke: LAVENDER, width: 1.2, alpha: (0.18 + 0.1 * live) * k }));
  windowPane(p, 0, 0, W, H, { fill: MINT, alpha: (0.18 + 0.2 * live) * (1 - (beat % 1)) * k });
  // The PHANTOM contact strip develops three prints; classic keeps the empty frames.
  const fw = Math.min(W, H) * 0.16, fh = fw * 0.72;
  for (let i = 0; i < 6; i++) {
    const y = H * 0.12 + i * (fh + 14);
    const x = W * 0.86 - fw / 2;
    const memory = phantom && i < 3 && W >= 300 ? phantomMemoryPlate(i) : null;
    if (memory) p.photo(memory, x + 1, y + 1, fw - 2, fh - 2, { alpha: 0.62 * k });
    p.rect(x, y, fw, fh, { stroke: INK, width: 1, alpha: 0.18 });
    p.micro(`${String(i + 1).padStart(2, '0')}`, W * 0.86 - fw / 2, y + fh + 10, { size: 8, fill: INK, alpha: 0.3 });
  }
}

/** Result poster composition (upper field of the 4:5 print). */
function result(p, W, H, t, o, [bg, fg, acc], rank, k, settle) {
  const practice = rank === 'P', lw = Math.max(1, W / 540), grow = settle ? 1 : k;
  const phantom = o.phantom ?? isPhantomMode();
  const w = W * 0.72, h = w * 0.82, x = (W - w) / 2, y = H * 0.06;
  const label = phantom
    ? ({ S: 'PHANTOM  ·  IN REGISTER 00 PX', A: 'PHANTOM  ·  +1 PX', B: 'PHANTOM  ·  TURNED 4°', C: 'SECOND PRINT LOST', F: 'BLEACHED  ·  ONLY ECHO REMAINED', P: 'PHANTOM PROOF' }[rank] ?? '')
    : ({ S: 'IN REGISTER  ·  00 PX', A: 'REGISTER  +1 PX', B: 'TURNED  4°', C: 'ONE PRINT LOST', F: 'BLEACHED  ·  NOTHING CAME BACK', P: 'PRACTICE PRINT' }[rank] ?? '');

  if (phantom) {
    const ix = x + w * 0.035, iy = y + w * 0.035, iw = w * 0.93, ih = h - w * 0.11;
    p.rect(x, y, w, h, { fill: bg, alpha: 1 });
    if (practice) {
      drawPhantomPrint(p, ix, iy, iw, ih, { plate: 'poster', crop: [0, 0.04, 1, 0.76], alpha: 0.38 * grow, echo: true, slipX: W * 0.012, ghostAlpha: 0.25 });
      p.rect(x, y, w, h, { stroke: fg, width: lw * 1.5, alpha: 0.7 });
    } else if (rank === 'F') {
      // Bleached: only the divergent eyes-closed transparent echo lingers softly on paper
      const echoImg = phantomPlate('echo');
      if (echoImg) p.photo(echoImg, ix, iy, iw, ih, { crop: [0.06, 0.04, 0.88, 0.74], alpha: 0.26 * grow, fallback: bg });
      else drawPhantomPrint(p, ix, iy, iw, ih, { plate: 'stage', alpha: 0.14 * grow });
      p.rect(x, y, w, h, { stroke: fg, width: lw, alpha: 0.5 });
    } else if (rank === 'S') {
      // Rank S Collector Print: radiant climax convergence portrait in 00px register + double collector border
      drawPhantomPrint(p, ix, iy, iw, ih, { plate: 'poster', crop: [0, 0.02, 1, 0.78], alpha: 0.98 * grow, ghostAlpha: 0 });
      p.rect(x, y, w, h, { stroke: fg, width: lw * 1.8, alpha: 0.92 });
      p.rect(x - lw * 4, y - lw * 4, w + lw * 8, h + lw * 8, { stroke: acc, width: lw * 2.2, alpha: 0.95 * grow });
      p.rect(ix, iy, iw * 0.18, lw * 3, { fill: MINT, alpha: 0.95 });
    } else {
      // Rank A / B / C: editorial close-up (`phantom-poster.jpg`) layered with true divergent `phantom-echo.png`
      const slip = rank === 'A' ? W * 0.009 * grow : W * 0.022 * grow;
      const rot = rank === 'B' ? 4 * grow : rank === 'A' ? 0.8 * grow : 0;
      drawPhantomPrint(p, ix, iy, iw, ih, {
        plate: 'poster',
        crop: [0, 0.03, 1, 0.78],
        alpha: (rank === 'C' ? 0.66 : 0.96) * grow,
        echo: rank !== 'C',
        slipX: slip,
        slipY: -slip * 0.35,
        rotDeg: rot,
        ghostAlpha: rank === 'A' ? 0.28 : rank === 'B' ? 0.44 : 0,
      });
      p.rect(x, y, w, h, { stroke: fg, width: lw * 1.5, alpha: 0.86 });
      if (rank === 'B') p.group({ translate: [x + w / 2 + slip, y + h / 2 + slip], rotate: 4 * grow * PI / 180 }, q => q.rect(-w / 2, -h / 2, w, h, { stroke: LAVENDER, width: lw * 1.5, alpha: 0.58 }));
      if (rank === 'C') p.rect(x + W * 0.03, y + W * 0.03, w, h, { stroke: LAVENDER, width: lw, alpha: 0.62 * grow, dash: [2, 5] });
    }
  } else if (practice) {
    p.rect(x, y, w, h, { stroke: fg, width: lw * 1.5, alpha: 0.7 });
    room(p, x + w * 0.05, y + w * 0.05, w * 0.9, h - w * 0.17, { stroke: fg, width: lw, alpha: 0.35 });
  } else if (rank === 'F') {
    p.rect(x, y, w, h, { fill: bg, alpha: 1 });
    p.rect(x, y, w, h, { stroke: fg, width: lw, alpha: 0.5 });
    room(p, x + w * 0.05, y + w * 0.05, w * 0.9, h - w * 0.17, { stroke: fg, width: lw, alpha: 0.06 * grow });
  } else {
    const glow = rank === 'S' ? 0.8 : 0.5;
    print(p, x, y, w, h, { stroke: fg, width: lw * 1.5, glow, fill: bg });
    if (rank === 'A') turned(p, x, y, w, h, 0, lw * 1.5 * grow, lw * 1.5 * grow, { stroke: LAVENDER, width: lw * 1.5, fill: bg, alpha: 0.4, exposure: 0, roomAlpha: 0.9 });
    if (rank === 'B') turned(p, x, y, w, h, 4 * grow, W * 0.01, W * 0.01, { stroke: LAVENDER, width: lw * 1.5, fill: bg, alpha: 0.42, exposure: 0, roomAlpha: 0.9 });
    if (rank === 'C') p.rect(x + W * 0.03, y + W * 0.03, w, h, { stroke: LAVENDER, width: lw, alpha: 0.6 * grow, dash: [2, 5] });
    if (rank === 'S') p.rect(x - lw * 3, y - lw * 3, w + lw * 6, h + lw * 6, { stroke: acc, width: lw * 2, alpha: 0.9 * grow });
  }
  const ms = Math.max(8, H * 0.014);
  p.micro(label, x + w, y + h + ms * 2, { size: ms, fill: fg, align: 'right', alpha: 0.82 });
  p.micro(`SYNC ${Math.round(clamp(o.syncRate ?? 0, 0, 1) * 100)}%`, x, y + h + ms * 2, { size: ms, fill: fg, alpha: practice ? 0.3 : 0.72 });
}

export const ART = { album, backdrop, result };
export { room as roomLines, print };
