// TrackVisualTheme — the part of the look a track may change. Everything else (layer stack,
// NP GRID, hazard pattern, HUD layout, note graphics, motion rules) is the shared engine, so a
// new track is a theme + a presentation, never a second renderer.
//
// Colour roles
//   ink / paper   the two grounds (DARK scheme = ink ground, PAPER scheme = paper ground)
//   accent        the track's colour: HUD bands, colour fields outside the arena, note details,
//                 player mark, combo stamp, menus, album art, result poster
//   accentInk     text/figure colour on an accent field (chosen for ≥ 4.5:1 contrast)
//   hazard        lethal surface fill. HOT PINK for every track: the shared, verified pattern is
//                 hazard fill + ink 45° stripes + ink and paper double contour. A track whose
//                 accent is too close in hue to the hazard must not ship until it has a verified
//                 alternative (see validateTheme).
//
// Inside the arena the accent is only ever a deep tint (≤ DEEP alpha) or a 3–5 px detail; full
// strength accent fields stay outside the playfield (HUD bands, margins). Only hazards are a
// full-strength fill inside the arena.
import { INK, PAPER, SIGNAL } from './motifs.js';

/**
 * @typedef {object} TrackVisualTheme
 * @property {string} id
 * @property {string} name        palette name shown in docs/tools
 * @property {string} ink         dark ground
 * @property {string} paper       light ground
 * @property {string} accent      track colour
 * @property {string} accentInk   text on accent
 * @property {string} hazard      lethal fill (shared HOT PINK unless verified otherwise)
 * @property {string} [second]    optional secondary tint (e.g. AFTERLIGHT pale blue)
 * @property {'dark'|'paper'} ground   default scheme of the track
 * @property {string[]} motifs    the track's visual motifs (docs / album art brief)
 * @property {TrackUi} [ui]       how the track carries itself in the menus (MUSIC LIBRARY)
 */

/**
 * @typedef {object} TrackUi
 * @property {'fill'|'stencil'|'wire'} title   NP GRID mode of the song title
 * @property {number} aspect                  NP GRID cell aspect of the title (0.66 = condensed)
 * @property {[number, number]} cut           the title is cut into three slices at these heights (0–1)
 * @property {number} slip                    px the middle slice slips sideways (− = left)
 * @property {'fall'|'snap'|'drift'} entrance  library entrance: fall = stepped drop (collapsing
 *                                            coordinates), snap = overshooting slam (overload),
 *                                            drift = slow fade-rise (afterimage)
 */
const DEFAULT_UI = { title: 'fill', aspect: 0.72, cut: [0.55, 0.73], slip: -7, entrance: 'fall' };

export const HAZARD = SIGNAL;

/** @type {Record<string, TrackVisualTheme>} */
export const THEMES = {
  'lost-signal': {
    id: 'lost-signal', name: 'B/W + HOT PINK', ink: INK, paper: PAPER, accent: SIGNAL, accentInk: INK, hazard: HAZARD, ground: 'dark',
    motifs: ['signal arc', 'collapsing coordinate grid', 'halftone disc', 'NP GRID wordmarks'],
    ui: { title: 'fill', aspect: 0.72, cut: [0.55, 0.73], slip: -7, entrance: 'fall' },
  },
  'synaptic-error': {
    id: 'synaptic-error', name: 'B/W + ACID GREEN', ink: INK, paper: PAPER, accent: '#B6FF2E', accentInk: INK, hazard: HAZARD, ground: 'dark',
    motifs: ['neural mesh', 'firing nodes', 'Vectorheart outlines', 'overload bars', 'breakbeat slices'],
    ui: { title: 'stencil', aspect: 0.66, cut: [0.27, 0.43], slip: 12, entrance: 'snap' },
  },
  afterlight: {
    id: 'afterlight', name: 'WHITE / PALE BLUE / FADED GOLD', ink: '#101418', paper: '#F7F8F6', accent: '#C2A15E', second: '#BCD3E6', accentInk: '#101418', hazard: HAZARD, ground: 'paper',
    motifs: ['afterimage bands', 'light leaks', 'thin gold rules', 'long horizon'],
    ui: { title: 'wire', aspect: 0.72, cut: [0.6, 0.62], slip: 0, entrance: 'drift' },
  },
  // TRACK 04–13 carry their themes in their own manifests (src/tracks/<id>/manifest.js), so a track in
  // production never edits this shared file; themeOf() accepts those theme objects directly.
};

