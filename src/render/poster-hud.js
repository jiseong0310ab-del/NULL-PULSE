// HUD as poster. Numbers are set in NP GRID (tabular), labels in NP Mono, and the two HUD
// bands follow the scene: ink or paper ground, or a full SIGNAL band when the composition
// spends its pink outside the playfield. Information always keeps its own contrast.
//
//   top band     progress rail · system line · SYNC_SCORE · CHAIN
//   bottom band  INTEGRITY blocks · bar/beat cells · PHASE bar · cropped section word
//   field        count-in numeral · judgement tag attached to the player
//
// The top-right 54×54 px stays empty for the DOM pause button.
import * as M from './motifs.js';
import * as T from './lettering.js';
import { contrast } from './theme.js';

/** '7/8' for 3.5 beats, '5/8' for 2.5, '3/4' for 3 — the HUD's time-signature label (E1). */
export const meterLabel = beats => (Number.isInteger(beats) ? `${beats}/4` : `${Math.round(beats * 2)}/8`);

const { INK, PAPER, clamp, ease, hash } = M;
const JUDGE = { just: 'JUST', good: 'SYNC', hit: 'HIT', graze: 'GRAZE' };
const PAUSE_ZONE = 58;

/** Tabular NP GRID digits: every character gets a 3-column cell. */
function digits(ctx, str, x, y, size, o = {}) {
  const { cw } = T.cells(size, o.aspect ?? 0.72), track = cw * 0.5, adv = cw * 3 + track;
  let px = o.align === 'right' ? x - adv * str.length + track : x;
  [...str].forEach((ch, i) => {
    const w = T.glyph(ch).w * cw;
    const style = typeof o.style === 'function' ? o.style(i, ch) : o;
    T.draw(ctx, ch, px + (cw * 3 - w) / 2, y, { size, aspect: o.aspect ?? 0.72, ...style });
    px += adv;
  });
  return adv * str.length - track;
}

