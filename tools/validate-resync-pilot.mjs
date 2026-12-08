import {TRACK} from '../src/tracks/lost-signal/track.js';
import {lostSignalV2} from '../src/tracks/lost-signal/resync.js';
import {performResync} from '../src/engine/rhythm/reference-player.js';
import {arenaRect} from '../src/chart/geometry.js';
for(const d of TRACK.difficulties){
 const v=lostSignalV2(d),song={...TRACK,chart:v.chart,rhythm:v.rhythm,rhythmRules:v.rhythmRules};
 for(const [w,h] of [[320,418],[390,664],[430,900],[669,1180]]){
  for(const hazards of [false,true]){
   const r=performResync(song,arenaRect(w,h),{hazards});
   console.log(JSON.stringify({difficulty:d.id,field:[w,h],hazards,counts:r.result.counts,byType:r.result.byType,hits:r.result.hits,missed:r.missed,hitLog:r.hitLog}));
  }
 }
}
