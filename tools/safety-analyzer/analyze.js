// RE:BIRTH safety analyzer (card RB2-02, B_CREATIVE_BIBLE.md §4.2, §4.5).
// Automatic flash / red-flash / contrast checks on RGBA frames. It finds known violation patterns;
// it does not prove a sequence safe (human review H-11 stays required). Pure, Node-testable.

/** sRGB 8-bit channel → linear (WCAG 2.x). */
const lin = c => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export function relativeLuminance(r, g, b) { return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); }
export function hexToRgb(hex) {
  const h = hex.replace('#', ''); const v = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  return [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16));
}
export function contrastRatio(a, b) {
  const L = c => relativeLuminance(...(typeof c === 'string' ? hexToRgb(c) : c));
  const [x, y] = [L(a), L(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** Saturated red per WCAG 2.3.1 note: R/(R+G+B) ≥ 0.8 on the linear-ish channel values. */
const isRed = (r, g, b) => r + g + b > 0 && r / (r + g + b) >= 0.8;

export const SAFETY_RULES = Object.freeze({
  areaShare: 0.25,      // large area = 25 % of the frame
  lumDelta: 0.10,       // ±10 % relative luminance swing counts as a transition
  maxFlashesPerSec: 3,  // strictly fewer than 3 per second (default mode)
  targetFlashesPerSec: 1,
  contrastMin: 4.5,
});

/** Downsample a frame into a grid of cell luminances and red flags. */
function cells(frame, grid) {
  const { w, h, data } = frame, gw = grid, gh = Math.max(1, Math.round(grid * h / w));
  const lum = new Float64Array(gw * gh), red = new Float64Array(gw * gh), n = new Float64Array(gw * gh);
  const sx = Math.max(1, Math.floor(w / (gw * 4))), sy = Math.max(1, Math.floor(h / (gh * 4)));
  for (let y = 0; y < h; y += sy) for (let x = 0; x < w; x += sx) {
    const i = (y * w + x) * 4, k = Math.min(gh - 1, Math.floor(y * gh / h)) * gw + Math.min(gw - 1, Math.floor(x * gw / w));
    const r = data[i], g = data[i + 1], b = data[i + 2];
    lum[k] += relativeLuminance(r, g, b); red[k] += isRed(r, g, b) ? 1 : 0; n[k]++;
  }
  for (let k = 0; k < lum.length; k++) { lum[k] /= n[k] || 1; red[k] /= n[k] || 1; }
  return { lum, red, gw, gh };
}

/**
 * Analyze a frame sequence for general and red flashes.
 * @param {{w:number,h:number,data:Uint8Array|Uint8ClampedArray}[]} frames RGBA
 * @param {{fps:number, grid?:number, mode?:'default'|'low'}} o
 * @returns {{ok:boolean, violations:object[], flashes:number[], peakPerSec:number, redPeakPerSec:number}}
 */
export function analyzeFlashes(frames, { fps, grid = 16, mode = 'default' } = {}) {
  const R = SAFETY_RULES, c = frames.map(f => cells(f, grid));
  const N = c[0]?.lum.length ?? 0;
  // A "transition" at frame i = ≥25 % of cells moved ≥ lumDelta in one direction since that cell's
  // last extreme. Two opposing transitions = one flash (WCAG pair counting).
  const dir = new Int8Array(N), ext = Float64Array.from(c[0]?.lum ?? []);
  const flashT = [], redT = [];
  let lastGlobal = 0, lastRed = 0, redExt = c[0] ? c[0].red.reduce((a, b) => a + b, 0) / N : 0, redDir = 0;
  for (let i = 1; i < c.length; i++) {
    let up = 0, down = 0;
    for (let k = 0; k < N; k++) {
      const d = c[i].lum[k] - ext[k];
      if (d >= R.lumDelta && dir[k] !== 1) { dir[k] = 1; ext[k] = c[i].lum[k]; up++; }
      else if (d <= -R.lumDelta && dir[k] !== -1) { dir[k] = -1; ext[k] = c[i].lum[k]; down++; }
      else if (dir[k] === 1 ? c[i].lum[k] > ext[k] : dir[k] === -1 ? c[i].lum[k] < ext[k] : false) ext[k] = c[i].lum[k];
    }
    const share = Math.max(up, down) / N, sign = up >= down ? 1 : -1;
    if (share >= R.areaShare) {
      if (lastGlobal && lastGlobal !== sign) flashT.push(i / fps);
      lastGlobal = sign;
    }
    const redShare = c[i].red.reduce((a, b) => a + b, 0) / N, rd = redShare - redExt;
    if (Math.abs(rd) >= R.areaShare) {
      const s = Math.sign(rd);
      if (redDir && redDir !== s) redT.push(i / fps);
      redDir = s; redExt = redShare;
    }
  }
  const peak = ts => { let p = 0; for (let i = 0, j = 0; i < ts.length; i++) { while (ts[i] - ts[j] >= 1) j++; p = Math.max(p, i - j + 1); } return p; };
  const peakPerSec = peak(flashT), redPeakPerSec = peak(redT);
  const violations = [];
  const limit = mode === 'low' ? 0 : R.maxFlashesPerSec - 1; // "fewer than 3" → at most 2 in any second
  if (peakPerSec > limit) violations.push({ rule: 'FLASH-GENERAL', value: peakPerSec, limit, message: `${peakPerSec} large-area flashes within one second` });
  if (mode === 'low' ? redT.length > 0 : redPeakPerSec > 0) violations.push({ rule: 'FLASH-RED', value: redPeakPerSec, limit: 0, message: 'saturated red flash over ≥25 % of the frame' });
  const warnings = peakPerSec > R.targetFlashesPerSec && !violations.length ? [{ rule: 'FLASH-TARGET', value: peakPerSec, message: 'above the design target of 1 flash per second' }] : [];
  return { ok: violations.length === 0, violations, warnings, flashes: flashT, redFlashes: redT, peakPerSec, redPeakPerSec };
}

/**
 * Contrast of a note colour against the mean background inside each protected disc (B §4.2).
 * @param {{w,h,data}} frame background-only render (L0+L1) RGBA
 * @param {{x:number,y:number,r:number,color:string}[]} notes px
 */
export function analyzeContrast(frame, notes, { min = SAFETY_RULES.contrastMin } = {}) {
  const out = [];
  for (const n of notes) {
    let L = 0, L2 = 0, k = 0;
    const x0 = Math.max(0, Math.floor(n.x - n.r)), x1 = Math.min(frame.w - 1, Math.ceil(n.x + n.r));
    const y0 = Math.max(0, Math.floor(n.y - n.r)), y1 = Math.min(frame.h - 1, Math.ceil(n.y + n.r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (Math.hypot(x - n.x, y - n.y) > n.r) continue;
      const i = (y * frame.w + x) * 4, l = relativeLuminance(frame.data[i], frame.data[i + 1], frame.data[i + 2]);
      L += l; L2 += l * l; k++;
    }
    const mean = k ? L / k : 0, sd = k ? Math.sqrt(Math.max(0, L2 / k - mean * mean)) : 0;
    const note = relativeLuminance(...hexToRgb(n.color));
    const ratio = (Math.max(note, mean) + 0.05) / (Math.min(note, mean) + 0.05);
    out.push({ x: n.x, y: n.y, ratio, backgroundSd: sd, ok: ratio >= min });
  }
  return { ok: out.every(o => o.ok), notes: out };
}
