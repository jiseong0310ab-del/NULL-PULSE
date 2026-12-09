// 9. Track Asset Lifecycle & Bounded Mobile Memory Manager (Layer 1 — UNIVERSAL CORE).
// Replaces arbitrary small-asset bans with explicit telemetry and bounded LRU eviction so
// high-craft audio/visual assets load reliably without mobile browser OOM crashes.
import { ASSET_STATES } from './contracts.js';

export const DEFAULT_MOBILE_WARN_BYTES = 48 * 1024 * 1024;
export const DEFAULT_MOBILE_MAX_BYTES = 128 * 1024 * 1024;

export class AssetLifecycleManager {
  constructor({
    warnBytes = DEFAULT_MOBILE_WARN_BYTES,
    maxBytes = DEFAULT_MOBILE_MAX_BYTES,
    now = () => Date.now(),
    onEvict = null,
  } = {}) {
    this.warnBytes = warnBytes;
    this.maxBytes = maxBytes;
    this.now = now;
    this.onEvict = onEvict;
    this.assets = new Map();
  }

  /** Register or update an asset descriptor in IDLE state. */
  register(id, { kind = 'art', bytes = 0, trackId = null } = {}) {
    const existing = this.assets.get(id);
    if (existing) {
      existing.kind = kind;
      if (bytes > 0) existing.bytes = bytes;
      if (trackId !== null) existing.trackId = trackId;
      return existing;
    }
    const entry = {
      id,
      kind,
      trackId,
      bytes: Math.max(0, Number(bytes) || 0),
      state: ASSET_STATES.IDLE,
      refs: 0,
      lastUsedAt: this.now(),
      error: null,
      resource: null,
    };
    this.assets.set(id, entry);
    return entry;
  }

  markLoading(id, meta = {}) {
    const entry = this.register(id, meta);
    entry.state = ASSET_STATES.LOADING;
    entry.error = null;
    entry.lastUsedAt = this.now();
    return entry;
  }

  markReady(id, resource = null, { bytes = null, kind, trackId } = {}) {
    const entry = this.register(id, { kind, trackId, bytes: bytes ?? 0 });
    entry.state = ASSET_STATES.READY;
    entry.resource = resource;
    entry.error = null;
    if (bytes != null && Number.isFinite(bytes)) entry.bytes = Math.max(0, bytes);
    entry.lastUsedAt = this.now();
    if (this.residentBytes() > this.maxBytes) this.evictLRU(this.maxBytes);
    return entry;
  }

  markError(id, error) {
    const entry = this.register(id);
    entry.state = ASSET_STATES.ERROR;
    entry.error = String(error?.message ?? error ?? 'load error');
    entry.resource = null;
    return entry;
  }

  retain(id) {
    const entry = this.assets.get(id);
    if (!entry) return false;
    entry.refs++;
    entry.lastUsedAt = this.now();
    return true;
  }

  release(id) {
    const entry = this.assets.get(id);
    if (!entry) return false;
    entry.refs = Math.max(0, entry.refs - 1);
    entry.lastUsedAt = this.now();
    return true;
  }

  touch(id) {
    const entry = this.assets.get(id);
    if (!entry) return false;
    entry.lastUsedAt = this.now();
    return true;
  }

  get(id) {
    const entry = this.assets.get(id);
    if (entry && entry.state === ASSET_STATES.READY) entry.lastUsedAt = this.now();
    return entry ?? null;
  }

  residentBytes() {
    let total = 0;
    for (const entry of this.assets.values()) {
      if (entry.state === ASSET_STATES.READY || entry.state === ASSET_STATES.LOADING) total += entry.bytes;
    }
    return total;
  }

  /** Evict unreferenced READY assets (LRU) until residentBytes <= targetBytes. */
  evictLRU(targetBytes = this.maxBytes) {
    const candidates = [...this.assets.values()]
      .filter(e => e.state === ASSET_STATES.READY && e.refs === 0)
      .sort((a, b) => a.lastUsedAt - b.lastUsedAt);
    const evicted = [];
    for (const entry of candidates) {
      if (this.residentBytes() <= targetBytes) break;
      const oldResource = entry.resource;
      entry.state = ASSET_STATES.EVICTED;
      entry.resource = null;
      evicted.push(entry.id);
      if (this.onEvict) {
        try { this.onEvict(entry.id, oldResource, entry); } catch { /* cleanup failure isolated */ }
      }
    }
    return evicted;
  }

  stats() {
    let ready = 0;
    let loading = 0;
    let errored = 0;
    let evicted = 0;
    for (const e of this.assets.values()) {
      if (e.state === ASSET_STATES.READY) ready++;
      else if (e.state === ASSET_STATES.LOADING) loading++;
      else if (e.state === ASSET_STATES.ERROR) errored++;
      else if (e.state === ASSET_STATES.EVICTED) evicted++;
    }
    const residentBytes = this.residentBytes();
    return {
      total: this.assets.size,
      ready,
      loading,
      errored,
      evicted,
      residentBytes,
      warnExceeded: residentBytes > this.warnBytes,
      maxBytes: this.maxBytes,
    };
  }
}
