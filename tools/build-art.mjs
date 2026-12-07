#!/usr/bin/env node
// Static brand artwork from the same code that draws it live:
//   assets/art/lost-signal.svg   LOST SIGNAL album art (src/render/posters.js → albumArt)
//   assets/art/logo.svg          NULL//PULSE wordmark in NP GRID (paper + signal)
//   assets/art/logo-ink.svg      wordmark for paper grounds
import { writeFileSync } from 'node:fs';
import { SvgPen } from '../src/render/pen.js';
import { albumArt, afterlightArt } from '../src/render/posters.js';
import * as T from '../src/render/lettering.js';

const out = name => new URL(`../assets/art/${name}`, import.meta.url);

const art = new SvgPen();
albumArt(art, 640);
writeFileSync(out('lost-signal.svg'), art.svg(640, 640, 'LOST SIGNAL album art'));

const alArt = new SvgPen();
afterlightArt(alArt, 640);
writeFileSync(out('afterlight.svg'), alArt.svg(640, 640, 'AFTERLIGHT album art'));

for (const [file, fg] of [['logo.svg', '#FFFFFF'], ['logo-ink.svg', '#09090B']]) {
  const size = 100, aspect = 0.72, { cw } = T.cells(size, aspect), track = cw * 0.55;
  let x = 0, paths = '';
  for (const ch of 'NULL//PULSE') {
    const d = T.svgPath(ch, x, 0, size, { aspect });
    if (d) paths += `<path d="${d}" fill="${ch === '/' ? '#FF1E56' : fg}"/>`;
    x += T.glyph(ch).w * cw + track;
  }
  const w = (x - track).toFixed(1);
  writeFileSync(out(file), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${size}" role="img" aria-label="NULL//PULSE">${paths}</svg>\n`);
}
console.log('wrote assets/art/lost-signal.svg, afterlight.svg, logo.svg, logo-ink.svg');
