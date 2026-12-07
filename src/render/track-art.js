// Per-track art plug-ins. TRACK 01–03 keep their painters in src/render (posters.js,
// library-backdrop.js); a track whose manifest says `art: 'module'` ships them in its own
// src/tracks/<id>/art.js instead, so producing a track never edits these shared files:
//
//   export const ART = {
//     album(p, S, t, o)                                   required — the square cover (library card,
//                                                         stage entry, index); o = live preview state
//     backdrop(p, W, H, t, o)                             optional — library backdrop
//     result(p, W, H, t, o, scheme, rank, k, settle)      optional — result poster composition
//   };
//
// Painters draw with the shared pen API (src/render/pen.js) so the same code renders on canvas, in
// the poster tools and to SVG/PNG. Missing optional slots fall back to the shared generic painters.
import { ALBUM_ART, RESULT_ART } from './posters.js';
import { LIBRARY_BACKDROP } from './library-backdrop.js';

export const ART_SLOTS = { album: ALBUM_ART, backdrop: LIBRARY_BACKDROP, result: RESULT_ART };

/** Problems with an art module's export (empty = OK). */
export function artProblems(art) {
  const p = [];
  if (!art || typeof art !== 'object') return ['art.js must export ART = { album, … }'];
  if (typeof art.album !== 'function') p.push('ART.album(p, S, t, o) is required');
  for (const [slot, fn] of Object.entries(art)) {
    if (!(slot in ART_SLOTS)) p.push(`unknown art slot "${slot}"`);
    else if (typeof fn !== 'function') p.push(`ART.${slot} must be a function`);
  }
  return p;
}

/** Register a track's painters under its id. Returns the slots installed. */
export function installTrackArt(id, art) {
  const problems = artProblems(art);
  if (problems.length) throw new Error(`${id}: ${problems.join('; ')}`);
  const installed = [];
  for (const [slot, fn] of Object.entries(art)) { ART_SLOTS[slot][id] = fn; installed.push(slot); }
  return installed;
}

/**
 * Load and install the art modules of the given registry entries (only `art: 'module'` ones).
 * A module that fails to load is reported and that track keeps the generic painters — the art
 * never blocks the menus. Resolves to { installed: {id: slots[]}, failed: {id: message} }.
 */
export async function loadTrackArt(entries, importer = id => import(`../tracks/${id}/art.js`)) {
  const out = { installed: {}, failed: {} };
  await Promise.all(entries.filter(e => e.art === 'module').map(async e => {
    try {
      out.installed[e.id] = installTrackArt(e.id, (await importer(e.id)).ART);
    } catch (error) {
      out.failed[e.id] = String(error?.message ?? error);
      globalThis.console?.warn?.(`[track-art] ${e.id}: ${out.failed[e.id]}`);
    }
  }));
  return out;
}