export function drawHUD(r, t, s, st) {
  const { ctx, W, H, rect } = r, hud = s.hud, tr = s.track, memo = r.memo, motion = st.motion;
  const top = rect.t, foot = H - rect.b, d = st.d, sec = st.section, sch = st.scheme;
  const topBand = st.band?.top, botBand = st.band?.bottom;
  const ACC = st.accent ?? M.SIGNAL, onAcc = s.track.theme?.accentInk ?? INK;
  // Never draw low-contrast accent text on paper (e.g. gold on #F7F8F6 = 2.30:1 < 3:1)
  const accWeak = contrast(ACC, sch.bg) < 3;
  const accText = accWeak ? sch.fg : ACC;
  const tf = topBand ? onAcc : sch.fg, bf = botBand ? onAcc : sch.fg; // text colour per band
  ctx.save();

  // ---------------------------------------------------------------- band grounds
  if (topBand) { ctx.fillStyle = topBand; ctx.fillRect(0, 0, W, top - 3); }
  if (botBand) { ctx.fillStyle = botBand; ctx.fillRect(0, rect.b + 3, W, foot - 3); }

  // ---------------------------------------------------------------- progress rail
  const end = tr.endAt ?? tr.clearAt, pos = clamp(t / end, 0, 1);
  ctx.fillStyle = tf;
  ctx.globalAlpha = 0.25; ctx.fillRect(0, 2, W, 1);
  ctx.globalAlpha = 1; ctx.fillRect(0, 1, Math.round(W * pos), 3);
  for (const x of tr.sections) { ctx.globalAlpha = 0.75; ctx.fillRect(Math.round(x.start / end * W), 0, 1, 8); }
  ctx.globalAlpha = 1; ctx.fillStyle = topBand ? onAcc : ACC; ctx.fillRect(Math.round(W * pos) - 1, 0, 3, 10);

  // ---------------------------------------------------------------- system line
  const mode = hud?.mode === 'practice' ? `PRACTICE / ${sec?.name ?? '-'}` : hud?.difficulty ?? 'PREVIEW';
  M.micro(ctx, `NULL//PULSE  TR.${tr.no} ${tr.title}  ${mode}`, 12, 20, { size: 8, alpha: 0.75, color: tf, weight: 700 });
  const odd = (d.beats ?? 4) !== 4; // E1: an odd bar shows its time signature
  const bar = t < 0 ? 'SYNC' : `BAR ${String(d.bar).padStart(2, '0')}.${d.beat}${odd ? ` ${meterLabel(d.beats)}` : ''}`;
  M.micro(ctx, bar, W - PAUSE_ZONE, 20, { size: 8, align: 'right', alpha: 0.75, color: tf, weight: 700 });

  const size = clamp(top * 0.44, 18, 38), y0 = top - 12 - size;
  if (hud) {
    // ---------------------------------------------------------------- SYNC_SCORE
    if (hud.score !== memo.score) { memo.scoreT = memo.score == null ? -Infinity : t; memo.score = hud.score; }
    const str = String(hud.score).padStart(6, '0'), zeros = Math.min(5, str.match(/^0*/)[0].length);
    const age = t - memo.scoreT, kick = motion && age < 0.22 ? 1 - age / 0.22 : 0;
    // accuracy is the number a player steers by: one decimal, full contrast, next to its label
    M.micro(ctx, 'SYNC_SCORE', 12, y0 - 5, { size: 7, alpha: 0.6, color: tf });
    M.micro(ctx, hud.accuracy == null ? 'ACC —' : `ACC ${(hud.accuracy * 100).toFixed(1)}%`, 70, y0 - 4, { size: 10, alpha: 1, color: tf, weight: 800 });
    digits(ctx, str, 12, y0, size, {
      style: i => (i < zeros ? { mode: 'wire', color: tf, alpha: 0.3, lineWidth: 1 }
        : { color: tf, part: kick ? (gi, pi, p) => ({ dx: p.row < 2.5 ? -3 * kick : 3 * kick }) : null }),
    });

    // ---------------------------------------------------------------- CHAIN
    if (hud.combo !== memo.combo) { memo.comboPrev = memo.combo ?? 0; memo.combo = hud.combo; memo.comboT = memo.comboPrev === 0 && hud.combo === 0 ? -Infinity : t; }
    const cAge = t - memo.comboT, hot = hud.combo > 1, broke = hud.combo === 0 && memo.comboPrev > 1 && cAge < 0.45;
    const cx = W - PAUSE_ZONE, chainColor = topBand ? onAcc : accText;
    const pop = motion && cAge < 0.16 && !broke ? 1 - cAge / 0.16 : 0;
    const chainWord = `×${hud.combo}`;
    if (accWeak && !topBand && hot) {
      const cw = T.measure(chainWord, size);
      ctx.globalAlpha = 0.85; ctx.fillStyle = ACC; ctx.fillRect(cx - cw, y0 + size + 2, cw, 3);
      ctx.globalAlpha = 1;
    }
    T.draw(ctx, chainWord, cx, y0, {
      size, align: 'right', color: hot || broke ? chainColor : tf, alpha: hot ? 1 : broke ? 1 - cAge / 0.45 : 0.4,
      mode: broke ? 'stencil' : 'fill',
      part: pop || broke ? (gi, pi, p) => ({ dy: pop ? (p.row < 2.5 ? -5 : 5) * pop : (hash(gi, pi) - 0.5) * 30 * cAge }) : null,
    });
    const f = hud.feedback, fAge = f ? t - f.t : Infinity;
    if (f && f.kind !== 'rhythm' && fAge >= 0 && fAge < 0.5) {
      const word = f.word ?? (f.kind === 'graze' && f.dash ? 'PIERCE' : JUDGE[f.kind] ?? f.kind.toUpperCase());
      M.micro(ctx, f.detail ?? word, cx, y0 - 5, { size: 9, weight: 800, align: 'right', color: f.kind === 'just' || f.kind === 'hit' ? chainColor : tf, alpha: 1 });
    } else M.micro(ctx, hud.combo > 1 ? 'CHAIN' : 'CHAIN / -', cx, y0 - 5, { size: 7, align: 'right', alpha: 0.6, color: tf });
  } else {
    T.draw(ctx, tr.title, 12, y0, { size: size * 0.9, color: tf });
    M.micro(ctx, `${tr.bpm} BPM / ${tr.key ?? ''}`, W - 12, y0 + size, { size: 8, align: 'right', alpha: 0.7, color: tf });
  }

  // ---------------------------------------------------------------- bottom band
  ctx.globalAlpha = 1;
  if (sec) {
    const big = foot * 1.25, age = t - sec.start, dx = motion ? -40 * (1 - ease(age / 0.35)) : 0;
    T.draw(ctx, sec.name, 8 + dx, H - big * 0.62, { size: big, aspect: 0.62, color: bf, alpha: botBand ? 0.22 : 0.13 });
  }
  const fy = rect.b + 17;
  if (hud) {
    // INTEGRITY — pixel blocks; a lost block shatters
    const n = hud.integrityMax ?? 4, alive = hud.integrity ?? n, b = clamp(foot * 0.22, 10, 14);
    if (alive !== memo.hp) { if (memo.hp != null && alive < memo.hp) { memo.hpT = t; memo.lost = alive; } memo.hp = alive; }
    M.micro(ctx, `INTEGRITY ${String(alive).padStart(2, '0')}/${String(n).padStart(2, '0')}`, 12, fy, { size: 7, alpha: 0.75, color: bf, weight: 700 });
    for (let i = 0; i < n; i++) {
      const x = 12 + i * (b + 5), y = fy + 6;
      ctx.globalAlpha = 1;
      if (i < alive) { ctx.fillStyle = bf; ctx.fillRect(x, y, b, b); }
      else {
        ctx.strokeStyle = bf; ctx.globalAlpha = 0.45; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, b - 1, b - 1);
        ctx.globalAlpha = 1; ctx.strokeStyle = botBand ? onAcc : (accWeak ? r.hazard ?? M.SIGNAL : ACC); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 2, y + b - 2); ctx.lineTo(x + b - 2, y + 2); ctx.stroke();
      }
    }
    const hAge = t - (memo.hpT ?? -Infinity);
    if (motion && hAge >= 0 && hAge < 0.4) {
      const x = 12 + memo.lost * (b + 5) + b / 2, y = fy + 6 + b / 2;
      for (let i = 0; i < 9; i++) {
        const a = hash(i, 3) * M.TAU, v = 30 + hash(i, 5) * 70;
        ctx.globalAlpha = 1 - hAge / 0.4; ctx.fillStyle = i % 3 ? bf : ACC;
        ctx.fillRect(Math.round(x + Math.cos(a) * v * hAge), Math.round(y + Math.sin(a) * v * hAge - 30 * hAge), 3, 3);
      }
    }
    // PHASE — diagonal cut bar
    ctx.globalAlpha = 1;
    const ratio = clamp(hud.dash ?? 1, 0, 1), ready = ratio >= 1, w = clamp(W * 0.22, 64, 96), h = 9;
    const px = W - 12 - w - h, py = fy + 8;
    M.micro(ctx, ready ? 'PHASE  READY' : `PHASE  ${String(Math.floor(ratio * 100)).padStart(2, '0')}%`, W - 12, fy, { size: 7, align: 'right', alpha: ready ? 0.95 : 0.7, color: bf, weight: 700 });
    M.slashBar(ctx, px, py, w, h, { fill: null, stroke: bf, alpha: 0.5 });
    M.slashBar(ctx, px, py, w * ratio, h, { fill: ready ? bf : M.texture(ctx, '/', bf, 4, 1), alpha: ready ? 1 : 0.9 });
    if (ready) { ctx.globalAlpha = 1; ctx.fillStyle = botBand ? onAcc : ACC; ctx.fillRect(px + w + h + 3, py, 3, h); }
  }

  // bar / beat cells (centre)
  ctx.globalAlpha = 1;
  const cw = 14, gap = 4, x0 = W / 2 - (cw * 4 + gap * 3) / 2, cy = fy + 8;
  M.micro(ctx, sec ? `${sec.name}  ${String(Math.max(1, d.bar)).padStart(2, '0')}` : t < 0 ? 'COUNT' : 'END', W / 2, fy, { size: 7, align: 'center', alpha: 0.75, color: bf, weight: 700 });
  // A 7/8 bar has three and a half cells, 5/8 two and a half: the cells are the bar's real length.
  const span = t >= 0 ? d.beats ?? 4 : 4;
  for (let i = 0; i < 4; i++) {
    const on = t >= 0 && i === d.beat - 1, x = x0 + i * (cw + gap), c = Math.round(cw * clamp(span - i, 0, 1));
    if (c <= 0) continue;
    ctx.globalAlpha = on ? 1 : 0.45; ctx.fillStyle = on && i === 0 && !botBand ? ACC : bf; ctx.strokeStyle = bf; ctx.lineWidth = 1;
    if (on) {
      ctx.fillRect(x, cy, c, 7);
      if (i === 0 && !botBand && accWeak) ctx.strokeRect(x + 0.5, cy + 0.5, c - 1, 6);
    } else ctx.strokeRect(x + 0.5, cy + 0.5, c - 1, 6);
  }
  ctx.fillStyle = bf;
  for (let i = 0; i < 16; i++) {
    const on = t >= 0 && i === d.step, x = x0 + i * ((cw * 4 + gap * 3) / 16);
    ctx.globalAlpha = on ? 1 : 0.3; ctx.fillRect(Math.round(x), cy + 11, 1, on ? 6 : i % 4 ? 2 : 4);
  }

  // ---------------------------------------------------------------- count-in numeral
  ctx.globalAlpha = 1;
  if (hud?.count) {
    const n = String(hud.count), big = rect.h * 0.46, bfb = tr.tempo.secToBeat(t), ph = bfb - Math.floor(bfb);
    const cx = W / 2, yy = st.cy - big / 2, k = motion ? 1 - ease(ph / 0.25) : 0;
    M.micro(ctx, `SYNC IN ${n} / ${tr.bpm} BPM`, cx, yy - 12, { align: 'center', size: 8, alpha: 0.85, color: sch.fg });
    T.draw(ctx, n, cx + 12, yy + 10, { size: big, align: 'center', color: ACC, alpha: 0.55 });
    T.draw(ctx, n, cx, yy, { size: big, align: 'center', color: sch.fg,
      part: k ? (gi, pi, p) => ({ dx: (p.col - 1) * 16 * k, dy: (p.row - 2) * 12 * k }) : null });
    T.draw(ctx, n, cx, yy, { size: big, align: 'center', color: sch.bg, mode: 'wire', lineWidth: 2, alpha: k ? 0 : 0.9 });
  }

  // ---------------------------------------------------------------- dash charge at the player
  // the bottom PHASE bar sits under the thumbs; the same charge is drawn as a thin arc around the
  // player while it refills, and a short ring marks the moment it is ready again
  const pl = s.player;
  if (hud && pl && t >= 0) {
    const ratio = clamp(hud.dash ?? 1, 0, 1), R = 21;
    if (ratio < 1) memo.charging = true;
    else if (memo.charging) { memo.charging = false; memo.readyT = t; }
    ctx.save(); ctx.lineCap = 'butt';
    if (ratio < 1) {
      ctx.globalAlpha = 0.28; ctx.strokeStyle = sch.fg; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pl.x, pl.y, R, 0, M.TAU); ctx.stroke();
      ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(pl.x, pl.y, R, -Math.PI / 2, -Math.PI / 2 + ratio * M.TAU); ctx.stroke();
    }
    const rAge = t - (memo.readyT ?? -Infinity);
    if (motion && rAge >= 0 && rAge < 0.25) {
      ctx.globalAlpha = 1 - rAge / 0.25; ctx.strokeStyle = accText; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pl.x, pl.y, R + rAge * 24, 0, M.TAU); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- judgement tag on the player
  // (rhythm judgements set their own kinetic type at the note — see pulse-notes.js)
  const f = hud?.feedback, p = s.player;
  if (f && p && f.kind !== 'rhythm' && t - f.t >= 0 && t - f.t < 0.5) {
    const word = f.word ?? (f.kind === 'graze' && f.dash ? 'PIERCE' : JUDGE[f.kind] ?? f.kind.toUpperCase());
    const hot = f.kind === 'just' || f.kind === 'hit' || f.kind === 'denied', age = t - f.t;
    M.monoFont(ctx, 10, 800);
    const tw = M.measure(ctx, word) + 10, th = 15;
    const x = clamp(p.x + 20, 4, W - tw - 4), y = clamp(p.y - 34 - (motion ? age * 18 : 0), rect.t + 2, H - th - 4);
    ctx.globalAlpha = 1 - ease(Math.max(0, age - 0.3) / 0.2);
    ctx.strokeStyle = hot ? accText : sch.fg; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p.x + 9, p.y - 9); ctx.lineTo(x, y + th); ctx.stroke();
    ctx.fillStyle = hot ? ACC : sch.fg; ctx.fillRect(x, y, tw, th);
    if (hot && accWeak) { ctx.strokeStyle = sch.fg; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, th - 1); }
    ctx.fillStyle = hot ? onAcc : sch.bg; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillText(word, x + 5, y + th / 2 + 1);
  }
  ctx.restore();
}
