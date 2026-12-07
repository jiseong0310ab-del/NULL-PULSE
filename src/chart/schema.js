// Chart data format shared by every track.
//
// AUTHORING FORMAT (one object per event, see src/tracks/lost-signal/chart.js):
// {
//   at:    [bar, step]      bar 1-based, step = 16th inside the bar (fractions allowed: 12.5 = 32nd)
//   type:  'laser' | 'block' | 'ring' | 'clear' | 'text' | 'space' | 'pulse'
//   cue:   musical source the event is mapped to (validated against the score):
//          'kick' | 'snare' | 'arp' | 'piano' | 'bass' | 'impact' | 'tom' | 'stutter' | 'roll' | 'last-note' | 'accent' | 'none'
//   warn:  telegraph lead time in BEATS before `at` (hazards only)
//   dur:   active (lethal) time in BEATS after `at`
//   x, y:  anchor in normalised arena space (0..1, 0..1), arena = the playable rectangle
//   angles:[deg]   laser line directions in screen degrees (0 = horizontal, 90 = vertical, 45 = ↘)
//   width: laser thickness in CSS px
//   size:  block edge length as a fraction of arena width
//   move:  {dx, dy} block velocity in arena units per beat (optional, "이동 속도")
//   r0, gap, half: ring start radius (fraction of arena diagonal), gap direction (deg), gap half-angle (deg)
//   group: id shared by the parts of one composite attack
//   text, style, mode, strength: presentation-only fields for text / space / pulse events
// }
//
// RUNTIME FORMAT (compileChart): every event gains
//   id, beat, tHit, tWarn, tEnd (seconds of song time), hazard (bool)

export const HAZARD_TYPES = new Set(['laser', 'block', 'ring', 'gate', 'orb']);
export const VISUAL_TYPES = new Set(['text', 'space', 'pulse', 'clear']);
export const CUES = new Set(['kick', 'snare', 'arp', 'piano', 'bell', 'bass', 'impact', 'tom', 'stutter', 'roll', 'last-note', 'accent', 'none']);

export const DEFAULTS = {
  laser: { warn: 2, dur: 0.5, width: 10, angles: [0] },
  block: { warn: 2, dur: 0.5, size: 0.2 },
  ring: { warn: 2, dur: 2, r0: 0.6, gap: 0, half: 28, width: 7 },
  gate: { warn: 2, dur: 1, x: 0.5, y: 0.5, axis: 'x', width: 18, gap: 0.5, open: 0.35 },
  orb: { warn: 2, dur: 2, x: 0.5, y: 0.5, radius: 9, angle: 0, turn: 90, r0: 0.44, r1: 0.13 },
  text: { dur: 2, style: 'stamp' },
  space: { dur: 0 },
  pulse: { dur: 0.25, strength: 1 },
  clear: { dur: 0 },
};

export function validateEvent(e, i = -1) {
  const where = `event #${i} ${JSON.stringify(e.at)} ${e.type}`;
  if (!Array.isArray(e.at) || e.at.length !== 2) throw new Error(`${where}: at must be [bar, step]`);
  const [bar, step] = e.at;
  if (!(Number.isInteger(bar) && bar >= 1) || !(step >= 0 && step < 16)) throw new Error(`${where}: bad position`);
  if (!HAZARD_TYPES.has(e.type) && !VISUAL_TYPES.has(e.type)) throw new Error(`${where}: unknown type`);
  if (e.cue && !CUES.has(e.cue)) throw new Error(`${where}: unknown cue ${e.cue}`);
  if (HAZARD_TYPES.has(e.type)) {
    for (const k of ['x', 'y']) if (!(e[k] >= -0.2 && e[k] <= 1.2)) throw new Error(`${where}: ${k} out of range`);
    if (!(Number.isFinite(e.warn) && e.warn > 0)) throw new Error(`${where}: hazards need a positive warn`);
    if (!(Number.isFinite(e.dur) && e.dur > 0)) throw new Error(`${where}: hazards need a positive dur`);
    const positive = key => {
      if (!(Number.isFinite(e[key]) && e[key] > 0)) throw new Error(`${where}: invalid ${key}`);
    };
    if (e.type === 'laser' || e.type === 'ring' || e.type === 'gate') positive('width');
    if (e.type === 'laser') {
      if (!e.angles?.length || !e.angles.every(Number.isFinite) || !Number.isFinite(e.sweep ?? 0)) {
        throw new Error(`${where}: invalid laser angles`);
      }
      if (e.slide && ![e.slide.dx, e.slide.dy].every(Number.isFinite)) throw new Error(`${where}: invalid laser slide`);
    }
    if (e.type === 'block') {
      positive('size');
      if (e.move && ![e.move.dx, e.move.dy].every(Number.isFinite)) throw new Error(`${where}: invalid block motion`);
    }
    if (e.type === 'ring') {
      positive('r0');
      if (!Number.isFinite(e.gap) || !(e.half > 0 && e.half < 180)) throw new Error(`${where}: invalid ring gap`);
    }
    if (e.type === 'gate') {
      if (!['x', 'y'].includes(e.axis) || !(e.open > 0 && e.open < 1) ||
          (e.depth != null && !(e.depth > 0 && e.depth < 1)) ||
          ![e.gap, e.gapEnd ?? e.gap].every(x => x >= e.open / 2 && x <= 1 - e.open / 2)) {
        throw new Error(`${where}: invalid gate opening`);
      }
    }
    if (e.type === 'orb') {
      positive('radius');
      positive('r0');
      positive('r1');
      if (![e.angle, e.turn].every(Number.isFinite)) throw new Error(`${where}: invalid orb path`);
    }
    if (e.echo != null) {
      const { count, beats, decay = 0.85, dx = 0, dy = 0 } = e.echo;
      if (!Number.isInteger(count) || count < 1 || count > 6) throw new Error(`${where}: invalid echo count`);
      if (!(Number.isFinite(beats) && beats > 0)) throw new Error(`${where}: invalid echo beats`);
      if (!(Number.isFinite(decay) && decay > 0 && decay <= 1)) throw new Error(`${where}: invalid echo decay`);
      if (![dx, dy].every(Number.isFinite)) throw new Error(`${where}: invalid echo offset`);
    }
  }
  return true;
}

