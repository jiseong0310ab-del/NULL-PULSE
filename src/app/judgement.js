// One wording for every judgement, shared by the game, the preview and the QA sheet so the
// poster HUD always reads the same event the same way.

/** ±ms → "EARLY 23ms" / "LATE 23ms" / "ON TIME"; a MISS shows its reason instead. */
export function timingDetail(event) {
  const ms = event.errorMs;
  if (ms == null) return event.reason ?? '';
  if (Math.abs(ms) < 0.5) return 'ON TIME';
  return (ms < 0 ? 'EARLY ' : 'LATE ') + Math.round(Math.abs(ms)) + 'ms';
}

/** HUD feedback record for a StageRun event (rhythm judgement, dash denial or hazard event). */
export function judgementFeedback(event, t) {
  if (event.kind === 'denied') return { kind: 'denied', word: 'CHARGING', detail: 'PHASE ' + Math.floor(event.charge * 100) + '%', t };
  if (event.kind === 'rhythm') {
    const phase = event.action === 'phase' && event.rating !== 'MISS';
    return {
      kind: 'rhythm', word: (phase ? 'BREAK ' : '') + event.rating, rating: event.rating, action: event.action,
      link: Boolean(event.link), combo: event.combo, errorMs: event.errorMs, detail: timingDetail(event), t,
    };
  }
  return { kind: event.kind, t, dash: Boolean(event.dash) };
}

/** Which SFX a rhythm judgement plays (pitched to the track's key by audio.tone). */
export const judgementTone = event =>
  event.rating === 'BAD' ? 'GOOD'
    : event.rating === 'HOLD' ? 'hold'
    : event.rating === 'RELEASE' ? 'release'
    : event.action === 'phase' && event.rating !== 'MISS' ? 'phase'
    : event.link && event.rating !== 'MISS' ? 'link'
    : event.rating;
