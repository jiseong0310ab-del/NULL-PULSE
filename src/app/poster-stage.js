// A canvas that shows one of the brand posters (title, album art, result, library backdrop) and
// animates it while it is on screen. With reduced motion it draws the settled frame once.
import { CanvasPen } from '../render/pen.js';

export class PosterStage {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {(pen: CanvasPen, W: number, H: number, t: number, state: object) => void} paint
   * @param {{ square?: boolean, reduced?: () => boolean, state?: () => object,
   *           settleAfter?: number | (() => number | null), maxDpr?: () => number, interval?: () => number }} o
   *   settleAfter: seconds after which the settled frame is drawn and the animation stops
   *   maxDpr: backing-store density cap (large, low-alpha canvases can use 1)
   *   interval: minimum ms between painted frames (low-spec mode paints at 30 fps)
   */
  constructor(canvas, paint, o = {}) {
    this.canvas = canvas; this.paint = paint; this.o = o;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.raf = 0; this.t0 = 0; this.running = false; this.idle = false; this.W = 0; this.H = 0; this.painted = 0;
    this.observer = new ResizeObserver(() => {
      if (!this.running && !this.idle) return; // released (or never shown): keeps no backing store
      if (!this.measure()) return;
      if (this.running) this.frame(performance.now());
      else if (this.idle) this.draw(1e9);
    });
    this.observer.observe(canvas);
  }
  measure() {
    // layout size, not the transformed box: a shelf album scaled down mid-transition keeps its full
    // backing store, so it is sharp once it becomes the selection
    const W = this.canvas.clientWidth, H = this.o.square ? W : this.canvas.clientHeight;
    if (!W || !H) return false;
    const dpr = Math.min(this.o.maxDpr?.() ?? 2, window.devicePixelRatio || 1);
    if (W === this.W && H === this.H && dpr === this.dpr) return false;
    this.W = W; this.H = H; this.dpr = dpr;
    this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr);
    return true;
  }
  /** (Re)start from t = 0, e.g. when the screen is entered or the poster's data changed. */
  play() {
    this.running = true; this.idle = false; this.t0 = performance.now(); this.measure();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(now => this.frame(now));
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); this.raf = 0; }
  /** Jump the clock forward (skip an entrance): t continues from `to` seconds. */
  skip(to) { if (this.running) this.t0 = Math.min(this.t0, performance.now() - to * 1000); }
  /** Show the settled frame without animating (a visible poster that is not the focus). */
  still() { this.stop(); this.idle = true; this.measure(); this.draw(1e9); }
  /** Free the backing store (posters far off screen); the next play()/still() re-measures. */
  release() {
    this.stop(); this.idle = false;
    this.canvas.width = this.canvas.height = 0; this.W = this.H = 0;
  }
  draw(t) {
    if (!this.W) return;
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    this.paint(new CanvasPen(c, this.dpr), this.W, this.H, t, this.o.state?.() ?? {});
  }
  frame(now) {
    if (!this.running || !this.W) return;
    const reduced = this.o.reduced?.() ?? false;
    const t = reduced ? 1e9 : (now - this.t0) / 1000;
    const settleAfter = typeof this.o.settleAfter === 'function' ? this.o.settleAfter() : this.o.settleAfter;
    const settled = settleAfter != null && t > settleAfter;
    const gap = this.o.interval?.() ?? 0;
    if (!gap || now - this.painted >= gap - 1 || reduced || settled) { this.draw(settled ? 1e9 : t); this.painted = now; }
    if (!reduced && !settled && !document.hidden) this.raf = requestAnimationFrame(n => this.frame(n));
  }
}
