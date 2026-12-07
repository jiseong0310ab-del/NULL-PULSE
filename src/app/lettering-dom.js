// NP GRID in the DOM: inline SVG paths (crisp, colour from CSS) plus a screen-reader copy.
import * as T from '../render/lettering.js';

const NS = 'http://www.w3.org/2000/svg';

/**
 * Replace el's content with `text` set in NP GRID.
 * o.mode 'fill' | 'stencil' | 'wire', o.accent = characters drawn in signal pink, o.label = spoken text
 */
export function letter(el, text, o = {}) {
  const size = 100, aspect = o.aspect ?? 0.72, { cw } = T.cells(size, aspect), track = cw * 0.55;
  const gap = o.mode === 'stencil' ? (o.gap ?? 3.5) : 0;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${Math.max(1, T.measure(text, size, { aspect })).toFixed(1)} ${size}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `np${o.mode === 'wire' ? ' wire' : ''}`);
  let x = 0;
  for (const ch of String(text)) {
    const d = T.svgPath(ch, x, 0, size, { aspect, gap });
    if (d) {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      if (o.accent?.includes(ch)) path.setAttribute('class', 'accent');
      svg.append(path);
    }
    x += T.glyph(ch).w * cw + track;
  }
  const spoken = document.createElement('span');
  spoken.className = 'sr-only';
  spoken.textContent = o.label ?? text;
  el.replaceChildren(svg, spoken);
}
