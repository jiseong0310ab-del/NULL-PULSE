// Brand posters drawn with the pen back-ends: album art, title poster, result poster.
// The same functions render live on canvas (with time) and to static SVG (t = settled).
import { INK, PAPER, SIGNAL, TAU, clamp, ease, hash, lerp } from './motifs.js';
import * as T from './lettering.js';
import * as V from './motion.js';

const PI = Math.PI;

/**
 * The signal arc as a standalone figure: tapering band segments, one segment missing
 * (the lost signal), the thin end dissolving into pixels.
 */
export function signalFigure(p, { ox, oy, R, a0 = -PI / 2, a1 = 0, wMax, segs = 18, grow = 1, broken = 11, pixels = 3, fill = PAPER, seed = 3 }) {
  const n = Math.max(0, Math.min(segs, Math.ceil(segs * grow)));
  const span = (a1 - a0) / segs, seam = 1.6 / R;
  let tip = null;
  for (let i = 0; i < n; i++) {
    const u = i / segs, w = lerp(2, wMax, ease(u)), r = R + (hash(seed, i) - 0.5) * wMax * 0.05;
    const s0 = a0 + i * span + seam, s1 = a0 + (i + 1) * span - seam;
    if (i < pixels) { // the faint start dissolves into squares
      for (let c = 0; c < 3; c++) {
        const a = lerp(s0, s1, (c + 0.5) / 3), sz = 2 + hash(seed, i, c) * 4, drop = hash(seed + 1, i, c) * 26 * (1 - u * 2);
        p.rect(ox + Math.cos(a) * r - sz / 2 - drop * 0.4, oy + Math.sin(a) * r - sz / 2 + drop, sz, sz, { fill, alpha: 0.8 });
      }
      continue;
    }
    if (i === broken) { // the lost piece floats out of the arc
      p.band(ox, oy, r + wMax * 0.55, w, s0 + span * 0.15, s1 + span * 0.15, { fill, alpha: 0.35 });
      tip = { x: ox + Math.cos((s0 + s1) / 2) * r, y: oy + Math.sin((s0 + s1) / 2) * r };
      continue;
    }
    p.band(ox, oy, r, w, s0, s1, { fill });
  }
  return tip;
}

function cropMarks(p, x, y, w, h, len, o) {
  for (const [cx, sx] of [[x, -1], [x + w, 1]]) for (const [cy, sy] of [[y, -1], [y + h, 1]]) {
    p.rect(sx < 0 ? cx - len : cx, cy - o.width / 2, len, o.width, o); p.rect(cx - o.width / 2, sy < 0 ? cy - len : cy, o.width, len, o);
  }
}

// ------------------------------------------------------------------ LOST SIGNAL — album art
/**
 * Solitude (one pink signal in a void), connection (a dashed line to a far marker),
 * disappearance (the arc's start falls into pixels), reconstruction (the arc grows heavy).
 */
