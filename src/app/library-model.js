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
  const s = record.rank === 'S' && record.rules !== 'resync-1';
  return {
    played: true,
    rank: record.rank ?? null,
    score: known(record.score),
    accuracy: known(record.accuracy),
    maxCombo: known(record.maxCombo),
    noHit: typeof record.noHit === 'boolean' ? record.noHit || record.medals?.noHit === true || s : s ? true : null,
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
  // spb() takes a beat, not seconds: with tempo changes the bar length is the one at the sample point
  // E1: the bar length is the one at the sample point (beatsInBar), 4/4 maps fall back to beatsPerBar
  const tm = track.tempo, beat = tm.secToBeat(at);
  const perBar = tm.beatsInBar ? tm.beatsInBar(tm.beatToPos(beat).bar) : (tm.beatsPerBar ?? 4);
  const barSec = tm.spb(beat) * perBar;
  const bars = Math.max(4, Math.round(want / barSec));
  return { at, bars, barSec, duration: bars * barSec };
}

// ------------------------------------------------------------------ 13+ albums: sort, filter, roster
const ACT_ORDER = ['I', 'II', 'III', 'IV', 'CODA'];
const DIFFICULTY_INDEX = { normal: 0, hard: 1, expert: 2 };

/**
 * Registry entries in a display order. `by`: 'album' (default, album number), 'bpm', 'length',
 * 'title', 'level' (the chosen difficulty's level). Ties fall back to album order; never mutates.
 */
export function sortTracks(tracks, { by = 'album', difficulty = 'normal', descending = false } = {}) {
  const level = t => t.levels?.[DIFFICULTY_INDEX[difficulty] ?? 0] ?? 0;
  const key = {
    album: t => Number(t.no), bpm: t => t.bpm, length: t => t.lengthSec, level, title: t => t.title,
  }[by];
  if (!key) throw new Error(`sortTracks: unknown key ${by}`);
  const sign = descending ? -1 : 1;
  return [...tracks].sort((a, b) => {
    const x = key(a), y = key(b);
    const c = typeof x === 'string' ? x.localeCompare(y) : x - y;
    return sign * c || Number(a.no) - Number(b.no);
  });
}

/**
 * Registry entries matching every given criterion: status ('playable' | 'production' — the latter
 * means anything not playable), act, bpm [min, max], level [min, max] on a difficulty, ground
 * ('dark' | 'paper'), text (title / genre / key, case-insensitive).
 */
export function filterTracks(tracks, { status, act, bpm, level, difficulty = 'normal', ground, text } = {}) {
  const q = text?.trim().toLowerCase();
  return tracks.filter(t =>
    (!status || (status === 'playable' ? t.status === 'playable' : t.status !== 'playable')) &&
    (!act || t.act === act) &&
    (!bpm || (t.bpm >= bpm[0] && t.bpm <= bpm[1])) &&
    (!level || ((l => l >= level[0] && l <= level[1])(t.levels?.[DIFFICULTY_INDEX[difficulty] ?? 0] ?? 0))) &&
    (!ground || (t.theme?.ground ?? 'dark') === ground) &&
    (!q || [t.title, t.genre, t.key].some(s => s?.toLowerCase().includes(q))));
}

/** Album acts in order, each with its tracks (for a grouped index). */
export function byAct(tracks) {
  return ACT_ORDER.map(act => ({ act, tracks: tracks.filter(t => t.act === act) })).filter(g => g.tracks.length);
}

/** "TR.04–13" for a contiguous run of album numbers, else "TR.04 06 09". */
export function numberSpan(entries) {
  const nos = entries.map(e => Number(e.no)).sort((a, b) => a - b);
  if (!nos.length) return '';
  const pad = n => String(n).padStart(2, '0');
  const contiguous = nos.every((n, i) => i === 0 || n === nos[i - 1] + 1);
  return contiguous && nos.length > 1 ? `TR.${pad(nos[0])}–${pad(nos.at(-1))}` : `TR.${nos.map(pad).join(' ')}`;
}

/**
 * The title poster's two roster lines, from the registry (never hard-coded track names). Up to
 * `list` playable tracks are named with their BPM; more collapse to a span and a count. The
 * production line is always a span and a count, so 10 announced tracks stay one short line.
 */
export function rosterLines(tracks, { list = 3 } = {}) {
  const { shelf, production } = libraryModel(tracks);
  const count = n => `${String(n).padStart(2, '0')} TRACK${n === 1 ? '' : 'S'}`;
  const live = shelf.length <= list
    ? shelf.map(t => `TR.${t.no} ${t.title} ${t.bpm}`).join('  /  ')
    : `${numberSpan(shelf)} · ${count(shelf.length)}`;
  return {
    playable: shelf.length ? `${live}  ·  PLAYABLE` : '',
    production: production.length ? `${numberSpan(production)} · ${count(production.length)} — IN PRODUCTION` : '',
  };
}

/** Index of the item whose centre is closest to `centre` (carousel snapping). */
export function nearest(centres, centre) {
  let best = 0, d = Infinity;
  centres.forEach((c, i) => { const e = Math.abs(c - centre); if (e < d) { d = e; best = i; } });
  return best;
}
