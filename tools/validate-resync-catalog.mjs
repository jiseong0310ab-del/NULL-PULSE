import {compileResyncDifficulty} from '../src/chart/resync-adapter.js';
import {PROFILES} from '../src/chart/resync-profiles.js';
import {TRACKS} from '../src/tracks/registry.js';
import {performResync} from '../src/engine/rhythm/reference-player.js';
import {arenaRect} from '../src/chart/geometry.js';
for(const e of TRACKS.filter(t=>PROFILES[t.id])){
 const track=await e.load(),profile=PROFILES[e.id];
 for(const d of track.difficulties){
  const v=compileResyncDifficulty(track,d,profile),song={...track,chart:v.chart,rhythm:v.rhythm,rhythmRules:v.rhythmRules};
  for(const [w,h] of [[320,418],[390,664],[430,900],[669,1180]]){
   for(const hazards of [false,true]){
    const r=performResync(song,arenaRect(w,h),{hazards});
    console.log(JSON.stringify({track:e.id,difficulty:d.id,field:[w,h],hazards,stats:v.resyncStats,
     counts:r.result.counts,byType:r.result.byType,hits:r.result.hits,missed:r.missed,hitLog:r.hitLog}));
   }
  }
 }
}
