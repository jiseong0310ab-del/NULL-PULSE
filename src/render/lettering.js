// NP GRID — the NULL//PULSE display typeface.
//
// Every glyph is assembled from modules on a 5-row grid: full cells, quarter-round corners,
// diagonal half cells and slanted bands. Because the letters are built from parts, the same
// data renders as
//   fill     fused heavy letterform (one path per glyph, no seams)
//   stencil  every module inset by `gap` px — the construction grid shows through
//   wire     modules stroked — vector construction drawing
//   slit     a horizontal "signal cut" across the cap height
//   parts    each module transformed on its own (assemble / explode / stagger / pixelate)
// and exports to SVG path data for static artwork (tools/build-art.mjs).
//
// Cell codes:  #  full     .  empty
//              7 9 1 3  quarter-round cell, rounded on the numpad corner (7 = top-left …)
//              u i j k  triangle cell, filled corner TL / TR / BL / BR
//              o  centre dot   ^ _  top / bottom half   [ ]  left / right half
// Extra parts: slanted quads in cell units (diagonals for K M N V W X Y Z / and friends).

export const ROWS = 5;

const q = (...p) => { const pts = []; for (let i = 0; i < p.length; i += 2) pts.push([p[i], p[i + 1]]); return pts; };
const g = (w, rows, polys = []) => ({ w, rows: rows ? rows.split(' ') : [], polys });

export const GLYPHS = {
  A: g(3, '7#9 #.# ### #.# #.#'),
  B: g(3, '##9 #.# ##. #.# ##3'),
  C: g(3, '7## #.. #.. #.. 1##'),
  D: g(3, '##9 #.# #.# #.# ##3'),
  E: g(3, '### #.. ##. #.. ###'),
  F: g(3, '### #.. ##. #.. #..'),
  G: g(3, '7## #.. #.# #.# 1#3'),
  H: g(3, '#.# #.# ### #.# #.#'),
  I: g(1, '# # # # #'),
  J: g(3, '..# ..# ..# ..# ##3'),
  K: g(3, '#.. #.. #.. #.. #..', [q(1, 2.75, 2, 2.75, 3, 0, 2, 0), q(1, 2.25, 2, 2.25, 3, 5, 2, 5)]),
  L: g(3, '#.. #.. #.. #.. ###'),
  M: g(5, '#...# #...# #...# #...# #...#', [q(0, 0, 1, 0, 3, 3.4, 2, 3.4), q(4, 0, 5, 0, 3, 3.4, 2, 3.4)]),
  N: g(3, '#.# #.# #.# #.# #.#', [q(0, 0, 1, 0, 3, 5, 2, 5)]),
  O: g(3, '7#9 #.# #.# #.# 1#3'),
  P: g(3, '##9 #.# ##3 #.. #..'),
  Q: g(3, '7#9 #.# #.# #.# 1#3', [q(1.5, 3.4, 2.4, 3.4, 3.2, 5.3, 2.3, 5.3)]),
  R: g(3, '##9 #.# ##3 #.# #.#'),
  S: g(3, '7## #.. 1#9 ..# ##3'),
  T: g(3, '### .#. .#. .#. .#.'),
  U: g(3, '#.# #.# #.# #.# 1#3'),
  V: g(3, '', [q(0, 0, 1, 0, 2, 5, 1, 5), q(2, 0, 3, 0, 2, 5, 1, 5)]),
  W: g(5, '#...# #...# #.#.# #.#.# 1###3'),
  X: g(3, '', [q(0, 0, 1, 0, 3, 5, 2, 5), q(2, 0, 3, 0, 1, 5, 0, 5)]),
  Y: g(3, '... ... .#. .#. .#.', [q(0, 0, 1, 0, 2, 2.5, 1, 2.5), q(2, 0, 3, 0, 2, 2.5, 1, 2.5)]),
  Z: g(3, '### ... ... ... ###', [q(2, 1, 3, 1, 1, 4, 0, 4)]),
  0: g(3, '7#9 #.# #o# #.# 1#3'),
  1: g(2, '## .# .# .# .#'),
  2: g(3, '##9 ..# 7#3 #.. ###'),
  3: g(3, '##9 ..# .## ..# ##3'),
  4: g(3, '#.# #.# ### ..# ..#'),
  5: g(3, '### #.. ##9 ..# ##3'),
  6: g(3, '7## #.. ##9 #.# 1#3'),
  7: g(3, '### ..# ..# ..# ..#'),
  8: g(3, '7#9 #.# ### #.# 1#3'),
  9: g(3, '7#9 #.# 1## ..# ##3'),
  '/': g(2, '', [q(1, 0, 2, 0, 1, 5, 0, 5)]),
  '\\': g(2, '', [q(0, 0, 1, 0, 2, 5, 1, 5)]),
  '-': g(2, '.. .. ## .. ..'),
  '_': g(3, '... ... ... ... ###'),
  '.': g(1, '. . . . #'),
  ':': g(1, '. # . # .'),
  '!': g(1, '# # # . #'),
  '?': g(3, '##9 ..# .#3 ... .#.'),
  '+': g(3, '... .#. ### .#. ...'),
  '%': g(3, '#.# ..# .#. #.. #.#'),
  "'": g(1, '# # . . .'),
  '×': g(3, '', [q(0, 1, 1, 1, 3, 4, 2, 4), q(2, 1, 3, 1, 1, 4, 0, 4)]),
  '↑': g(3, '.#. ### .#. .#. .#.'),
  '>': g(3, '', [q(0, 0, 1, 0, 3, 2.5, 2, 2.5), q(0, 5, 1, 5, 3, 2.5, 2, 2.5)]),
  ' ': g(2, ''),
};

