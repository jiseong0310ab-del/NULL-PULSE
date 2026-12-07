const WHITE = '#FFFFFF';
const RED = '#FF1E56';

// The geometry dissolves and re-forms around the song's four-note motif.
// All transforms here affect the backdrop. Hazards use untransformed CSS px.
export const presentation = {
  invertAt: [43, 6],
  draw(ctx, rect, t, s, beat, space, effects) {
    if (!s.game || !space || space.mode === 'void') return;
    const section = s.track.sections.find(part => t >= part.start && t < part.end);
    if (!section) return;
    const { id, start, end } = section;
    const phase = (t - start) / (end - start);
    const strength = effects.reduce((pulse, e) => {
      if (e.type !== 'pulse' || t < e.tHit) return pulse;
      return Math.max(pulse, e.strength * Math.max(0, 1 - (t - e.tHit) * 4));
    }, 0);
    const heavy = id === 'drop' || id === 'final';
    const quiet = id === 'intro' || id === 'breakdown';
    const span = Math.min(rect.w, rect.h);
    const rings = s.low ? 3 : heavy ? 8 : 4;
    const rise = id === 'intro' ? Math.min(1, phase * 5) : id === 'outro' ? 1 - phase : 1;
    const push = s.reduced ? 0 : (1 - beat.phase) ** 3;
    ctx.save();
    ctx.translate(rect.l + rect.w / 2, rect.t + rect.h * 0.46);
    for (let i = 0; i < rings; i++) {
      const r = span * (0.12 + i * 0.056) * (1 - push * 0.04 * (i + 1) / rings);
      const split = heavy && !s.reduced ? (s.bass * 12 + strength * 4 + 6 * push) : 0;
      if (!s.reduced) ctx.rotate((id === 'final' ? 0.09 : 0.025) * (i + 1));
      ctx.strokeStyle = heavy && i % 3 === 0 ? RED : WHITE;
      ctx.globalAlpha = rise * ((quiet ? 0.055 : 0.11) + strength * 0.14 + (s.bass ?? 0) * 0.04);
      ctx.beginPath();
      ctx.moveTo(-r - split, -r); ctx.lineTo(-split, -r);
      ctx.lineTo(r - split, 0); ctx.lineTo(-split, r);
      ctx.moveTo(r + split, r); ctx.lineTo(split, r);
      ctx.lineTo(-r + split, 0); ctx.lineTo(split, -r);
      ctx.stroke();
    }
    ctx.restore();
  },
};
