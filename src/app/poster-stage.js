// A canvas that shows one of the brand posters (title, album art, result) and animates it
// while it is on screen. With reduced motion it draws the settled frame once.
import { CanvasPen } from '../render/pen.js';

export class PosterStage {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {(pen: CanvasPen, W: number, H: number, t: number, state: object) => void} paint
   * @param {{ square?: boolean, reduced?: () => boolean, state?: () => object }} o
   */
  constructor(canvas, paint, o = {}) {
    this.canvas = canvas; this.paint = paint; this.o = o;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.raf = 0; this.t0 = 0; this.running = false; this.W = 0; this.H = 0;
    this.observer = new ResizeObserver(() => { if (this.measure() && this.running) this.frame(performance.now()); });
    this.observer.observe(canvas);
  }
  measure() {
    const box = this.canvas.getBoundingClientRect();
    const W = Math.round(box.width), H = Math.round(this.o.square ? box.width : box.height);
    if (!W || !H) return false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (W === this.W && H === this.H && dpr === this.dpr) return false;
    this.W = W; this.H = H; this.dpr = dpr;
    this.canvas.width = Math.round(W * dpr); this.canvas.height = Math.round(H * dpr);
    return true;
  }
  /** (Re)start from t = 0, e.g. when the screen is entered or the poster's data changed. */
  play() {
    this.running = true; this.t0 = performance.now(); this.measure();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(now => this.frame(now));
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); this.raf = 0; }
  frame(now) {
    if (!this.running || !this.W) return;
    const reduced = this.o.reduced?.() ?? false;
    const t = reduced ? 1e9 : (now - this.t0) / 1000;
    const c = this.ctx;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    const settled = this.o.settleAfter != null && t > this.o.settleAfter;
    this.paint(new CanvasPen(c, this.dpr), this.W, this.H, settled ? 1e9 : t, this.o.state?.() ?? {});
    if (!reduced && !settled && !document.hidden) this.raf = requestAnimationFrame(n => this.frame(n));
  }
}