export const glyph = ch => GLYPHS[ch] ?? GLYPHS[String(ch).toUpperCase()] ?? GLYPHS[' '];

// ------------------------------------------------------------------ path builder (Path2D + SVG)
class Pen {
  constructor() { this.ops = []; }
  M(x, y) { this.ops.push(['M', x, y]); }
  L(x, y) { this.ops.push(['L', x, y]); }
  /** quarter ellipse around (cx, cy) from angle a0 to a1 (radians, screen orientation) */
  E(cx, cy, rx, ry, a0, a1) { this.ops.push(['E', cx, cy, rx, ry, a0, a1]); }
  Z() { this.ops.push(['Z']); }
  path2d(into = new Path2D(), dx = 0, dy = 0) {
    for (const o of this.ops) {
      if (o[0] === 'M') into.moveTo(o[1] + dx, o[2] + dy);
      else if (o[0] === 'L') into.lineTo(o[1] + dx, o[2] + dy);
      else if (o[0] === 'E') into.ellipse(o[1] + dx, o[2] + dy, Math.max(0, o[3]), Math.max(0, o[4]), 0, o[5], o[6]);
      else into.closePath();
    }
    return into;
  }
  svg(dx = 0, dy = 0, k = 1) {
    const f = v => +(v * k).toFixed(2);
    let d = '';
    for (const o of this.ops) {
      if (o[0] === 'M') d += `M${f(o[1] + dx)} ${f(o[2] + dy)}`;
      else if (o[0] === 'L') d += `L${f(o[1] + dx)} ${f(o[2] + dy)}`;
      else if (o[0] === 'E') {
        const [, cx, cy, rx, ry, , a1] = o;
        d += `A${f(rx)} ${f(ry)} 0 0 1 ${f(cx + dx + Math.cos(a1) * rx)} ${f(cy + dy + Math.sin(a1) * ry)}`;
      } else d += 'Z';
    }
    return d;
  }
}

const HP = Math.PI / 2;
function cellShape(pen, code, x, y, w, h) {
  if (w <= 0 || h <= 0) return false;
  const rect = (a, b, c, d) => { pen.M(a, b); pen.L(a + c, b); pen.L(a + c, b + d); pen.L(a, b + d); pen.Z(); };
  const tri = (a, b, c) => { pen.M(...a); pen.L(...b); pen.L(...c); pen.Z(); };
  switch (code) {
    case '#': rect(x, y, w, h); break;
    case '7': pen.M(x + w, y + h); pen.L(x, y + h); pen.E(x + w, y + h, w, h, Math.PI, Math.PI + HP); pen.Z(); break;
    case '9': pen.M(x, y + h); pen.L(x, y); pen.E(x, y + h, w, h, -HP, 0); pen.Z(); break;
    case '3': pen.M(x, y); pen.L(x + w, y); pen.E(x, y, w, h, 0, HP); pen.Z(); break;
    case '1': pen.M(x + w, y); pen.L(x + w, y + h); pen.E(x + w, y, w, h, HP, Math.PI); pen.Z(); break;
    case 'u': tri([x, y], [x + w, y], [x, y + h]); break;
    case 'i': tri([x, y], [x + w, y], [x + w, y + h]); break;
    case 'j': tri([x, y], [x + w, y + h], [x, y + h]); break;
    case 'k': tri([x + w, y], [x + w, y + h], [x, y + h]); break;
    case 'o': rect(x + w * 0.3, y + h * 0.3, w * 0.4, h * 0.4); break;
    case '^': rect(x, y, w, h / 2); break;
    case '_': rect(x, y + h / 2, w, h / 2); break;
    case '[': rect(x, y, w / 2, h); break;
    case ']': rect(x + w / 2, y, w / 2, h); break;
    default: return false;
  }
  return true;
}

