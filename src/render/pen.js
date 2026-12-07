// A small drawing vocabulary with two back-ends, so a poster is composed once and rendered
// either live on a canvas (title, select, result — animated) or as a static SVG file
// (assets/art/*.svg via tools/build-art.mjs).
import * as T from './lettering.js';
import { MONO, TAU, clamp } from './motifs.js';

const f2 = v => +(+v).toFixed(2);

export class CanvasPen {
  constructor(ctx, dpr = 1) { this.ctx = ctx; this.dpr = dpr; }
  _paint(o, path) {
    const c = this.ctx; c.save(); c.globalAlpha *= o.alpha ?? 1;
    if (o.fill) { c.fillStyle = o.fill; path ? c.fill(path) : c.fill(o.rule ?? 'nonzero'); }
    if (o.stroke) { c.strokeStyle = o.stroke; c.lineWidth = o.width ?? 1; if (o.dash) c.setLineDash(o.dash); path ? c.stroke(path) : c.stroke(); }
    c.restore();
  }
  rect(x, y, w, h, o = {}) { const c = this.ctx; c.beginPath(); c.rect(x, y, w, h); this._paint(o); }
  disc(cx, cy, r, o = {}) { const c = this.ctx; c.beginPath(); c.arc(cx, cy, Math.max(0, r), 0, TAU); this._paint(o); }
  band(cx, cy, r, w, a0, a1, o = {}) {
    const c = this.ctx, ro = r + w / 2, ri = Math.max(0, r - w / 2);
    c.beginPath(); c.arc(cx, cy, ro, a0, a1); c.arc(cx, cy, ri, a1, a0, true); c.closePath(); this._paint(o);
  }
  wedge(cx, cy, r, a0, a1, o = {}) { const c = this.ctx; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, r, a0, a1); c.closePath(); this._paint(o); }
  poly(pts, o = {}) { const c = this.ctx; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (o.close !== false) c.closePath(); this._paint(o); }
  line(x1, y1, x2, y2, o = {}) { const c = this.ctx; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); this._paint({ stroke: o.stroke ?? '#fff', ...o, fill: null }); }
  word(text, x, y, size, o = {}) {
    T.draw(this.ctx, text, x, y, { size, aspect: o.aspect, align: o.align, mode: o.mode, gap: o.gap, color: o.fill ?? '#fff', alpha: o.alpha ?? 1, lineWidth: o.width, track: o.track, part: o.part, slit: o.slit });
  }
  micro(text, x, y, o = {}) {
    const c = this.ctx; c.save(); c.globalAlpha *= o.alpha ?? 1; c.fillStyle = o.fill ?? '#fff';
    c.font = `${o.weight ?? 700} ${o.size ?? 9}px ${MONO}`; c.textAlign = o.align ?? 'left'; c.textBaseline = 'alphabetic';
    if (o.rotate) { c.translate(x, y); c.rotate(o.rotate); c.fillText(text, 0, 0); } else c.fillText(text, x, y);
    c.restore();
  }
  dots(x, y, w, h, o = {}) { halftoneDots(x, y, w, h, o, (cx, cy, r) => { const c = this.ctx; c.beginPath(); c.arc(cx, cy, r, 0, TAU); this._paint({ fill: o.fill, alpha: o.alpha }); }); }
  arc(cx, cy, r, a0, a1, o = {}) { const c = this.ctx; c.beginPath(); c.arc(cx, cy, Math.max(0, r), a0, a1); this._paint({ stroke: o.stroke ?? '#fff', ...o, fill: null }); }
  photo(img, x, y, w, h, o = {}) {
    const c = this.ctx; c.save();
    c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.globalAlpha *= o.alpha ?? 1;
    if (img && img.complete && img.naturalWidth > 0) {
      const crop = o.crop ?? [0, 0, 1, 1];
      c.drawImage(img, crop[0] * img.naturalWidth, crop[1] * img.naturalHeight,
        Math.max(1, crop[2] * img.naturalWidth), Math.max(1, crop[3] * img.naturalHeight), x, y, w, h);
    } else if (o.fallback) {
      c.fillStyle = o.fallback; c.fillRect(x, y, w, h);
    }
    c.restore();
  }
  group(o, fn) {
    const c = this.ctx; c.save();
    if (o.clip) { c.beginPath(); c.rect(...o.clip); c.clip(); }
    if (o.translate) c.translate(...o.translate);
    if (o.rotate) c.rotate(o.rotate);
    if (o.scale) c.scale(o.scale, o.scale);
    if (o.alpha != null) c.globalAlpha *= o.alpha;
    fn(this); c.restore();
  }
}

