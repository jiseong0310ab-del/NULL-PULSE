// Capability probe and quality tiers for the GPU art layer. Pure data + one probe: no Three.js import,
// so the title can decide to stay on the Canvas 2D poster without downloading the renderer at all.
//
// Tiers are budgets, not promises: CI renders with SwiftShader and proves nothing about iPhone FPS.
// The runtime governor (FrameGovernor) steps down a tier when real frames are slow.

export const TIERS = {
  high: { name: 'high', dpr: 2, msaa: 4, hdr: true, transmission: true, bloomLevels: 6, bloomScale: 0.5, halation: true, envSize: 256, detail: 1, post: true },
  mid: { name: 'mid', dpr: 1.5, msaa: 2, hdr: true, transmission: true, bloomLevels: 5, bloomScale: 0.5, halation: true, envSize: 128, detail: 0.7, post: true },
  low: { name: 'low', dpr: 1, msaa: 0, hdr: false, transmission: false, bloomLevels: 4, bloomScale: 0.25, halation: false, envSize: 64, detail: 0.45, post: true },
};
export const TIER_ORDER = ['high', 'mid', 'low'];

/** Probe WebGL2 without keeping a context alive. Returns null when the GPU path must not run. */
export function probeGpu(doc = globalThis.document) {
  if (!doc?.createElement) return null;
  let gl = null;
  try {
    const canvas = doc.createElement('canvas');
    gl = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const halfFloat = !!(gl.getExtension('EXT_color_buffer_half_float') || gl.getExtension('EXT_color_buffer_float'));
    const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const maxSamples = gl.getParameter(gl.MAX_SAMPLES) | 0;
    let renderer = '';
    try {
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    } catch { /* hidden on some browsers */ }
    return { webgl2: true, halfFloat, maxTexture, maxSamples, renderer, software: /swiftshader|llvmpipe|software/i.test(renderer) };
  } catch {
    return null;
  } finally {
    try { gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* ignore */ }
  }
}

/** Pick the starting tier from capability + user settings. */
export function chooseTier(caps, { low = false, coarse = false, cores = 8, override = null } = {}) {
  if (!caps) return null;
  if (override && TIERS[override]) return withCaps(TIERS[override], caps);
  if (low) return withCaps(TIERS.low, caps);
  if (!caps.halfFloat) return withCaps(TIERS.low, caps);
  // phones: start at mid and let the governor promote/demote with real frame times
  const start = coarse || cores <= 4 ? 'mid' : 'high';
  return withCaps(TIERS[start], caps);
}

function withCaps(tier, caps) {
  return { ...tier, hdr: tier.hdr && caps.halfFloat, msaa: Math.min(tier.msaa, caps.maxSamples || 0) };
}

export function lowerTier(tier) {
  const i = TIER_ORDER.indexOf(tier.name);
  return i < 0 || i === TIER_ORDER.length - 1 ? null : TIER_ORDER[i + 1];
}

/**
 * Watches frame intervals in steady state (standby). Asks to step down once if the median frame is
 * slower than the budget. Never steps up during a session (avoids oscillation and shader hitches).
 */
export class FrameGovernor {
  constructor({ budgetMs = 22, window = 90, warmup = 30 } = {}) {
    this.budget = budgetMs; this.window = window; this.warmup = warmup;
    this.samples = []; this.seen = 0; this.decided = false;
  }
  reset() { this.samples.length = 0; this.seen = 0; this.decided = false; }
  /** @returns {boolean} true when the caller should drop a tier now */
  sample(dtMs) {
    if (this.decided || !(dtMs > 0) || dtMs > 250) return false; // tab switches and stalls are not evidence
    if (++this.seen <= this.warmup) return false;
    this.samples.push(dtMs);
    if (this.samples.length < this.window) return false;
    const sorted = [...this.samples].sort((a, b) => a - b);
    const median = sorted[sorted.length >> 1];
    this.samples.length = 0;
    if (median > this.budget) { this.decided = true; return true; }
    return false;
  }
}