/** Offset a convex polygon inwards by d px (stencil seam). */
function inset(pts, d) {
  if (!d) return pts;
  const n = pts.length;
  let area = 0;
  for (let i = 0; i < n; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n]; area += x1 * y2 - x2 * y1; }
  const s = area > 0 ? 1 : -1, lines = [];
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n], len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / len * s, ny = (x2 - x1) / len * s; // inward normal
    lines.push([x1 + nx * d, y1 + ny * d, x2 - x1, y2 - y1]);
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    const [ax, ay, adx, ady] = lines[(i + n - 1) % n], [bx, by, bdx, bdy] = lines[i];
    const den = adx * bdy - ady * bdx;
    if (Math.abs(den) < 1e-9) { out.push([bx, by]); continue; }
    const tt = ((bx - ax) * bdy - (by - ay) * bdx) / den;
    out.push([ax + adx * tt, ay + ady * tt]);
  }
  return out;
}

/** Parts of one glyph at a cell size, each { pen, cx, cy } in glyph-local px. */
export function glyphParts(ch, cw, chh, gap = 0) {
  const spec = glyph(ch), parts = [], gx = gap / 2, gy = gap / 2;
  spec.rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const code = row[i];
      if (code === '.') continue;
      const pen = new Pen();
      if (cellShape(pen, code, i * cw + gx, j * chh + gy, cw - gap, chh - gap)) parts.push({ pen, cx: (i + 0.5) * cw, cy: (j + 0.5) * chh, col: i, row: j });
    }
  });
  for (const poly of spec.polys) {
    const px = inset(poly.map(([x, y]) => [x * cw, y * chh]), gap / 2), pen = new Pen();
    pen.M(...px[0]); for (let i = 1; i < px.length; i++) pen.L(...px[i]); pen.Z();
    const cx = px.reduce((a, p) => a + p[0], 0) / px.length, cy = px.reduce((a, p) => a + p[1], 0) / px.length;
    parts.push({ pen, cx, cy, col: cx / cw, row: cy / chh });
  }
  return parts;
}

// ------------------------------------------------------------------ cached Path2D
const cache = new Map();
const qz = v => Math.round(v * 2) / 2;
function cached(ch, cw, chh, gap) {
  const key = `${ch}|${qz(cw)}|${qz(chh)}|${qz(gap)}`;
  let c = cache.get(key);
  if (!c) {
    if (cache.size > 500) cache.delete(cache.keys().next().value);
    const parts = glyphParts(ch, qz(cw), qz(chh), qz(gap));
    const whole = new Path2D();
    for (const p of parts) p.pen.path2d(whole);
    c = { whole, parts: parts.map(p => ({ path: p.pen.path2d(), cx: p.cx, cy: p.cy, col: p.col, row: p.row })) };
    cache.set(key, c);
  }
  return c;
}

// ------------------------------------------------------------------ layout
/** Cell metrics for a cap height and cell aspect (cell width / cell height). */
export const cells = (size, aspect = 0.72) => ({ chh: size / ROWS, cw: size / ROWS * aspect });

export function measure(text, size, { aspect = 0.72, track = null } = {}) {
  const { cw } = cells(size, aspect), tr = track ?? cw * 0.55;
  let w = 0, n = 0;
  for (const ch of String(text)) { w += glyph(ch).w * cw; n++; }
  return w + Math.max(0, n - 1) * tr;
}

/** Largest size ≤ max whose width fits maxWidth. */
export function fit(text, max, maxWidth, o = {}) {
  const w = measure(text, 100, o) / 100;
  return Math.max(4, Math.min(max, maxWidth / Math.max(1e-3, w)));
}

