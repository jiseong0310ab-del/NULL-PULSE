// HUD as poster: the information still reads in a glance, but it is set like a layout —
// oversized cut numerals, micro system lines, a cropped section word along the bottom edge.
//
//   top band     progress rail · system line · SYNC_SCORE (cut numerals) · CHAIN
//   bottom band  INTEGRITY blocks · bar/beat cells · PHASE (diagonal cut bar) · section word
//   field        count-in numeral · judgement tag attached to the player
//
// The top-right 54×54 px stays empty for the DOM pause button.
import * as M from './motifs.js';

const { INK, PAPER, SIGNAL, clamp, ease, hash } = M;
const JUDGE = { just: 'JUST', good: 'SYNC', hit: 'HIT', graze: 'GRAZE' };
const PAUSE_ZONE = 58;

export function drawHUD(r, t, s, st) {
  const { ctx, W, H, rect } = r, hud = s.hud, tr = s.track, memo = r.memo, motion = st.motion;
  const top = rect.t, foot = H - rect.b, d = st.d, sec = st.section;
  ctx.save();

  // ---------------------------------------------------------------- progress rail
  const end = tr.endAt ?? tr.clearAt, pos = clamp(t / end, 0, 1);
  ctx.fillStyle = PAPER;
  ctx.globalAlpha = 0.22; ctx.fillRect(0, 2, W, 1);
  ctx.globalAlpha = 1; ctx.fillRect(0, 1, Math.round(W * pos), 3);
  for (const x of tr.sections) { ctx.globalAlpha = 0.7; ctx.fillRect(Math.round(x.start / end * W), 0, 1, 8); }
  ctx.globalAlpha = 1; ctx.fillStyle = SIGNAL; ctx.fillRect(Math.round(W * pos) - 1, 0, 3, 10);

  // ---------------------------------------------------------------- system line
  const mode = hud?.mode === 'practice' ? `PRACTICE // ${sec?.name ?? '—'}` : hud?.difficulty ?? 'PREVIEW';
  M.micro(ctx, `NULL//PULSE ▪ TR.${tr.no} ${tr.title} ▪ ${mode}`, 12, 20, { size: 8, alpha: 0.62 });
  const bar = t < 0 ? 'SYNC' : `BAR ${String(d.bar).padStart(2, '0')}.${d.beat}`;
  M.micro(ctx, bar, W - PAUSE_ZONE, 20, { size: 8, align: 'right', alpha: 0.62 });

  const size = clamp(top * 0.52, 20, 42), base = top - 12;
  if (hud) {
    // ---------------------------------------------------------------- SYNC_SCORE
    if (hud.score !== memo.score) { memo.scoreT = memo.score == null ? -Infinity : t; memo.score = hud.score; }
    const digits = String(hud.score).padStart(6, '0'), zeros = Math.min(5, digits.match(/^0*/)[0].length);
    const age = t - memo.scoreT, cut = motion && age < 0.28 ? 4 * (1 - age / 0.28) : 0;
    M.micro(ctx, 'SYNC_SCORE', 12, base - size * 0.74 - 6, { size: 7, alpha: 0.5 });
    const w0 = zeros ? M.cutText(ctx, digits.slice(0, zeros), 12, base, size, { mode: 'stroke', alpha: 0.32, lineWidth: 1 }) : 0;
    M.cutText(ctx, digits.slice(zeros), 12 + w0, base, size, { cuts: cut ? 1 : 0, shift: cut, seed: 5 });
    ctx.globalAlpha = 1; ctx.fillStyle = PAPER; ctx.fillRect(12, base + 4, Math.min(w0 + 8, 40), 1);

    // ---------------------------------------------------------------- CHAIN
    if (hud.combo !== memo.combo) { memo.comboPrev = memo.combo ?? 0; memo.combo = hud.combo; memo.comboT = memo.comboPrev === 0 && hud.combo === 0 ? -Infinity : t; }
    const cAge = t - memo.comboT, hot = hud.combo > 1, broke = hud.combo === 0 && memo.comboPrev > 1 && cAge < 0.45;
    const cx = W - PAUSE_ZONE;
    M.cutText(ctx, `×${hud.combo}`, cx, base, size, {
      align: 'right', color: hot || broke ? SIGNAL : PAPER, alpha: hot ? 1 : broke ? 1 - cAge / 0.45 : 0.32,
      split: motion && cAge < 0.14 && !broke ? { at: 0.5, dx: 10 * (1 - cAge / 0.14) } : null,
      cuts: broke && motion ? 3 : 0, shift: 18 * cAge / 0.45, seed: 9,
    });
    const f = hud.feedback, fAge = f ? t - f.t : Infinity;
    if (f && fAge >= 0 && fAge < 0.5) {
      const word = f.kind === 'graze' && f.dash ? 'PIERCE' : JUDGE[f.kind] ?? f.kind.toUpperCase();
      M.micro(ctx, word, cx, base - size * 0.74 - 6, { size: 9, weight: 800, align: 'right', color: f.kind === 'just' || f.kind === 'hit' ? SIGNAL : PAPER, alpha: 1 });
    } else M.micro(ctx, hud.combo > 1 ? 'CHAIN' : 'CHAIN // —', cx, base - size * 0.74 - 6, { size: 7, align: 'right', alpha: 0.5 });
  } else {
    // watch mode: the title is the headline
    M.cutText(ctx, tr.title, 12, base, size * 0.9, { alpha: 0.95 });
    M.micro(ctx, `${tr.bpm} BPM / ${tr.key ?? ''}`, W - 12, base, { size: 8, align: 'right', alpha: 0.6 });
  }

  // ---------------------------------------------------------------- bottom band
  if (sec) {
    // section word cropped by the bottom edge, slid in on the section downbeat
    const big = foot * 1.38, age = t - sec.start, dx = motion ? -36 * (1 - ease(age / 0.35)) : 0;
    M.cutText(ctx, sec.name, 8 + dx, H + big * 0.15, big, { alpha: 0.1, squash: 0.78 });
  }
  const fy = rect.b + 16;
  if (hud) {
    // INTEGRITY — pixel blocks; a lost block shatters
    const n = hud.integrityMax ?? 4, alive = hud.integrity ?? n, b = clamp(foot * 0.22, 10, 14);
    if (alive !== memo.hp) { if (memo.hp != null && alive < memo.hp) { memo.hpT = t; memo.lost = alive; } memo.hp = alive; }
    M.micro(ctx, `INTEGRITY ${String(alive).padStart(2, '0')}/${String(n).padStart(2, '0')}`, 12, fy, { size: 7, alpha: 0.6 });
    for (let i = 0; i < n; i++) {
      const x = 12 + i * (b + 5), y = fy + 6;
      ctx.globalAlpha = 1;
      if (i < alive) { ctx.fillStyle = PAPER; ctx.fillRect(x, y, b, b); }
      else {
        ctx.strokeStyle = PAPER; ctx.globalAlpha = 0.4; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, b - 1, b - 1);
        ctx.globalAlpha = 1; ctx.strokeStyle = SIGNAL; ctx.beginPath(); ctx.moveTo(x + 2, y + b - 2); ctx.lineTo(x + b - 2, y + 2); ctx.stroke();
      }
    }
    const hAge = t - (memo.hpT ?? -Infinity);
    if (motion && hAge >= 0 && hAge < 0.4) {
      const x = 12 + memo.lost * (b + 5) + b / 2, y = fy + 6 + b / 2;
      for (let i = 0; i < 9; i++) {
        const a = hash(i, 3) * M.TAU, v = 30 + hash(i, 5) * 70;
        ctx.globalAlpha = 1 - hAge / 0.4; ctx.fillStyle = i % 3 ? PAPER : SIGNAL;
        ctx.fillRect(Math.round(x + Math.cos(a) * v * hAge), Math.round(y + Math.sin(a) * v * hAge - 30 * hAge), 3, 3);
      }
    }

    // PHASE — diagonal cut bar
    const ratio = clamp(hud.dash ?? 1, 0, 1), ready = ratio >= 1, w = clamp(W * 0.22, 64, 96), h = 8;
    const px = W - 12 - w - h, py = fy + 9;
    M.micro(ctx, ready ? 'PHASE ▪ READY' : `PHASE ▪ ${String(Math.floor(ratio * 100)).padStart(2, '0')}%`, W - 12, fy, { size: 7, align: 'right', alpha: ready ? 0.85 : 0.6 });
    M.slashBar(ctx, px, py, w, h, { fill: null, stroke: PAPER, alpha: 0.45 });
    M.slashBar(ctx, px, py, w * ratio, h, { fill: ready ? PAPER : M.texture(ctx, '/', PAPER, 4, 1), alpha: ready ? 1 : 0.9 });
    if (ready) { ctx.globalAlpha = 1; ctx.fillStyle = SIGNAL; ctx.fillRect(px + w + h + 3, py, 2, h); }
  }

  // bar / beat cells (centre)
  const cw = 14, gap = 4, x0 = W / 2 - (cw * 4 + gap * 3) / 2, cy = fy + 9;
  M.micro(ctx, sec ? `${sec.name} ▪ ${String(Math.max(1, d.bar)).padStart(2, '0')}` : t < 0 ? 'COUNT' : 'END', W / 2, fy, { size: 7, align: 'center', alpha: 0.6 });
  for (let i = 0; i < 4; i++) {
    const on = t >= 0 && i === d.beat - 1, x = x0 + i * (cw + gap);
    ctx.globalAlpha = on ? 1 : 0.4; ctx.fillStyle = on && i === 0 ? SIGNAL : PAPER; ctx.strokeStyle = PAPER; ctx.lineWidth = 1;
    if (on) ctx.fillRect(x, cy, cw, 6); else ctx.strokeRect(x + 0.5, cy + 0.5, cw - 1, 5);
  }
  ctx.fillStyle = PAPER;
  for (let i = 0; i < 16; i++) {
    const on = t >= 0 && i === d.step, x = x0 + i * ((cw * 4 + gap * 3) / 16);
    ctx.globalAlpha = on ? 1 : 0.28; ctx.fillRect(Math.round(x), cy + 10, 1, on ? 6 : i % 4 ? 2 : 4);
  }

  // ---------------------------------------------------------------- count-in numeral
  if (hud?.count) {
    const n = String(hud.count), big = rect.h * 0.62, y = st.cy + big * 0.37;
    const bf = tr.tempo.secToBeat(t), ph = bf - Math.floor(bf);
    M.micro(ctx, `SYNC IN ${n} / ${tr.bpm} BPM`, W / 2, y - big * 0.78 - 10, { align: 'center', size: 8, alpha: 0.8 });
    M.cutText(ctx, n, W / 2 + 9, y + 6, big, { align: 'center', mode: 'hatch', color: SIGNAL, alpha: 0.75 });
    M.cutText(ctx, n, W / 2, y, big, { align: 'center', mode: 'stroke', lineWidth: 2, alpha: 0.95, cuts: motion ? 2 : 0, shift: motion ? 22 * (1 - ease(ph / 0.22)) : 0, seed: hud.count });
  }

  // ---------------------------------------------------------------- judgement tag on the player
  const f = hud?.feedback, p = s.player;
  if (f && p && t - f.t >= 0 && t - f.t < 0.5) {
    const word = f.kind === 'graze' && f.dash ? 'PIERCE' : JUDGE[f.kind] ?? f.kind.toUpperCase();
    const hot = f.kind === 'just' || f.kind === 'hit', age = t - f.t;
    M.monoFont(ctx, 10, 800);
    const tw = M.measure(ctx, word) + 10, th = 15;
    const x = clamp(p.x + 20, 4, W - tw - 4), y = clamp(p.y - 34 - (motion ? age * 18 : 0), rect.t + 2, H - th - 4);
    ctx.globalAlpha = 1 - ease(Math.max(0, age - 0.3) / 0.2);
    ctx.strokeStyle = hot ? SIGNAL : PAPER; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p.x + 9, p.y - 9); ctx.lineTo(x, y + th); ctx.stroke();
    ctx.fillStyle = INK; ctx.fillRect(x, y, tw, th); ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, th - 1);
    ctx.fillStyle = hot ? SIGNAL : PAPER; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillText(word, x + 5, y + th / 2 + 1);
  }
  ctx.restore();
}