export function albumArt(p, S, t = 1e9, o = {}) {
  const bass = o.bass ?? 0, k = V.expoOut(clamp(t / 1.1, 0, 1));
  p.rect(0, 0, S, S, { fill: INK });
  for (let i = 1; i < 10; i++) { p.rect(S * i / 10, 0, 1, S, { fill: PAPER, alpha: 0.06 }); p.rect(0, S * i / 10, S, 1, { fill: PAPER, alpha: 0.06 }); }
  // pink quarter field, top right, with an ink dot screen
  const pr = S * 0.47 * (1 + bass * 0.05) * V.backOut(clamp(t / 0.6, 0, 1), 1.4);
  p.wedge(S, 0, pr, PI / 2, PI, { fill: SIGNAL });
  p.group({ clip: [S - pr, 0, pr, pr] }, q => q.dots(S - pr, 0, pr, pr, { cell: S * 0.02, fill: INK, from: 1, alpha: 0.45 }));
  // the signal arc
  const tip = signalFigure(p, { ox: S * 0.02, oy: S * 1.02, R: S * 0.56, wMax: S * 0.13, grow: k, seed: 11 });
  if (tip) {
    const sq = S * 0.035 * (1 + bass * 0.3);
    p.line(tip.x, tip.y, S * 0.86, S * 0.14, { stroke: PAPER, width: 1, dash: [3, 5], alpha: 0.8 });
    p.rect(S * 0.86 - 4, S * 0.14 - 4, 8, 8, { fill: INK });
    p.rect(tip.x - sq / 2, tip.y - sq / 2, sq, sq, { fill: SIGNAL });
    p.micro('F5 / LAST NOTE', tip.x + sq, tip.y - sq, { size: S * 0.017, fill: PAPER });
  }
  // lettering
  const size = S * 0.25;
  p.word('LOST', S * 0.06, S * 0.07, size, { fill: PAPER });
  p.word('SIGNAL', S * 0.06, S * 0.07 + size + S * 0.028, size * 0.46, { fill: PAPER, mode: 'stencil', gap: S * 0.005 });
  p.word('01', S * 0.95, S * 0.66, S * 0.24, { align: 'right', fill: PAPER, mode: 'wire', width: Math.max(1, S / 420) });
  // furniture
  cropMarks(p, S * 0.035, S * 0.035, S * 0.93, S * 0.93, S * 0.035, { fill: PAPER, width: Math.max(1, S / 320) });
  p.micro('NULL//PULSE  TR.01  130 BPM  F MINOR  01:28.6', S * 0.06, S * 0.955, { size: S * 0.018, fill: PAPER, alpha: 0.85 });
  p.micro('EMOTIONAL ELECTRONIC / PIANO GLITCH', S * 0.975, S * 0.5, { size: S * 0.016, fill: PAPER, rotate: PI / 2, alpha: 0.7 });
}

// ------------------------------------------------------------------ title poster
export function titlePoster(p, W, H, t = 1e9, o = {}) {
  const beat = 60 / 130, b = t / beat, enter = clamp(t / 1.2, 0, 1);
  p.rect(0, 0, W, H, { fill: INK });
  for (let i = 1; i < 8; i++) p.rect(W * i / 8, 0, 1, H, { fill: PAPER, alpha: 0.05 });
  // pink mass, lower right
  const dr = W * 0.62 * V.backOut(clamp((t - 0.15) / 0.7, 0, 1), 1.3);
  p.disc(W * 0.92, H * 0.8, dr, { fill: SIGNAL });
  p.group({ clip: [W * 0.3, H * 0.5, W * 0.7, H * 0.5] }, q => q.dots(W * 0.3, H * 0.5, W * 0.7, H * 0.5, { cell: 9, fill: INK, from: 2, alpha: 0.4 }));
  // the arc grows in, then advances one segment every two beats (rhythmic hold)
  const grow = t > 1e8 ? 1 : clamp(0.25 + enter * 0.6 + (Math.floor(b / 2) % 8) / 40, 0, 1);
  signalFigure(p, { ox: -W * 0.04, oy: H * 0.99, R: Math.min(W * 0.86, H * 0.36), wMax: W * 0.16, grow, seed: 5, broken: 12 });
  // wordmark: NULL / PULSE, with the // as two giant pink cuts
  const size = T.fit('PULSE', H * 0.2, W * 0.94);
  const asm = t > 1e8 ? null : (gi, pi) => {
    const q = clamp((t - 0.1 - hash(gi, pi, 4) * 0.5) / 0.35, 0, 1);
    if (q <= 0) return null;
    const j = 1 - V.backOut(q, 2);
    return { dx: (hash(gi, pi) - 0.5) * 120 * j, dy: (hash(pi, gi) - 0.5) * 80 * j };
  };
  const slash = T.fit('//', H * 0.5, W * 0.42);
  const drop = t > 1e8 ? 0 : -H * 0.6 * (1 - V.backOut(clamp((t - 0.25) / 0.45, 0, 1), 1.6));
  const snap = t > 1e8 ? 0 : (b % 4 < 0.12 ? 6 : 0);
  p.word('//', W * 0.98 + snap, H * 0.05 + drop, slash, { align: 'right', fill: SIGNAL });
  p.word('NULL', W * 0.05, H * 0.07, size * 1.08, { fill: PAPER, part: asm });
  p.word('PULSE', W * 0.05, H * 0.07 + size * 1.08 + size * 0.12, size, { fill: PAPER, mode: 'stencil', gap: Math.max(2, size * 0.03), part: asm });
  const y = H * 0.07 + size * 2.4;
  p.rect(W * 0.05, y, W * 0.5, 4, { fill: PAPER });
  p.micro('RHYTHM ACTION / EXPERIMENTAL SIGNAL', W * 0.05, y + 18, { size: 9, fill: PAPER });
  p.micro('TR.01 LOST SIGNAL  130 BPM  PLAYABLE', W * 0.05, y + 31, { size: 9, fill: PAPER, alpha: 0.7 });
  p.micro('TR.02 SYNAPTIC ERROR  /  TR.03 ZERO DIVISION  /  TR.04 AFTER THE END', W * 0.05, y + 44, { size: 7, fill: PAPER, alpha: 0.45 });
  cropMarks(p, 10, 10, W - 20, H - 20, 16, { fill: PAPER, width: 1.5 });
  p.micro('NULL//PULSE  V3  ART DIRECTION II', W - 6, H * 0.4, { size: 7, fill: PAPER, rotate: PI / 2, alpha: 0.6 });
}