/**
 * Draw text in NP GRID. (x, y) is the top-left of the cap box unless `align` says otherwise.
 *
 * o.size, o.aspect, o.track     metrics (size = cap height px)
 * o.mode   'fill' | 'stencil' | 'wire'
 * o.gap    stencil seam px; o.slit = signal-cut band height px (at o.slitAt of the cap height)
 * o.color, o.alpha, o.lineWidth
 * o.part   (glyphIndex, partIndex, part, count) → null | { dx, dy, s, r, a } per-module transform
 * o.clip   [x, y, w, h]
 * returns width drawn
 */
export function draw(ctx, text, x, y, o = {}) {
  const { size = 40, aspect = 0.72, mode = 'fill', color = '#FFFFFF', alpha = 1, align = 'left', valign = 'top',
    lineWidth = 1, slit = 0, slitAt = 0.5, part = null, clip = null } = o;
  if (alpha <= 0.004 || !text) return 0;
  const { cw, chh } = cells(size, aspect), track = o.track ?? cw * 0.55;
  const gap = mode === 'stencil' ? (o.gap ?? Math.max(1, size * 0.035)) : 0;
  const width = measure(text, size, { aspect, track });
  let x0 = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  const y0 = valign === 'middle' ? y - size / 2 : valign === 'bottom' ? y - size : y;
  ctx.save();
  ctx.globalAlpha *= alpha;
  if (clip) { ctx.beginPath(); ctx.rect(...clip); ctx.clip(); }
  if (slit > 0) {
    const sy = y0 + size * slitAt - slit / 2;
    ctx.beginPath(); ctx.rect(x0 - 1e4, y0 - 1e4, 3e4, 3e4); ctx.rect(x0 - 1e4, sy, 3e4, slit); ctx.clip('evenodd');
  }
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = lineWidth; ctx.lineJoin = 'miter';
  let gi = 0;
  for (const ch of String(text)) {
    const spec = glyph(ch);
    if (spec.rows.length || spec.polys.length) {
      const c = cached(ch, cw, chh, gap);
      ctx.save(); ctx.translate(x0, y0);
      if (part) {
        c.parts.forEach((p, pi) => {
          const tf = part(gi, pi, p, c.parts.length);
          if (tf === null || tf?.a === 0) return;
          ctx.save();
          if (tf) {
            ctx.translate(p.cx + (tf.dx ?? 0), p.cy + (tf.dy ?? 0));
            if (tf.r) ctx.rotate(tf.r);
            if (tf.s != null) ctx.scale(tf.s, tf.sy ?? tf.s);
            ctx.translate(-p.cx, -p.cy);
            if (tf.a != null) ctx.globalAlpha *= tf.a;
            if (tf.color) { ctx.fillStyle = tf.color; ctx.strokeStyle = tf.color; }
          }
          if (mode === 'wire') ctx.stroke(p.path); else ctx.fill(p.path);
          ctx.restore();
        });
      } else if (mode === 'wire') { for (const p of c.parts) ctx.stroke(p.path); }
      else ctx.fill(c.whole);
      ctx.restore();
    }
    x0 += spec.w * cw + track; gi++;
  }
  ctx.restore();
  return width;
}

/** A whole word as one Path2D in px (masks, clips). (x, y) = top-left of the cap box. */
export function wordPath(text, x, y, size, { aspect = 0.72, track = null, align = 'left' } = {}) {
  const { cw, chh } = cells(size, aspect), tr = track ?? cw * 0.55, out = new Path2D();
  let x0 = align === 'center' ? x - measure(text, size, { aspect, track: tr }) / 2 : x;
  for (const ch of String(text)) {
    for (const p of glyphParts(ch, cw, chh, 0)) p.pen.path2d(out, x0, y);
    x0 += glyph(ch).w * cw + tr;
  }
  return out;
}

/** SVG path data for a word (static artwork). */
export function svgPath(text, x, y, size, { aspect = 0.72, track = null, gap = 0 } = {}) {
  const cw = size / ROWS * aspect, chh = size / ROWS, tr = track ?? cw * 0.55;
  let d = '', x0 = x;
  for (const ch of String(text)) {
    for (const p of glyphParts(ch, cw, chh, gap)) d += p.pen.svg(x0, y);
    x0 += glyph(ch).w * cw + tr;
  }
  return d;
}
