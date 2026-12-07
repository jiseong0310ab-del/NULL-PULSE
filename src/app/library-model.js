// MUSIC LIBRARY — pure data for the song-select screen (no DOM, testable in node).
//
// * shelf / production: what can be played now vs. what is only announced (never shown as playable)
// * recordSummary: what the record store actually knows — fields a record predates stay null, so the
//   screen shows "—" instead of inventing a past result
// * previewWindow: the preview loop, snapped to whole bars so every loop seam lands on a downbeat

/** Split the roadmap into the playable shelf and the IN PRODUCTION list. */
export function libraryModel(tracks) {
  const shelf = tracks.filter(t => t.status === 'playable');
  const production = tracks.filter(t => t.status !== 'playable');
  return { shelf, production, total: tracks.length, playable: shelf.length, countLabel: String(shelf.length).padStart(2, '0') };
}

/** mm:ss.s for a length in seconds. */
export function duration(sec) {
  if (!Number.isFinite(sec)) return '—';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

/**
 * Display state of one difficulty's record. `record` is records.get(); `legacy` is records.legacy().
 * Unknown values are null (the record was written before the field existed); nothing is derived
 * except what the rules imply — an S rank requires a no-hit clear, so S ⇒ noHit and cleared.
 */
export function recordSummary(record, legacy = null) {
  if (!record) return { played: false, rank: null, score: null, accuracy: null, maxCombo: null, noHit: null, cleared: null, legacy: legacy ? { rank: legacy.rank, score: Number(legacy.score) } : null };
  const known = v => (Number.isFinite(v) ? v : null);
  const s = record.rank === 'S';
  return {
    played: true,
    rank: record.rank ?? null,
    score: known(record.score),
    accuracy: known(record.accuracy),
    maxCombo: known(record.maxCombo),
    noHit: typeof record.noHit === 'boolean' ? record.noHit || s : s ? true : null,
    cleared: typeof record.cleared === 'boolean' ? record.cleared || s : s ? true : null,
    legacy: legacy ? { rank: legacy.rank, score: Number(legacy.score) } : null,
  };
}

/** Level meter cells: the brand's 14-level ceiling, filled up to the chart's level. */
export const LEVEL_CEILING = 14;
export function levelCells(level, ceiling = LEVEL_CEILING) {
  return Array.from({ length: ceiling }, (_, i) => i < level);
}

/**
 * The preview loop for a track bundle: starts at track.sample.at, lasts a whole number of bars
 * closest to track.sample.duration (at least 4). Returns song-time seconds.
 */
export function previewWindow(track) {
  const at = track.sample?.at ?? 0, want = track.sample?.duration ?? 12;
  const barSec = track.tempo.spb(at) * (track.tempo.beatsPerBar ?? 4);
  const bars = Math.max(4, Math.round(want / barSec));
  return { at, bars, barSec, duration: bars * barSec };
}

/** Index of the item whose centre is closest to `centre` (carousel snapping). */
export function nearest(centres, centre) {
  let best = 0, d = Infinity;
  centres.forEach((c, i) => { const e = Math.abs(c - centre); if (e < d) { d = e; best = i; } });
  return best;
}
