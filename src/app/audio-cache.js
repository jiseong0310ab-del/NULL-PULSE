// Decoded-audio cache with a memory budget (pure: no Web Audio here, testable in node).
//
// A decoded track costs fileSec × sampleRate × channels × 4 bytes (Float32 PCM): AFTERLIGHT is ~39 MB
// at 44.1 kHz, a 2:52 track ~61 MB. With 13 albums a count limit no longer bounds memory, so the
// cache keeps the most recently used tracks while their estimated total stays within the budget, and
// always keeps the newest one (the track the player is looking at) even if it alone exceeds it.
// Evicted entries are handed to `onEvict` (GameAudio aborts their in-flight download).

export const AUDIO_BUDGET = { normal: 160 * 2 ** 20, low: 72 * 2 ** 20 };

/** Estimated bytes of a decoded track (Float32 PCM at the context's sample rate). */
export function decodedBytes(audio, sampleRate = audio?.sampleRate ?? 44100) {
  const sec = audio?.fileSec ?? audio?.songSec ?? 0;
  return Math.ceil(sec * sampleRate * (audio?.channels ?? 2) * 4);
}

export class AudioCache {
  /** @param {{budget: () => number, maxEntries?: number, onEvict?: (id: string, value: any) => void}} o */
  constructor({ budget, maxEntries = 4, onEvict = () => {} }) {
    this.budget = budget;
    this.maxEntries = maxEntries;
    this.onEvict = onEvict;
    this.map = new Map(); // id → { value, bytes }, least recently used first
  }

  get size() { return this.map.size; }
  get bytes() { let n = 0; for (const e of this.map.values()) n += e.bytes; return n; }
  has(id) { return this.map.has(id); }
  ids() { return [...this.map.keys()]; }

  /** The cached value (and mark it most recently used), or undefined. */
  get(id) {
    const e = this.map.get(id);
    if (!e) return undefined;
    this.map.delete(id);
    this.map.set(id, e);
    return e.value;
  }

  /** Insert as most recently used, then evict the least recently used entries over budget. */
  put(id, value, bytes) {
    this.map.delete(id);
    this.map.set(id, { value, bytes });
    this.trim();
    return value;
  }

  /** Remove without calling onEvict (e.g. a failed download removing itself). */
  delete(id, value) {
    if (value !== undefined && this.map.get(id)?.value !== value) return false;
    return this.map.delete(id);
  }

  /** Evict LRU entries until within budget and maxEntries; the newest entry always stays. */
  trim() {
    const limit = this.budget();
    while (this.map.size > 1 && (this.map.size > this.maxEntries || this.bytes > limit)) {
      const [id, e] = this.map.entries().next().value;
      this.map.delete(id);
      this.onEvict(id, e.value);
    }
  }
}
