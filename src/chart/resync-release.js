// Explicit rollout allowlist: candidates are never selected merely because they compile.
import {lostSignalV2,RESYNC_CHART_VERSION} from '../tracks/lost-signal/resync.js';
import {compileResyncDifficulty} from './resync-adapter.js';
import {PROFILES} from './resync-profiles.js';
import {chartIdentity} from './record-identity.js';
import {AUDIO_META as AFTERLIGHT_AUDIO} from '../tracks/afterlight/audio-meta.js';
const versions=Object.freeze({'lost-signal':RESYNC_CHART_VERSION,afterlight:PROFILES.afterlight.version+'-'+AFTERLIGHT_AUDIO.mp3Sha256_16});
export const resyncVersion=id=>Object.hasOwn(versions,id)?versions[id]:null;
export function releaseResync(track){
 if(!resyncVersion(track.id))return track;
 const difficulties=track.difficulties.map(d=>track.id==='lost-signal'?lostSignalV2(d):compileResyncDifficulty(track,d,PROFILES[track.id]));
 if(difficulties.some(d=>d.chartVersion!==resyncVersion(track.id)))throw Error('RE:SYNC release version mismatch: '+track.id);
 return {...track,difficulties:difficulties.map(d=>({...d,...chartIdentity(track,d)}))};
}
