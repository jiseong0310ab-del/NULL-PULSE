// Lazy browser loader for AFTERLIGHT's deterministic 35mm analog-film collage plates.
// Safe to import in Node tests and SvgPen builds (returns null when Image is unavailable).
const NAMES = ['sky', 'prism', 'horizon'];
const cache = {};

function load(name) {
  if (typeof Image === 'undefined') return null;
  if (!cache[name]) {
    const img = new Image();
    img.decoding = 'async';
    img.src = new URL(`../../assets/art/afterlight-${name}.jpg`, import.meta.url).href;
    cache[name] = img;
  }
  const img = cache[name];
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/** Kick off decoding early in the browser so posters & stage frames have plates ready immediately. */
export function preloadAfterlightPlates() {
  if (typeof Image === 'undefined') return;
  for (const name of NAMES) load(name);
}

/** Return a ready HTMLImageElement for 'sky' | 'prism' | 'horizon', or null if not yet loaded / in Node. */
export function afterlightPlate(name) {
  return load(name);
}

/**
 * Draw a cropped photographic collage frame onto a raw 2D canvas context with editorial framing,
 * optional horizontal mirror (for AFTERIMAGE retrograde), and graceful vector fallback.
 */
export function drawCollageFrame(ctx, name, x, y, w, h, {
  crop = [0, 0, 1, 1], alpha = 0.85, mirror = false,
  fallback = '#BCD3E6', border = '#101418', borderAlpha = 0.35, ticks = true,
} = {}) {
  if (alpha <= 0.004 || w < 2 || h < 2) return;
  const img = afterlightPlate(name);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalAlpha *= alpha;
  if (img) {
    const sx = crop[0] * img.naturalWidth, sy = crop[1] * img.naturalHeight;
    const sw = Math.max(1, crop[2] * img.naturalWidth), sh = Math.max(1, crop[3] * img.naturalHeight);
    if (mirror) {
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    } else {
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    }
  } else {
    ctx.fillStyle = fallback;
    ctx.globalAlpha *= 0.45;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
  if (border && borderAlpha > 0) {
    ctx.save();
    ctx.strokeStyle = border;
    ctx.globalAlpha *= borderAlpha;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (ticks) {
      const t = Math.min(7, w * 0.14, h * 0.14);
      ctx.globalAlpha *= 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 2, y); ctx.lineTo(x + t, y); ctx.moveTo(x, y - 2); ctx.lineTo(x, y + t);
      ctx.moveTo(x + w + 2, y + h); ctx.lineTo(x + w - t, y + h); ctx.moveTo(x + w, y + h + 2); ctx.lineTo(x + w, y + h - t);
      ctx.stroke();
    }
    ctx.restore();
  }
}
