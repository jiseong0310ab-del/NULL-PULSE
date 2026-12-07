// Canvas renderer for chart playback: coordinate space, kinetic typography, hazards, player, HUD.
// Pure function of (song time, state) — it never advances time itself, so it can be driven by
// Conductor.audibleTime() in the game, in the preview, or by a fixed clock in screenshot tests.
import { arenaRect, laserLines, blockCentre, ringRadius, toPx, gateGap, gateWidth, orbCenter, CORE } from '../chart/geometry.js';

import { chartTimeline } from '../chart/timeline.js';

export const PALETTE = { bg: '#09090B', fg: '#FFFFFF', acc: '#FF1E56' };
const FONT = 'system-ui, sans-serif';
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = u => 1 - (1 - clamp(u, 0, 1)) ** 3;
// deterministic hash noise (frame-rate independent glitch)
const hn = (a, b = 0) => { let h = Math.imul((a * 73856093) ^ (b * 19349663), 2654435761) >>> 0; h ^= h >>> 13; return (h % 1000) / 1000; };

export class ArenaRenderer {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false });
    this.particles = Array.from({ length: 64 }, () => ({ until: -Infinity }));
    this.particleCursor = 0;
    this.W = 390; this.H = 600; this.dpr = 1; this.rect = arenaRect(390, 600);
  }
  resize(W, H, dpr = 1) {
    this.W = W; this.H = H; this.dpr = Math.min(2, dpr);
    this.canvas.width = Math.round(W * this.dpr); this.canvas.height = Math.round(H * this.dpr);
    this.rect = arenaRect(W, H);
  }

  resetEffects() {
    for (const p of this.particles) p.until = -Infinity;
  }

  burst(x, y, t, kind, low) {
    const n = low ? 5 : kind === 'just' ? 22 : kind === 'graze' ? 7 : 13;
    for (let i = 0; i < n; i++) {
      const p = this.particles[this.particleCursor++ % this.particles.length];
      const a = i * TAU / n + t, speed = 34 + i % 5 * 27;
      p.x = x; p.y = y; p.dx = Math.cos(a) * speed; p.dy = Math.sin(a) * speed;
      p.start = t; p.until = t + 0.32 + i % 3 * 0.035;
      p.hot = kind === 'just' || kind === 'hit';
    }
  }

  drawParticles(t) {
    const { ctx } = this;
    for (const p of this.particles) {
      if (t < p.start || t >= p.until || !Number.isFinite(p.until)) continue;
      const age = t - p.start;
      ctx.globalAlpha = (p.until - t) / (p.until - p.start);
      ctx.fillStyle = p.hot ? PALETTE.acc : PALETTE.fg;
      ctx.fillRect(p.x + p.dx * age, p.y + p.dy * age, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  /**
   * @param {number} t   song time (s)
   * @param {object} s   { track, flash, player?, hud?, lastHitT?, cleared? }
   */
  draw(t, s) {
    const { ctx, W, H } = this, tr = s.track, tempo = tr.tempo, spb = tempo.spb(0);
    const d = tempo.describe(Math.max(0, t));
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, W, H);

    const timeline = chartTimeline(tr.chart);
    const space = timeline.space(t), effects = timeline.effects(t);
    const hitAge = t - (s.lastHitT ?? -Infinity);
    const shatter = space?.mode === 'shatter' ? Math.max(0, 1 - (t - space.tHit) / 0.33) : 0;
    const shake = Math.max(shatter * 6, Math.max(0, 1 - hitAge / 0.23) * 7);

    ctx.save();
    if (!s.reduced && !s.low && shake > 0.2) {
      ctx.translate((hn(Math.floor(t * 60)) - 0.5) * shake, (hn(Math.floor(t * 60), 7) - 0.5) * shake);
    }
    this.drawSpace(t, s, d, spb, space, effects);
    tr.presentation?.draw(ctx, this.rect, t, s, d, space, effects);
    ctx.restore();

    if (!s.game) this.drawText(t, s, spb, effects);
    for (const e of timeline.visible(t)) {
      if (t < e.tWarn || t >= e.tEnd || (s.clearT != null && t >= s.clearT)) continue;
      if (e.type === 'laser') this.drawLaser(e, t, spb);
      else if (e.type === 'block') this.drawBlock(e, t, spb);
      else if (e.type === 'ring') this.drawRing(e, t);
      else if (e.type === 'gate') this.drawGate(e, t);
      else if (e.type === 'orb') this.drawOrb(e, t);
    }
    if (!s.reduced) this.drawParticles(t);
    if (s.player) this.drawPlayer(s, t);
    if (!s.game) this.drawHUD(t, s, d);
    // Full-field inversion is opt-in and limited to a single chart accent.
    if (s.flash && s.invertUntil != null && t < s.invertUntil) {
      ctx.save(); ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
  }

  // ------------------------------------------------------------------ space
  drawSpace(t, s, d, spb, sp, effects) {
    const { ctx, W, H } = this;
    if (!sp) return;
    const u = t - sp.tHit, mode = sp.mode;
    if (mode === 'void') return;
    const beatPulse = (1 - d.phase) ** 3;
    let pulse = 0;
    for (const e of effects) {
      const age = t - e.tHit;
      if (e.type === 'pulse' && age >= 0 && age < 0.3) pulse = Math.max(pulse, e.strength * (1 - age / 0.3));
    }
    let gap = 40, alpha = 0.09, rot = 0, scale = 1, drift = 0, split = 0;
    if (mode === 'grid-in') { gap = 48; alpha = 0.10 * ease(u / (sp.dur * spb || 1)); }
    if (mode === 'grid-dense' || mode === 'snap') gap = 28;
    if (mode === 'shatter') { gap = 28; split = 22 * Math.exp(-u / 0.35); alpha = 0.11; }
    if (mode === 'rotate45') { gap = 28; rot = Math.PI / 4 * ease(u / 0.35); }
    if (mode === 'drift') { gap = 36; alpha = 0.07; drift = 1; }
    if (mode === 'invert-grid') { gap = 28; }
    if (mode === 'collapse') { gap = 28; scale = 1 - 0.9 * ease(u / (sp.dur * spb || 1)); alpha = 0.10 * (1 - 0.7 * ease(u / (sp.dur * spb || 1))); }
    if (mode === 'grid-dense') scale *= 1 - beatPulse * 0.06;
    scale *= 1 + 0.025 * pulse + (s.bass ?? 0) * 0.025;
    if (s.reduced) { rot = 0; split = 0; drift = 0; scale = 1; }
    if (s.low) { gap = Math.max(gap, 52); split = 0; }
    alpha += 0.05 * beatPulse * (mode === 'drift' || mode === 'grid-in' ? 0.4 : 1);
    const cx = W / 2, cy = this.rect.t + this.rect.h / 2;
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(scale, scale);
    ctx.strokeStyle = `rgba(255,255,255,${clamp(alpha, 0, 0.3).toFixed(3)})`; ctx.lineWidth = 1;
    const R = Math.hypot(W, H);
    const quadrants = split > 0.3 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[0, 0]];
    for (const [qx, qy] of quadrants) {
      ctx.save();
      if (split > 0.3) { ctx.beginPath(); ctx.rect(qx < 0 ? -R : 0, qy < 0 ? -R : 0, R, R); ctx.clip(); ctx.translate(qx * split, qy * split); }
      ctx.beginPath();
      for (let x = -Math.ceil(R / gap) * gap; x <= R; x += gap) {
        const off = drift ? Math.sin(t * 0.6 + x * 0.05) * 7 : 0;
        ctx.moveTo(x + off, -R); ctx.lineTo(x - off, R);
      }
      for (let y = -Math.ceil(R / gap) * gap; y <= R; y += gap) {
        const off = drift ? Math.cos(t * 0.5 + y * 0.04) * 7 : 0;
        ctx.moveTo(-R, y + off); ctx.lineTo(R, y - off);
      }
      ctx.stroke();
      ctx.restore();
    }
    // axes + ticks: the "coordinate" identity of TRACK 01
    ctx.strokeStyle = `rgba(255,255,255,${clamp(alpha * 2.2, 0, 0.5).toFixed(3)})`;
    ctx.beginPath(); ctx.moveTo(-R, 0); ctx.lineTo(R, 0); ctx.moveTo(0, -R); ctx.lineTo(0, R); ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${clamp(alpha * 3, 0, 0.6).toFixed(3)})`;
    ctx.font = `9px ${FONT}`; ctx.textAlign = 'left';
    for (let k = -4; k <= 4; k++) { if (!k) continue; ctx.fillRect(k * gap * 2 - 0.5, -3, 1, 6); ctx.fillRect(-3, k * gap * 2 - 0.5, 6, 1); }
    if (!s.game && (mode === 'drift' || mode === 'grid-in')) for (let k = 0; k < 5; k++) {
      const fx = Math.sin(k * 2.1 + t * 0.21) * W * 0.38, fy = Math.cos(k * 1.7 + t * 0.17) * H * 0.3;
      ctx.fillText(`${(fx / gap).toFixed(2)},${(-fy / gap).toFixed(2)}`, fx + 4, fy - 4); ctx.fillRect(fx - 2, fy - 0.5, 5, 1);
    }
    if (mode === 'invert-grid' && u < spb && s.flash) {
      ctx.fillStyle = `rgba(255,255,255,${(0.16 * (1 - u / spb)).toFixed(3)})`;
      for (let x = -4; x <= 4; x++) for (let y = -6; y <= 6; y++) if ((x + y) & 1) ctx.fillRect(x * gap, y * gap, gap, gap);
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ typography
  drawText(t, s, spb, effects) {
    const { ctx, W, H, rect } = this;
    for (const e of effects) {
      if (e.type !== 'text') continue;
      if (e.tHit > t) break;
      const u = t - e.tHit, dur = (e.dur || 2) * spb;
      if (u > dur) continue;
      const life = u / dur, fade = life < 0.85 ? 1 : 1 - (life - 0.85) / 0.15;
      ctx.save(); ctx.textBaseline = 'middle';
      const cx = W / 2, cy = rect.t + rect.h / 2;
      switch (e.style) {
        case 'type': {
          const n = Math.floor(u * 28), str = e.text.slice(0, n) + (Math.floor(t * 3) % 2 && n < e.text.length + 4 ? '_' : '');
          ctx.font = `700 11px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = `rgba(255,255,255,${(0.85 * fade).toFixed(3)})`;
          ctx.fillText(str, rect.l + 4, rect.t + 6); break;
        }
        case 'stamp': case 'fade': {
          const size = fit(ctx, e.text, e.style === 'stamp' ? clamp(W * 0.2, 40, 96) : clamp(W * 0.09, 22, 40), W * 0.9);
          ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = 'center';
          const a = (e.style === 'stamp' ? 0.9 - 0.75 * ease(life * 1.4) : Math.sin(Math.PI * clamp(life, 0, 1)) * 0.5) * fade;
          const y = e.style === 'stamp' ? cy : rect.t + rect.h * 0.78;
          if (u < 0.14 && e.style === 'stamp') { // slice offset on entry
            ctx.fillStyle = PALETTE.acc; ctx.fillText(e.text, cx + 6, y - 2);
          }
          ctx.fillStyle = `rgba(255,255,255,${clamp(a, 0, 1).toFixed(3)})`; ctx.fillText(e.text, cx, y); break;
        }
        case 'split': case 'huge': {
          const size = fit(ctx, e.text, clamp(W * (e.style === 'huge' ? 0.22 : 0.15), 34, 110), W * 0.94) * (1 + 0.15 * (1 - ease(u / 0.3)));
          ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = 'center';
          const a = (0.85 - 0.7 * ease(life * 1.3)) * fade;
          const off = 26 * Math.exp(-u / 0.25);
          for (const [half, dir] of [[0, -1], [1, 1]]) {
            ctx.save(); ctx.beginPath(); ctx.rect(0, half ? cy : 0, W, half ? H - cy : cy); ctx.clip();
            ctx.translate(dir * off, 0);
            if (e.style === 'huge') { ctx.lineWidth = 1.5; ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`; ctx.strokeText(e.text, cx, cy); }
            else { ctx.fillStyle = `rgba(255,255,255,${(a * 0.8).toFixed(3)})`; ctx.fillText(e.text, cx, cy); }
            ctx.restore();
          }
          break;
        }
        case 'scroll': {
          ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = `rgba(255,255,255,${(0.6 * fade).toFixed(3)})`;
          const x = W - ((u * 70) % (W + 200)); ctx.fillText(`${e.text} // ${e.text} // ${e.text}`, x, rect.t + 18); break;
        }
        case 'glitch': {
          const res = clamp(u / 0.45, 0, 1), chars = '01#/\\_-=+*';
          const str = [...e.text].map((ch, i) => (ch === ' ' || hn(i, Math.floor(t * 30)) < res ? ch : chars[Math.floor(hn(i * 3, Math.floor(t * 30)) * chars.length)])).join('');
          ctx.font = `900 ${fit(ctx, e.text, clamp(W * 0.085, 20, 40), W * 0.9)}px ${FONT}`; ctx.textAlign = 'center';
          ctx.fillStyle = PALETTE.fg; ctx.fillText(str, cx, cy); break;
        }
      }
      ctx.restore();
    }
  }

  // ------------------------------------------------------------------ hazards
  drawLaser(e, t, spb) {
    const { ctx, rect, W, H } = this, len = Math.hypot(W, H) * 1.5;
    const active = t >= e.tHit, lines = laserLines(e, rect, t);
    ctx.save();
    if (active) {
      ctx.fillStyle = PALETTE.acc;
      const w = e.width;
      for (const l of lines) {
        const nx = -l.uy * w / 2, ny = l.ux * w / 2, x1 = l.x - l.ux * len, y1 = l.y - l.uy * len, x2 = l.x + l.ux * len, y2 = l.y + l.uy * len;
        ctx.beginPath(); ctx.moveTo(x1 + nx, y1 + ny); ctx.lineTo(x2 + nx, y2 + ny); ctx.lineTo(x2 - nx, y2 - ny); ctx.lineTo(x1 - nx, y1 - ny); ctx.closePath(); ctx.fill();
      }
    } else {
      const u = (t - e.tWarn) / (e.tHit - e.tWarn);
      const near = e.tHit - t < spb;
      ctx.strokeStyle = PALETTE.fg; ctx.lineWidth = 1; ctx.globalAlpha = 0.35 + 0.65 * u;
      ctx.setLineDash(near ? [] : [5, 7]); ctx.lineDashOffset = -t * 40;
      for (const l of lines) { ctx.beginPath(); ctx.moveTo(l.x - l.ux * len, l.y - l.uy * len); ctx.lineTo(l.x + l.ux * len, l.y + l.uy * len); ctx.stroke(); }
      if (near) { // the real width appears one beat before impact
        ctx.globalAlpha = 0.5; ctx.setLineDash([2, 4]);
        for (const l of lines) for (const sgn of [-1, 1]) {
          const ox = -l.uy * e.width / 2 * sgn, oy = l.ux * e.width / 2 * sgn;
          ctx.beginPath(); ctx.moveTo(l.x - l.ux * len + ox, l.y - l.uy * len + oy); ctx.lineTo(l.x + l.ux * len + ox, l.y + l.uy * len + oy); ctx.stroke();
        }
      }
      if (e.sweep) {
        ctx.globalAlpha = 0.3 * u;
        ctx.setLineDash([4, 8]);
        for (const l of laserLines(e, rect, e.tEnd)) {
          ctx.beginPath(); ctx.moveTo(l.x - l.ux * len, l.y - l.uy * len);
          ctx.lineTo(l.x + l.ux * len, l.y + l.uy * len); ctx.stroke();
        }
      }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      // anchor: diamond with a countdown square inside
      const { x, y } = lines[0], r = e.width > 8 ? 10 : 7;
      ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.stroke();
      const q = r * 0.7 * u; ctx.fillStyle = PALETTE.fg; ctx.fillRect(x - q / 2, y - q / 2, q, q);
      if (e.phase && near) {
        // Outward chevrons mark a phase opportunity, with edges traced above.
        const { ux, uy } = lines[0];
        ctx.strokeStyle = PALETTE.acc;
        ctx.lineWidth = 2;
        for (const sign of [-1, 1]) {
          const ox = x - uy * sign * (e.width / 2 + 12), oy = y + ux * sign * (e.width / 2 + 12);
          ctx.beginPath();
          ctx.moveTo(ox - ux * 6 + uy * sign * 5, oy - uy * 6 - ux * sign * 5);
          ctx.lineTo(ox, oy);
          ctx.lineTo(ox + ux * 6 + uy * sign * 5, oy + uy * 6 - ux * sign * 5);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  drawBlock(e, t, spb) {
    const { ctx, rect } = this;
    const [cx, cy] = blockCentre(e, rect, t, spb), size = e.size * rect.w, half = size / 2;
    ctx.save();
    if (t >= e.tHit) {
      ctx.fillStyle = PALETTE.acc;
      ctx.fillRect(cx - half, cy - half, size, size);
      ctx.fillStyle = PALETTE.bg;
      for (let i = -1; i <= 1; i++) ctx.fillRect(cx - half + 3, cy + i * size / 5, size - 6, 1);
    } else {
      const u = (t - e.tWarn) / (e.tHit - e.tWarn);
      ctx.strokeStyle = PALETTE.fg; ctx.lineWidth = 1; ctx.globalAlpha = 0.4 + 0.6 * u;
      ctx.setLineDash([4, 4]); ctx.strokeRect(cx - half, cy - half, size, size); ctx.setLineDash([]);
      const c = Math.min(10, half * 0.5); // corner brackets
      ctx.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = cx + sx * half, y = cy + sy * half;
        ctx.moveTo(x, y - sy * c); ctx.lineTo(x, y); ctx.lineTo(x - sx * c, y);
      }
      ctx.stroke();
      ctx.fillStyle = PALETTE.fg; ctx.fillRect(cx - half, cy + half + 3, size * u, 2); // countdown bar
    }
    ctx.restore();
  }

  drawRing(e, t) {
    const { ctx, rect } = this;
    const [x, y] = toPx(rect, e.x, e.y), gap = e.gap * Math.PI / 180, half = e.half * Math.PI / 180;
    ctx.save();
    if (t >= e.tHit) {
      const r = ringRadius(e, rect, t); ctx.strokeStyle = PALETTE.acc; ctx.lineWidth = e.width; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), gap + half, gap + TAU - half); ctx.stroke();
    } else {
      const r0 = e.r0 * Math.hypot(rect.w, rect.h); ctx.strokeStyle = PALETTE.fg; ctx.lineWidth = 1; ctx.setLineDash([5, 7]);
      for (const k of [1, 0.56, 0.28]) { ctx.beginPath(); ctx.arc(x, y, r0 * k, gap + half, gap + TAU - half); ctx.stroke(); }
    }
    ctx.restore();
  }

  drawGate(e, t) {
    const { ctx, W, H, rect } = this, active = t >= e.tHit;
    const [lo, hi] = gateGap(e, rect, t);
    const width = gateWidth(e, rect);
    const vertical = e.axis === 'x';
    const y = rect.t + e.y * rect.h - width / 2, x = rect.l + e.x * rect.w - width / 2;
    ctx.save();
    ctx.fillStyle = PALETTE.acc;
    ctx.strokeStyle = PALETTE.fg;
    if (active && e.depth) ctx.globalAlpha = 0.62;
    if (!active) { ctx.setLineDash([5, 7]); ctx.globalAlpha = 0.45 + 0.5 * (t - e.tWarn) / (e.tHit - e.tWarn); }
    const draw = active ? ctx.fillRect.bind(ctx) : ctx.strokeRect.bind(ctx);
    if (vertical) { draw(0, y, lo, width); draw(hi, y, W - hi, width); }
    else { draw(x, 0, width, lo); draw(x, hi, width, H - hi); }
    if (!active && e.gapEnd != null) {
      const [from, to] = gateGap(e, rect, e.tEnd);
      ctx.globalAlpha *= 0.6;
      if (vertical) ctx.strokeRect(from, y, to - from, width);
      else ctx.strokeRect(x, from, width, to - from);
    }
    ctx.restore();
  }

  drawOrb(e, t) {
    const { ctx, rect } = this, active = t >= e.tHit;
    const [x, y] = orbCenter(e, rect, t);
    ctx.save();
    ctx.strokeStyle = PALETTE.fg;
    ctx.fillStyle = PALETTE.acc;
    if (!active) {
      ctx.globalAlpha = 0.45;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let i = 1; i <= 10; i++) ctx.lineTo(...orbCenter(e, rect, e.tHit + (e.tEnd - e.tHit) * i / 10));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.beginPath(); ctx.arc(x, y, e.radius, 0, TAU);
    if (active) ctx.fill(); else ctx.stroke();
    ctx.restore();
  }

  // ------------------------------------------------------------------ player / notices / HUD
  drawPlayer(s, t) {
    const { ctx } = this, p = s.player, dashing = t < p.dashUntil;
    ctx.save(); ctx.strokeStyle = PALETTE.fg; ctx.fillStyle = PALETTE.fg; ctx.lineWidth = 1;
    const rot = s.reduced ? 0 : t * 2.7, R = dashing ? 21 : 14;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(p.x, p.y, R, rot + i * TAU / 4, rot + i * TAU / 4 + 0.85); ctx.stroke(); }
    ctx.globalAlpha = t < (s.mercyUntil ?? -Infinity) ? 0.55 : 1;
    ctx.beginPath(); ctx.arc(p.x, p.y, CORE, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
    if (dashing) dia(ctx, p.x, p.y, 11, false);
    ctx.restore();
  }
  drawHUD(t, s, d) {
    const { ctx, W, H } = this, pad = 14, len = 16;
    ctx.save(); ctx.strokeStyle = PALETTE.fg; ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.moveTo(pad, pad + len); ctx.lineTo(pad, pad); ctx.lineTo(pad + len, pad);
    ctx.moveTo(W - pad - len, pad); ctx.lineTo(W - pad, pad); ctx.lineTo(W - pad, pad + len);
    ctx.moveTo(pad, H - pad - len); ctx.lineTo(pad, H - pad); ctx.lineTo(pad + len, H - pad);
    ctx.moveTo(W - pad - len, H - pad); ctx.lineTo(W - pad, H - pad); ctx.lineTo(W - pad, H - pad - len); ctx.stroke();
    ctx.font = `700 12px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.fg;
    const hud = s.hud;
    if (hud) {
      ctx.fillText(`SYNC_SCORE // ${String(hud.score).padStart(6, '0')}`, pad + 10, pad + 20);
      ctx.fillStyle = hud.combo > 1 ? PALETTE.acc : 'rgba(255,255,255,.5)'; ctx.fillText(`GRAZE_CHAIN x${hud.combo}`, pad + 10, pad + 37);
      ctx.fillStyle = PALETTE.fg;
      for (let i = 0; i < hud.integrityMax; i++) { const x = pad + 10 + i * 14, y = pad + 46; if (i < hud.integrity) ctx.fillRect(x, y, 10, 4); else ctx.strokeRect(x + 0.5, y + 0.5, 9, 3); }
    } else {
      ctx.fillText(`${s.track.no} // ${s.track.title}`, pad + 10, pad + 20);
    }
    ctx.textAlign = 'right'; ctx.font = `11px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,.55)';
    const sec = s.track.sections.find(x => t >= x.start && t < x.end);
    ctx.fillText(`${s.track.bpm}_BPM // BAR ${String(Math.max(1, d.bar)).padStart(2, '0')}.${t < 0 ? 0 : d.beat}`, W - pad - 10, pad + 20);
    ctx.fillText(sec ? sec.name : t < 0 ? 'COUNT-IN' : 'END', W - pad - 10, pad + 36);
    // beat cells
    const x0 = pad + 12, y0 = H - pad - 24, cell = 12;
    ctx.fillStyle = PALETTE.fg; ctx.strokeStyle = PALETTE.fg; ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) { ctx.strokeRect(x0 + i * (cell + 4) + 0.5, y0 + 0.5, cell, 4); if (t >= 0 && i === d.beat - 1) ctx.fillRect(x0 + i * (cell + 4), y0, cell, 4); }
    if (t >= 0) ctx.fillRect(x0 + (d.beat - 1) * (cell + 4), y0 + 7, Math.max(1, cell * (1 - d.phase)), 1);
    if (s.player) {
      const ready = t >= s.player.coolUntil; ctx.textAlign = 'center'; ctx.font = `10px ${FONT}`; ctx.fillStyle = PALETTE.fg;
      ctx.fillText(ready ? 'PHASE // READY' : 'PHASE // LOAD', W / 2, H - pad - 14);
    }
    ctx.restore();
  }
}

// largest font size ≤ max that keeps the text inside maxWidth
function fit(ctx, text, max, maxWidth) { ctx.font = `900 ${max}px ${FONT}`; const w = ctx.measureText(text).width; return w > maxWidth ? Math.max(12, Math.floor(max * maxWidth / w)) : max; }
function dia(ctx, x, y, r, fill) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); if (fill) ctx.fill(); else ctx.stroke(); }
