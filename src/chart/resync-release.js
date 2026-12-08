// Capability-driven RE:SYNC release resolution (RF-ADR-09).
// Resolves TrackCapability.resync ({ version, compile?, build?, profile? }) on the track or
// registry entry first, keeping temporary Wave 1 fallback for lost-signal and afterlight until
// their track bundles attach `.resync`.
import { lostSignalV2, RESYNC_CHART_VERSION } from '../tracks/lost-signal/resync.js';
import { compileResyncDifficulty } from './resync-adapter.js';
import { PROFILES } from './resync-profiles.js';
import { chartIdentity } from './record-identity.js';
import { AUDIO_META as AFTERLIGHT_AUDIO } from '../tracks/afterlight/audio-meta.js';
import { trackById } from '../tracks/registry.js';

const LEGACY_VERSIONS = Object.freeze({
  'lost-signal': RESYNC_CHART_VERSION,
  afterlight: `${PROFILES.afterlight.version}-${AFTERLIGHT_AUDIO.mp3Sha256_16}`,
});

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
    return Object.hasOwn(LEGACY_VERSIONS, id) ? LEGACY_VERSIONS[id] : null;
  }
  if (typeof idOrTrack === 'string') {
    const entry = trackById(idOrTrack);
    if (entry?.resync !== undefined) return versionFromCapability(entry.resync, entry);
    if (typeof entry?.resyncVersion === 'string' && entry.resyncVersion.length > 0) return entry.resyncVersion;
    return Object.hasOwn(LEGACY_VERSIONS, idOrTrack) ? LEGACY_VERSIONS[idOrTrack] : null;
  }
  return null;
}

/**
 * Compile and stamp a track bundle's RE:SYNC V2 difficulties if RE:SYNC capability is present
 * (via `track.resync`, registry entry `.resync`, or Wave 1 legacy allowlist).
 * Supports `track.resync.compile(track, diff)`, `track.resync.build(track, diff)` (or 1-arg `build(diff)`),
 * or `track.resync.profile` via `compileResyncDifficulty`.
 * @param {object} track
 */
export function releaseResync(track) {
  if (!track || typeof track !== 'object') return track;
  const cap = track.resync !== undefined ? track.resync : trackById(track.id)?.resync;
  if (cap === null || cap === false) return track;

  if (cap !== undefined) {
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

  // Wave 1 temporary fallback for tracks whose track.js has not yet attached `.resync`.
  const version = resyncVersion(track);
  if (!version) return track;
  const builder = track.id === 'lost-signal'
    ? d => lostSignalV2(d)
    : PROFILES[track.id]
      ? d => compileResyncDifficulty(track, d, PROFILES[track.id])
      : null;
  if (!builder) return track;
  const difficulties = track.difficulties.map(builder);
  if (difficulties.some(d => d?.chartVersion !== version)) {
    throw new Error(`RE:SYNC release version mismatch: ${track.id}`);
  }
  return { ...track, difficulties: difficulties.map(d => ({ ...d, ...chartIdentity(track, d) })) };
}

