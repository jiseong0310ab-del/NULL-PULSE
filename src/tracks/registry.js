// The album: 13 tracks in fixed order (docs/ALBUM_MASTER_PLAN.md). Each track owns its metadata in
// src/tracks/<id>/manifest.js; this file only lists them. A track is listed in song select only when
// its manifest status is 'playable', which requires the P4 gate (npm run track:gate -- <id>):
// composed score + rendered audio + audio-meta, three independent charts that pass validation, a
// presentation, art and a TrackVisualTheme that passes validateTheme. Everything else is IN PRODUCTION
// and is never loadable.
//
// Adding a track never edits another track's files: its manifest line below already exists, and its
// status changes in its own manifest. Ids never change — records are keyed by them.
import { MANIFEST as LOST_SIGNAL } from './lost-signal/manifest.js';
import { MANIFEST as SYNAPTIC_ERROR } from './synaptic-error/manifest.js';
import { MANIFEST as AFTERLIGHT } from './afterlight/manifest.js';
import { MANIFEST as ZERO_DIVISION } from './zero-division/manifest.js';
import { MANIFEST as FALSE_MEMORY } from './false-memory/manifest.js';
import { MANIFEST as GRAVITY_WELL } from './gravity-well/manifest.js';
import { MANIFEST as CHROMATIC_VEIL } from './chromatic-veil/manifest.js';
import { MANIFEST as PARADOX } from './paradox/manifest.js';
import { MANIFEST as SILENT_BLUE } from './silent-blue/manifest.js';
import { MANIFEST as GOD_COMPLEX } from './god-complex/manifest.js';
import { MANIFEST as EVENT_HORIZON } from './event-horizon/manifest.js';
import { MANIFEST as NULL_PULSE } from './null-pulse/manifest.js';
import { MANIFEST as AFTER_THE_END } from './after-the-end/manifest.js';
import { manifestProblems } from './manifest-schema.js';

export const MANIFESTS = [
  LOST_SIGNAL, SYNAPTIC_ERROR, AFTERLIGHT,
  ZERO_DIVISION, FALSE_MEMORY, GRAVITY_WELL,
  CHROMATIC_VEIL, PARADOX, SILENT_BLUE,
  GOD_COMPLEX, EVENT_HORIZON, NULL_PULSE,
  AFTER_THE_END,
];

/**
 * Registry entry for a manifest. Only a well-formed 'playable' manifest gets a loader; a manifest
 * that claims 'playable' but fails its schema is demoted to 'production' (with a console warning)
 * so an unfinished track can never appear as playable. The tests require that no committed
 * manifest is demoted.
 */
export function entryOf(manifest, importer = id => import(`./${id}/track.js`)) {
  const problems = manifestProblems(manifest);
  const playable = manifest.status === 'playable' && problems.length === 0;
  if (manifest.status === 'playable' && !playable) {
    globalThis.console?.warn?.(`[registry] ${manifest.id} is not playable: ${problems.join('; ')}`);
  }
  const entry = { ...manifest, status: playable ? 'playable' : manifest.status === 'playable' ? 'production' : manifest.status };
  if (playable) entry.load = () => importer(manifest.id).then(m => m.TRACK);
  return Object.freeze(entry);
}

export const TRACKS = MANIFESTS.map(m => entryOf(m));

export const trackById = id => TRACKS.find(t => t.id === id);