/** Resolve defaults and seconds, expanding AFTERIMAGE HAZARD `echo` repeats into compiled events. */
export function compileChart(events, tempo) {
  const out = [];
  let nextEchoId = events.length;
  for (let i = 0; i < events.length; i++) {
    const raw = events[i];
    const e = { ...(DEFAULTS[raw.type] || {}), ...raw };
    validateEvent(e, i);
    const beat = tempo.posToBeat(e.at[0], e.at[1]);
    const tHit = tempo.beatToSec(beat);
    const hazard = HAZARD_TYPES.has(e.type);
    const tWarn = hazard ? tempo.beatToSec(beat - e.warn) : tHit;
    const tEnd = tempo.beatToSec(beat + (e.dur || 0));
    if (hazard && e.echo) {
      const { count, beats, decay = 0.85, dx = 0, dy = 0 } = e.echo;
      const originPos = (e.at[0] - 1) * 16 + e.at[1];
      out.push({
        ...e, id: i, beat, tHit, hazard, tWarn, tEnd,
        echoIndex: 0, echoCount: count, echoBeats: beats,
      });
      for (let k = 1; k <= count; k++) {
        const b = beat + k * beats;
        const bar = Math.floor(b / 4) + 1;
        const step = +((b - (bar - 1) * 4) * 4).toFixed(4);
        const dur = Math.max(0.28, +(e.dur * (decay ** k)).toFixed(4));
        const x = +(e.x + dx * k).toFixed(4);
        const y = +(e.y + dy * k).toFixed(4);
        const hitK = tempo.beatToSec(b);
        // The first hit itself acts as the telegraph for its echoes; keep warn >= original warn
        const warnK = Math.min(tHit, tempo.beatToSec(b - e.warn));
        const ev = {
          ...e,
          id: nextEchoId++,
          at: [bar, step],
          x, y, dur,
          beat: b,
          tHit: hitK,
          tWarn: warnK,
          tEnd: tempo.beatToSec(b + dur),
          hazard: true,
          group: e.group != null ? `${e.group}.e${k}` : undefined,
          echoIndex: k,
          echoCount: count,
          echoBeats: beats,
          echoOriginId: i,
          echoOriginHit: tHit,
          echoOriginPos: originPos,
        };
        delete ev.echo;
        delete ev.phase;
        validateEvent(ev, ev.id);
        out.push(ev);
      }
    } else {
      out.push({ ...e, id: i, beat, tHit, hazard, tWarn, tEnd });
    }
  }
  out.sort((a, b) => a.tHit - b.tHit || a.id - b.id);
  return out;
}

export function chartStats(compiled) {
  const hazards = compiled.filter(e => e.hazard);
  const groups = new Set(hazards.map(e => e.group ?? `#${e.id}`));
  return { events: compiled.length, hazards: hazards.length, attacks: groups.size, last: Math.max(...compiled.map(e => e.tEnd)) };
}