// ------------------------------------------------------------------ result poster
/** Rank-specific final poster. o = { rank, score, title, difficulty, newBest, noHit, practice, progress } */
export function resultPoster(p, W, H, t = 1e9, o = {}) {
  const rank = o.practice ? 'P' : o.rank ?? 'F';
  const scheme = { S: [SIGNAL, INK, PAPER], A: [INK, PAPER, SIGNAL], B: [PAPER, INK, SIGNAL], C: [INK, PAPER, PAPER], F: [INK, PAPER, SIGNAL], P: [INK, PAPER, SIGNAL] }[rank] ?? [INK, PAPER, SIGNAL];
  const [bg, fg, acc] = scheme;
  const settle = t > 1e8, k = settle ? 1 : V.expoOut(clamp(t / 0.9, 0, 1));
  p.rect(0, 0, W, H, { fill: bg });
  for (let i = 1; i < 6; i++) p.rect(W * i / 6, 0, 1, H, { fill: fg, alpha: 0.07 });
  // composition per rank
  if (rank === 'S') {
    p.band(W * 0.05, H * 1.02, W * 0.82, W * 0.2 * k, -PI / 2, -PI * 0.02, { fill: PAPER });
    p.disc(W * 0.85, H * 0.2, W * 0.12, { fill: INK });
  } else if (rank === 'A') {
    p.wedge(W, 0, W * 0.62 * k, PI / 2, PI, { fill: SIGNAL });
    signalFigure(p, { ox: -W * 0.02, oy: H * 1.0, R: W * 0.78, wMax: W * 0.12, grow: k, seed: 7, broken: -1 });
  } else if (rank === 'B') {
    p.disc(W * 0.74 + 10, H * 0.3 + 8, W * 0.34 * k, { fill: SIGNAL });
    p.disc(W * 0.74, H * 0.3, W * 0.34 * k, { fill: INK });
    p.dots(0, H * 0.5, W * 0.6, H * 0.5, { cell: 8, fill: INK, from: 3, alpha: 0.5 });
  } else if (rank === 'C') {
    for (let i = 1; i <= 5; i++) p.band(W * 0.7, H * 0.36, W * 0.07 * i * k, 1.5, 0, PI * 1.6, { fill: PAPER, alpha: 0.6 });
  } else {
    for (let i = 0; i < 26; i++) { // fragments falling out of the frame
      const x = hash(i, 1) * W, y = H * 0.2 + hash(i, 2) * H * 0.6 + (settle ? 0 : (1 - k) * -60), s = 4 + hash(i, 3) * 18;
      p.rect(x, y, s, s, { fill: i % 4 ? fg : acc, alpha: 0.85 });
    }
  }
  // the rank letter, assembling
  const big = rank === 'P' ? H * 0.2 : H * 0.6, word = rank === 'P' ? 'PRACTICE' : rank;
  const size = Math.min(big, T.fit(word, big, W * 0.9));
  const asm = settle ? null : (gi, pi) => {
    const q = clamp((t - hash(gi, pi, 2) * 0.35) / 0.4, 0, 1);
    if (q <= 0) return null;
    const j = 1 - V.backOut(q, 2.2);
    return { dx: (hash(gi, pi) - 0.5) * 90 * j, dy: -(hash(pi, gi)) * 90 * j };
  };
  const broken = rank === 'F' ? (gi, pi, part) => ({ dy: part.row * 3 + hash(gi, pi) * 10, dx: (hash(pi, gi, 5) - 0.5) * 8, r: (hash(pi, 9) - 0.5) * 0.3 }) : null;
  if (rank === 'C') p.word(word, W * 0.06, H * 0.08, size, { fill: fg, mode: 'wire', width: 2 });
  else p.word(word, W * 0.06, H * 0.08, size, { fill: fg, mode: rank === 'B' ? 'stencil' : 'fill', gap: 5, part: asm ?? broken });
  if (rank !== 'P' && rank !== 'C') p.word(word, W * 0.06 + 10, H * 0.08 + 10, size, { fill: rank === 'S' ? PAPER : acc, mode: 'wire', width: 1.5, alpha: 0.9 });
  // stamps
  const stampY = H * 0.655;
  if (o.newBest || o.noHit) {
    const label = [o.newBest ? 'NEW BEST' : '', o.noHit ? 'NO HIT' : ''].filter(Boolean).join(' / ');
    const sk = settle ? 1 : V.backOut(clamp((t - 0.5) / 0.35, 0, 1), 2);
    p.group({ translate: [W * 0.06 + (1 - sk) * -W, stampY], rotate: -0.05 }, q => {
      const sw = T.measure(label, H * 0.045) + 24;
      q.rect(0, 0, sw, H * 0.045 + 16, { fill: rank === 'S' ? INK : SIGNAL });
      q.word(label, 12, 8, H * 0.045, { fill: rank === 'S' ? SIGNAL : INK });
    });
  }
  // score + meta
  const digits = String(o.score ?? 0).padStart(6, '0'), zeros = Math.min(5, digits.match(/^0*/)[0].length), ds = H * 0.075;
  const shown = settle ? digits : digits.slice(0, Math.max(0, Math.ceil(6 * clamp((t - 0.3) / 0.5, 0, 1))));
  if (zeros) p.word(digits.slice(0, zeros), W * 0.06, H * 0.82, ds, { fill: fg, mode: 'wire', alpha: 0.4 });
  const zw = zeros ? T.measure(digits.slice(0, zeros), ds) + T.cells(ds).cw * 0.55 : 0;
  p.word(shown.slice(zeros), W * 0.06 + zw, H * 0.82, ds, { fill: fg });
  p.micro(`${o.title ?? 'LOST SIGNAL'} / ${o.difficulty ?? 'NORMAL'} / SYNC ${Math.floor((o.progress ?? 1) * 100)}%`, W * 0.06, H * 0.8, { size: 9, fill: fg });
  p.micro(o.practice ? 'PRACTICE RUN' : `RANK ${rank}`, W * 0.94, H * 0.8, { size: 9, fill: fg, align: 'right' });
  cropMarks(p, 8, 8, W - 16, H - 16, 14, { fill: fg, width: 1.5 });
  p.micro('NULL//PULSE  RESULT', W - 6, H * 0.06, { size: 7, fill: fg, rotate: PI / 2, alpha: 0.7 });
}