export class SvgPen {
  constructor() { this.out = []; this.clips = 0; }
  _attrs(o) {
    let a = '';
    a += o.fill ? ` fill="${o.fill}"` : ' fill="none"';
    if (o.stroke) a += ` stroke="${o.stroke}" stroke-width="${f2(o.width ?? 1)}"${o.dash ? ` stroke-dasharray="${o.dash.join(' ')}"` : ''}`;
    if ((o.alpha ?? 1) < 1) a += ` opacity="${f2(o.alpha)}"`;
    return a;
  }
  rect(x, y, w, h, o = {}) { this.out.push(`<rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h)}"${this._attrs(o)}/>`); }
  disc(cx, cy, r, o = {}) { this.out.push(`<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(Math.max(0, r))}"${this._attrs(o)}/>`); }
  band(cx, cy, r, w, a0, a1, o = {}) {
    const ro = r + w / 2, ri = Math.max(0, r - w / 2), large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (rr, a) => `${f2(cx + Math.cos(a) * rr)} ${f2(cy + Math.sin(a) * rr)}`;
    this.out.push(`<path d="M${p(ro, a0)}A${f2(ro)} ${f2(ro)} 0 ${large} 1 ${p(ro, a1)}L${p(ri, a1)}A${f2(ri)} ${f2(ri)} 0 ${large} 0 ${p(ri, a0)}Z"${this._attrs(o)}/>`);
  }
  wedge(cx, cy, r, a0, a1, o = {}) {
    const large = a1 - a0 > Math.PI ? 1 : 0, p = a => `${f2(cx + Math.cos(a) * r)} ${f2(cy + Math.sin(a) * r)}`;
    this.out.push(`<path d="M${f2(cx)} ${f2(cy)}L${p(a0)}A${f2(r)} ${f2(r)} 0 ${large} 1 ${p(a1)}Z"${this._attrs(o)}/>`);
  }
  poly(pts, o = {}) { this.out.push(`<path d="M${pts.map(([x, y]) => `${f2(x)} ${f2(y)}`).join('L')}${o.close === false ? '' : 'Z'}"${this._attrs(o)}/>`); }
  line(x1, y1, x2, y2, o = {}) { this.out.push(`<path d="M${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}"${this._attrs({ stroke: o.stroke ?? '#fff', ...o, fill: null })}/>`); }
  arc(cx, cy, r, a0, a1, o = {}) {
    const rr = Math.max(0, r), large = a1 - a0 > Math.PI ? 1 : 0;
    const p = a => `${f2(cx + Math.cos(a) * rr)} ${f2(cy + Math.sin(a) * rr)}`;
    this.out.push(`<path d="M${p(a0)}A${f2(rr)} ${f2(rr)} 0 ${large} 1 ${p(a1)}"${this._attrs({ stroke: o.stroke ?? '#fff', ...o, fill: null })}/>`);
  }
  photo(_img, x, y, w, h, o = {}) {
    if (o.fallback) this.rect(x, y, w, h, { fill: o.fallback, alpha: (o.alpha ?? 1) * 0.45 });
  }
  word(text, x, y, size, o = {}) {
    const aspect = o.aspect ?? 0.72, w = T.measure(text, size, { aspect, track: o.track });
    const x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
    const gap = o.mode === 'stencil' ? (o.gap ?? Math.max(1, size * 0.035)) : 0;
    const d = T.svgPath(text, x0, y, size, { aspect, track: o.track, gap });
    const style = o.mode === 'wire' ? { stroke: o.fill ?? '#fff', width: o.width ?? 1, alpha: o.alpha } : { fill: o.fill ?? '#fff', alpha: o.alpha };
    this.out.push(`<path d="${d}"${this._attrs(style)}/>`);
  }
  micro(text, x, y, o = {}) {
    const anchor = { left: 'start', center: 'middle', right: 'end' }[o.align ?? 'left'];
    const tf = o.rotate ? ` transform="rotate(${f2(o.rotate * 180 / Math.PI)} ${f2(x)} ${f2(y)})"` : '';
    const esc = String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    this.out.push(`<text x="${f2(x)}" y="${f2(y)}" font-family="NP Mono, ui-monospace, Menlo, monospace" font-weight="${o.weight ?? 700}" font-size="${o.size ?? 9}" text-anchor="${anchor}" fill="${o.fill ?? '#fff'}"${(o.alpha ?? 1) < 1 ? ` opacity="${f2(o.alpha)}"` : ''}${tf}>${esc}</text>`);
  }
  dots(x, y, w, h, o = {}) {
    const parts = [];
    halftoneDots(x, y, w, h, o, (cx, cy, r) => parts.push(`<circle cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(r)}"/>`));
    this.out.push(`<g${this._attrs({ fill: o.fill, alpha: o.alpha })}>${parts.join('')}</g>`);
  }
  group(o, fn) {
    let open = '<g';
    const tf = [];
    if (o.translate) tf.push(`translate(${f2(o.translate[0])} ${f2(o.translate[1])})`);
    if (o.rotate) tf.push(`rotate(${f2(o.rotate * 180 / Math.PI)})`);
    if (o.scale) tf.push(`scale(${f2(o.scale)})`);
    if (tf.length) open += ` transform="${tf.join(' ')}"`;
    if (o.alpha != null) open += ` opacity="${f2(o.alpha)}"`;
    if (o.clip) { const id = `c${this.clips++}`; this.out.push(`<clipPath id="${id}"><rect x="${f2(o.clip[0])}" y="${f2(o.clip[1])}" width="${f2(o.clip[2])}" height="${f2(o.clip[3])}"/></clipPath>`); open += ` clip-path="url(#${id})"`; }
    this.out.push(open + '>'); fn(this); this.out.push('</g>');
  }
  svg(W, H, title) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"${title ? ` role="img" aria-label="${title}"` : ''}>${this.out.join('')}</svg>\n`;
  }
}

/** Dot screen falling off from one corner (0 TL, 1 TR, 2 BR, 3 BL). */
function halftoneDots(x, y, w, h, o, dot) {
  const cell = o.cell ?? 8, from = o.from ?? 0, ox = from === 1 || from === 2 ? w : 0, oy = from >= 2 ? h : 0, max = Math.hypot(w, h);
  for (let j = 0; j * cell < h + cell; j++) for (let i = 0; i * cell < w + cell; i++) {
    const px = i * cell + (j % 2) * cell / 2, py = j * cell;
    if (px > w || py > h) continue;
    const k = 1 - Math.hypot(px - ox, py - oy) / max, r = cell * 0.5 * clamp(k * 1.3 - 0.15, 0, 1);
    if (r >= 0.5) dot(x + px, y + py, r);
  }
}
