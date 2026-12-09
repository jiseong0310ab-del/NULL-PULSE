// Procedural surface textures, generated deterministically in code (no downloads, re-creatable by
// any model): brushed metal height → roughness + normal, paper fibre normal, halftone screens.
import * as THREE from './three.js';
import { hash } from './timeline.js';

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Height field → tangent-space normal map (RGBA8). */
function normalFromHeight(h, w, hgt, strength) {
  const data = new Uint8Array(w * hgt * 4);
  for (let y = 0; y < hgt; y++) {
    for (let x = 0; x < w; x++) {
      const l = h[y * w + ((x - 1 + w) % w)], r = h[y * w + ((x + 1) % w)];
      const u = h[((y - 1 + hgt) % hgt) * w + x], d = h[((y + 1) % hgt) * w + x];
      let nx = (l - r) * strength, ny = (u - d) * strength, nz = 1;
      const len = Math.hypot(nx, ny, nz); nx /= len; ny /= len; nz /= len;
      const i = (y * w + x) * 4;
      data[i] = (nx * 0.5 + 0.5) * 255; data[i + 1] = (ny * 0.5 + 0.5) * 255; data[i + 2] = (nz * 0.5 + 0.5) * 255; data[i + 3] = 255;
    }
  }
  return data;
}

function dataTexture(data, w, h, { repeat = [1, 1], colorSpace = THREE.NoColorSpace } = {}) {
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(...repeat);
  tex.colorSpace = colorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Brushed metal: long directional streaks (along U) with a few deeper scratches.
 * Returns { roughness, normal } sharing one height field so specular and bumps agree.
 */
export function brushedMetal({ size = 512, seed = 7 } = {}) {
  const w = size, hgt = size, r = rng(seed);
  const rows = new Float32Array(hgt);
  for (let y = 0; y < hgt; y++) rows[y] = r();
  // smooth per-row variation (fine brush) + per-row band jitter
  const h = new Float32Array(w * hgt);
  for (let y = 0; y < hgt; y++) {
    const a = rows[y], b = rows[(y + 1) % hgt], c = rows[(y + 3) % hgt];
    const base = a * 0.55 + b * 0.3 + c * 0.15;
    for (let x = 0; x < w; x++) {
      // streaks fade in and out along their length
      const along = 0.5 + 0.5 * Math.sin((x / w) * Math.PI * 2 * (1 + ((y * 13) % 5)) + y * 0.71);
      h[y * w + x] = base * (0.75 + 0.25 * along);
    }
  }
  for (let k = 0; k < 40; k++) { // scratches
    const y0 = Math.floor(r() * hgt), x0 = Math.floor(r() * w), len = Math.floor(w * (0.2 + r() * 0.6)), depth = 0.25 + r() * 0.5;
    for (let i = 0; i < len; i++) { const x = (x0 + i) % w; h[y0 * w + x] -= depth * Math.sin((i / len) * Math.PI); }
  }
  const rough = new Uint8Array(w * hgt * 4);
  for (let i = 0; i < w * hgt; i++) {
    const v = Math.max(0, Math.min(1, 0.62 + (h[i] - 0.5) * 0.7));
    rough[i * 4] = rough[i * 4 + 1] = rough[i * 4 + 2] = v * 255; rough[i * 4 + 3] = 255;
  }
  return {
    roughness: dataTexture(rough, w, hgt),
    normal: dataTexture(normalFromHeight(h, w, hgt, 2.2), w, hgt),
  };
}

/** Paper fibre: low-amplitude cloudy noise with short fibres. Normal only. */
export function paperFibre({ size = 256, seed = 11 } = {}) {
  const w = size, h = new Float32Array(w * w), r = rng(seed);
  for (let i = 0; i < h.length; i++) h[i] = r() * 0.35;
  for (let k = 0; k < 900; k++) {
    const x0 = r() * w, y0 = r() * w, ang = r() * Math.PI, len = 4 + r() * 14;
    for (let i = 0; i < len; i++) {
      const x = Math.floor(x0 + Math.cos(ang) * i) & (w - 1), y = Math.floor(y0 + Math.sin(ang) * i) & (w - 1);
      h[y * w + x] += 0.35;
    }
  }
  // blur once for paper softness
  const b = new Float32Array(h.length);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += h[((y + dy) & (w - 1)) * w + ((x + dx) & (w - 1))];
    b[y * w + x] = s / 9;
  }
  return dataTexture(normalFromHeight(b, w, w, 1.4), w, w);
}

/** A canvas-backed texture with sRGB colour, used for print graphics. */
export function canvasTexture(canvas, { repeat = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export { hash };
