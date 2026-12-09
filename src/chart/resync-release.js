// Capability-driven RE:SYNC release resolution (RF-ADR-09).
// Zero track-specific imports: resolves TrackCapability.resync ({ version, compile?, build?, profile? })
// declared on the track bundle (or registry entry) without coupling Layer 1/2 to Layer 3 tracks.
import { compileResyncDifficulty } from './resync-adapter.js';
import { chartIdentity } from './record-identity.js';
import { trackById } from '../tracks/registry.js';

function versionFromCapability(cap, track) {
  if (cap === null || cap === false) return null;
  if (!cap || typeof cap !== 'object') return undefined;
  if (typeof cap.version === 'string' && cap.version.length > 0) return cap.version;
  if (cap.profile && typeof cap.profile.version === 'string' && cap.profile.version.length > 0 && track?.audio?.mp3Sha256_16) {
    return `${cap.profile.version}-${track.audio.mp3Sha256_16}`;
  }
  return null;
}

/**
 * Resolve the active RE:SYNC chart version for a track id, manifest entry, or loaded track bundle.
 * Returns null when RE:SYNC is not released/enabled for the target.
 * @param {string|{id?:string,resync?:object|null|false,resyncVersion?:string,audio?:object}} idOrTrack
 * @returns {string|null}
 */
export function resyncVersion(idOrTrack) {
  if (!idOrTrack) return null;
  if (typeof idOrTrack === 'object') {
    if (idOrTrack.resync !== undefined) return versionFromCapability(idOrTrack.resync, idOrTrack);
    if (typeof idOrTrack.resyncVersion === 'string' && idOrTrack.resyncVersion.length > 0) return idOrTrack.resyncVersion;
    const id = idOrTrack.id;
    if (typeof id !== 'string' || !id) return null;
    const entry = trackById(id);
    if (entry?.resync !== undefined) return versionFromCapability(entry.resync, idOrTrack);
    if (typeof entry?.resyncVersion === 'string' && entry.resyncVersion.length > 0) return entry.resyncVersion;
    return null;
  }
  if (typeof idOrTrack === 'string') {
    const entry = trackById(idOrTrack);
    if (entry?.resync !== undefined) return versionFromCapability(entry.resync, entry);
    if (typeof entry?.resyncVersion === 'string' && entry.resyncVersion.length > 0) return entry.resyncVersion;
    return null;
  }
  return null;
}

/**
 * Compile and stamp a track bundle's RE:SYNC V2 difficulties via TrackCapability.resync
 * (`compile(track, diff)`, `build(track, diff)` / `build(diff)`, or `profile`).
 * @param {object} track
 */
export function releaseResync(track) {
  if (!track || typeof track !== 'object') return track;
  const cap = track.resync !== undefined ? track.resync : trackById(track.id)?.resync;
  if (cap === null || cap === false || cap === undefined) return track;

  if (!cap || typeof cap !== 'object') throw new Error(`RE:SYNC invalid capability: ${track.id}`);
  const expectedVersion = versionFromCapability(cap, track);
  if (!expectedVersion) throw new Error(`RE:SYNC capability missing version: ${track.id}`);
  let builder;
  if (typeof cap.compile === 'function') {
    builder = d => cap.compile(track, d);
  } else if (typeof cap.build === 'function') {
    builder = d => (cap.build.length === 1 ? cap.build(d) : cap.build(track, d));
  } else if (cap.profile && typeof cap.profile === 'object') {
    builder = d => compileResyncDifficulty(track, d, cap.profile);
  } else {
    throw new Error(`RE:SYNC capability requires compile, build, or profile: ${track.id}`);
  }
  if (!Array.isArray(track.difficulties)) throw new Error(`RE:SYNC track missing difficulties: ${track.id}`);
  const difficulties = track.difficulties.map(builder);
  if (difficulties.some(d => d?.chartVersion !== expectedVersion)) {
    throw new Error(`RE:SYNC release version mismatch: ${track.id}`);
  }
  return { ...track, difficulties: difficulties.map(d => ({ ...d, ...chartIdentity(track, d) })) };
}

