// Reference player drives only the same relative drag and directional dash as touch.
// It approaches a disk along its radius and crosses its near edge at the onset.
import { StageRun, SIM_STEP, WALK_SPEED } from '../../src/engine/stage.js';
import { toPx } from '../../src/chart/geometry.js';
import { NODE_RADIUS } from '../../src/engine/pulse-sync.js';

export function perform(track, rect, feedback) {
  const run = new StageRun({track, rect, from: -1, mode:'stage', feedback});
  let index = 0, approach, holdUntil = -Infinity;
  while (!run.result) {
    const n = track.rhythm[index], p = run.player;
    if (n && run.t >= Math.max(p.dashUntil, holdUntil)) {
      const [cx,cy] = toPx(rect,n.x,n.y);
      const phase = n.type === 'phase', angle = (n.angle ?? 0)*Math.PI/180;
      if (approach?.id !== n.id) {
        const angleToCore = Math.atan2(p.y-cy,p.x-cx);
        approach = { id:n.id, ux:Math.cos(angleToCore), uy:Math.sin(angleToCore) };
      }
      const time = n.at-run.t;
      const offset = NODE_RADIUS + Math.max(-6, Math.min(10, time*140));
      const dx = phase ? cx - 24*Math.sin(angle) - p.x : cx + approach.ux*offset-p.x;
      const dy = phase ? cy + 24*Math.cos(angle) - p.y : cy + approach.uy*offset-p.y;
      const distance = Math.hypot(dx,dy);
      if (phase && time <= SIM_STEP) {
        run.dash(Math.sin(angle),-Math.cos(angle),n.at);
        holdUntil = track.chart.find(e => e.id === n.attackId)?.tEnd ?? n.at;
        index++;
      } else {

        const speed = WALK_SPEED;
        const stride = Math.min(distance, speed*SIM_STEP);
        const gain = 1-Math.exp(-38*SIM_STEP);
        run.release();
        if (distance) run.drag(dx/distance*stride/gain/1.25,dy/distance*stride/gain/1.25);
        if (!phase && (run.rhythm.events.has(n.id) || time < -.13)) index++;
      }
    }
    run.step();
  }
  return run;
}
