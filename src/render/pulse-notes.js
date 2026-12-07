import { toPx } from '../chart/geometry.js';
import { NODE_RADIUS } from '../engine/pulse-sync.js';

export function drawPulseNotes(ctx, rect, notes, scheme) {
  ctx.save();
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  for (const n of notes) {
    const [x,y] = toPx(rect,n.x,n.y);
    ctx.globalAlpha = .48 + .52*n.progress;
    ctx.strokeStyle = scheme.fg;
    ctx.lineWidth = 1.5;
    const next = n.next && notes.find(v => v.id === n.next);
    if (next) {
      const [nx,ny] = toPx(rect,next.x,next.y);
      ctx.beginPath(); ctx.setLineDash([3,4]); ctx.moveTo(x,y); ctx.lineTo(nx,ny); ctx.stroke(); ctx.setLineDash([]);
      const a = Math.atan2(ny-y,nx-x), mx = (x+nx)/2, my = (y+ny)/2;
      ctx.beginPath(); ctx.moveTo(mx-7*Math.cos(a-.5),my-7*Math.sin(a-.5)); ctx.lineTo(mx,my);
      ctx.lineTo(mx-7*Math.cos(a+.5),my-7*Math.sin(a+.5)); ctx.stroke();
    }
    const r = NODE_RADIUS, outer = r + (1-n.progress)*22;
    ctx.fillStyle = scheme.bg;
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x,y,outer,0,Math.PI*2); ctx.stroke();
    ctx.fillStyle = scheme.fg;
    ctx.fillText(n.type === 'phase' ? 'BRK' : n.type === 'chain' ? '>>' : '+',x,y+3);
  }
  ctx.restore();
}