/** A theme by id, a theme object as is, or a track / registry entry's theme (LOST SIGNAL when unknown). */
export function themeOf(x) {
  if (x && typeof x === 'object') {
    if (x.accent) return x;
    if (x.theme?.accent) return x.theme;
    x = x.id;
  }
  return THEMES[x] ?? THEMES['lost-signal'];
}

// ------------------------------------------------------------------ colour checks
const rgb = hex => { const v = parseInt(hex.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const luminance = hex => { const [r, g, b] = rgb(hex).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** WCAG contrast ratio. */
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Hue in degrees (HSL). */
export function hue(hex) {
  const [r, g, b] = rgb(hex).map(c => c / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (!d) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
export const hueDistance = (a, b) => { const d = Math.abs(hue(a) - hue(b)) % 360; return Math.min(d, 360 - d); };
/** HSL saturation 0–1. Below ACHROMATIC a colour has no hue worth comparing (white, greys, black). */
export function saturation(hex) {
  const [r, g, b] = rgb(hex).map(c => c / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  return max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
}
export const ACHROMATIC = 0.1;
export const isAchromatic = hex => saturation(hex) < ACHROMATIC;

/** Minimum hue separation between a track's accent and its hazard fill (unless they are the same colour by design). */
export const MIN_HAZARD_HUE = 40;

/**
 * Problems that keep a theme from shipping (empty = OK).
 * LOST SIGNAL's accent *is* the hazard pink by design (the brand track, and AFTER THE END answers
 * it on paper); every other chromatic accent must stay clearly apart from the hazard so decoration
 * can never read as an attack. Hazards are told apart by their pattern (45° stripes + double
 * contour), never by colour alone.
 */
export function validateTheme(theme) {
  const problems = [];
  if (contrast(theme.accent, theme.accentInk) < 4.5) problems.push(`accent text contrast ${contrast(theme.accent, theme.accentInk).toFixed(2)} < 4.5`);
  if (contrast(theme.ink, theme.paper) < 12) problems.push('ground contrast too low');
  // an achromatic accent (NULL//PULSE's white) cannot be mistaken for the hazard pink by hue
  const same = theme.accent.toLowerCase() === theme.hazard.toLowerCase();
  if (!same && !isAchromatic(theme.accent) && hueDistance(theme.accent, theme.hazard) < MIN_HAZARD_HUE) problems.push(`accent hue only ${hueDistance(theme.accent, theme.hazard).toFixed(0)}° from hazard`);
  // the hazard must stand out from both grounds
  if (contrast(theme.hazard, theme.ink) < 3 || contrast(theme.hazard, theme.paper) < 3) problems.push('hazard contrast against a ground < 3');
  return problems;
}

/** Minimum accent hue separation between two tracks on the same ground (both accents chromatic). */
export const MIN_TRACK_HUE = 20;
/** Can two themes be told apart at a glance? (different ground, an achromatic accent, or ≥ MIN_TRACK_HUE apart) */
export function distinctThemes(a, b) {
  if ((a.ground ?? 'dark') !== (b.ground ?? 'dark')) return true;
  if (a.accent.toLowerCase() === b.accent.toLowerCase()) return false;
  if (isAchromatic(a.accent) || isAchromatic(b.accent)) return true;
  return hueDistance(a.accent, b.accent) >= MIN_TRACK_HUE;
}

/** Menu presentation of a theme (defaults for tracks that do not define one). */
export const uiOf = theme => ({ ...DEFAULT_UI, ...theme?.ui });

/** CSS custom properties for the menus. */
export const themeCss = theme => {
  const ui = uiOf(theme);
  return { '--accent': theme.accent, '--accent-ink': theme.accentInk,
    '--cut-a': `${ui.cut[0] * 100}%`, '--cut-b': `${ui.cut[1] * 100}%`, '--slip': `${ui.slip}px` };
};
