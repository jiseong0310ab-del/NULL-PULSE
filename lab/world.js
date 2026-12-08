// World metric shared by the isolated lab; independent of track loading.
import { arenaRect } from '../src/chart/geometry.js';

export const WORLD = Object.freeze({ width: 390, height: 664 });
export const WORLD_RECT = Object.freeze(arenaRect(WORLD.width, WORLD.height));

/** Uniform CSS/world mapping; reject letterbox touches, do not stretch hitboxes. */
export function fitWorld(width, height) {
  if (![width,height].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new RangeError('Invalid viewport');
  }
  const scale = Math.min(width/WORLD.width, height/WORLD.height);
  const w = WORLD.width*scale, h = WORLD.height*scale;
  return Object.freeze({ scale, left:(width-w)/2, top:(height-h)/2, width:w, height:h });
}
export function toWorld(x,y,fit) {
  if (![x,y].every(Number.isFinite)) return null;
  const wx = (x-fit.left)/fit.scale, wy = (y-fit.top)/fit.scale;
  const epsilon = 1e-8;
  if (wx < -epsilon || wx > WORLD.width+epsilon || wy < -epsilon || wy > WORLD.height+epsilon) return null;
  return { x:Math.max(0,Math.min(WORLD.width,wx)), y:Math.max(0,Math.min(WORLD.height,wy)) };
}
