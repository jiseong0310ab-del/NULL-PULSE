// RE:BIRTH compositor (card RB2-01, B_CREATIVE_BIBLE.md §4.1–§4.4).
// Five layers drawn bottom to top. L2 PLAY sits in fixed screen coordinates: cameras, shakes and
// displacement live in L0/L1 only and are masked out of the protected foreground (B §4.2).
// Geometry helpers are pure (Node-testable); drawing helpers take a 2D canvas context.

export const LAYERS = Object.freeze([
  Object.freeze({ id: 'L0', name: 'PLATE', drives: 'music', may: ['mass', 'texture', 'camera', 'displace'] }),
  Object.freeze({ id: 'L1', name: 'STAGE', drives: 'music', may: ['grid', 'structure', 'camera', 'displace'] }),
  Object.freeze({ id: 'L2', name: 'PLAY', drives: 'chart', may: ['notes', 'approach', 'path', 'connector'] }),
  Object.freeze({ id: 'L3', name: 'RESPONSE', drives: 'input', may: ['register', 'print', 'combo'] }),
  Object.freeze({ id: 'L4', name: 'HUD', drives: 'state', may: ['score', 'accuracy', 'progress', 'pause'] }),
]);
/** Protected foreground sizes in judge radii (B §4.2). */
export const PROTECT = Object.freeze({ disc: 2.2, band: 1.6 });
/** Shape reservation (B §4.3): circles/rings/diamonds this size (× radius) belong to L2 only. */
export const RESERVED_SIZE = Object.freeze({ min: 0.6, max: 2.5, massMin: 6, nodeMax: 0.3 });
/** X-05 background motion levels: share of the full motion budget the STAGE may use. */
export const MOTION_LEVELS = Object.freeze({ still: 0, mid: 0.5, strong: 1 });

/**
 * Protected zones for the visible notes, in CSS px.
 * @param {{x:number,y:number,type:string,path?:number[][],active?:boolean}[]} visible notes already
 *   mapped to px (path points [x,y] in px)
 * @param {number} radiusPx judge radius in px
 */
export function protectedZones(visible, radiusPx) {
  const discs = [], bands = [];
  for (const n of visible) {
    discs.push({ x: n.x, y: n.y, r: radiusPx * PROTECT.disc });
    if ((n.type === 'trace' || n.type === 'stream') && n.path?.length > 1) bands.push({ pts: n.path.map(p => [p[0], p[1]]), half: (radiusPx * PROTECT.band) / 2 });
  }
  return { discs, bands };
}

function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const u = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return Math.hypot(px - ax - u * dx, py - ay - u * dy);
}
/** True when (x,y) px lies inside any protected zone. */
export function inProtected(zones, x, y) {
  if (zones.discs.some(d => Math.hypot(x - d.x, y - d.y) <= d.r)) return true;
  return zones.bands.some(b => b.pts.some((p, i) => i && segDist(x, y, ...b.pts[i - 1], ...p) <= b.half));
}
/** Share of a W×H frame covered by zones (sampled on a grid; for budgets and tests). */
export function protectedShare(zones, W, H, step = 8) {
  let hit = 0, all = 0;
  for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) { all++; if (inProtected(zones, x, y)) hit++; }
  return all ? hit / all : 0;
}
/** Does an L0/L1 shape of this radius break the shape reservation? */
export function reservedShape(radiusPx, judgeRadiusPx) {
  const k = radiusPx / judgeRadiusPx;
  return k >= RESERVED_SIZE.min && k <= RESERVED_SIZE.max;
}

/** Add the protected zones as one path (discs + band hulls) to a canvas context. */
export function tracePath(ctx, zones) {
  for (const d of zones.discs) { ctx.moveTo(d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); }
  for (const b of zones.bands) for (let i = 1; i < b.pts.length; i++) {
    const [ax, ay] = b.pts[i - 1], [bx, by] = b.pts[i], L = Math.hypot(bx - ax, by - ay) || 1;
    const nx = (-(by - ay) / L) * b.half, ny = ((bx - ax) / L) * b.half;
    ctx.moveTo(ax + nx, ay + ny); ctx.lineTo(bx + nx, by + ny); ctx.lineTo(bx - nx, by - ny); ctx.lineTo(ax - nx, ay - ny); ctx.closePath();
    ctx.moveTo(bx + b.half, by); ctx.arc(bx, by, b.half, 0, Math.PI * 2);
  }
}

/**
 * Draw one frame. Each layer callback gets (ctx, frame). L0/L1 "unsafe" callbacks (motion,
 * displacement, texture with motion) are clipped so they never reach the protected zones;
 * there the plain plate colour shows (`frame.plate`).
 * @param {CanvasRenderingContext2D} ctx
 * @param {{W:number,H:number,zones:object,plate:string}} frame
 * @param {{plate?,plateMotion?,stage?,stageMotion?,play?,response?,hud?}} layers
 */
export function compose(ctx, frame, layers) {
  const { W, H, zones } = frame;
  const outside = fn => {
    if (!fn) return;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); tracePath(ctx, zones); ctx.clip('evenodd');
    fn(ctx, frame); ctx.restore();
  };
  const plain = fn => { if (!fn) return; ctx.save(); fn(ctx, frame); ctx.restore(); };
  plain(layers.plate);         // L0 static plate (still art is allowed everywhere)
  outside(layers.plateMotion); // L0 moving / displaced art: masked
  plain(layers.stage);         // L1 static structure
  outside(layers.stageMotion); // L1 motion: masked
  plain(layers.play);          // L2
  plain(layers.response);      // L3
  plain(layers.hud);           // L4
}
