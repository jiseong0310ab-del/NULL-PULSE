// Canvas renderer for chart playback. Pure function of (song time, state) apart from the
// short-lived FX memory (particles, dash tear, HUD counters) — it never advances time itself,
// so it can be driven by Conductor.audibleTime() in the game, in the preview, or by a fixed
// clock in tools/frames.html.
//
// Layer stack (bottom → top). Only BG/MID are ever displaced by FX, so what is drawn on the
// hazard layer is always exactly where geometry.js says it is.
//
//   BG      grid, coordinate rulers, registration marks           drawSpace / drawFurniture
//   MID     section poster composition + chart typography         presentation.draw / drawText
//   MID-FX  glitch slices, laser cuts, local inversions, cut card  drawMidFX
//   HAZARD  telegraphs (white, ink halo) → lethal (solid red)      drawLaser / Block / Ring / Gate / Orb
//   FX      dash tear, pixel shards, player reticle                drawPlayer / drawParticles
//   HUD     score, chain, integrity, phase, progress as poster     poster-hud.js
import { arenaRect, laserLines, blockCentre, ringRadius, toPx, gateGap, gateWidth, orbCenter, CORE } from '../chart/geometry.js';
import { chartTimeline } from '../chart/timeline.js';
import * as M from './motifs.js';
import { drawHUD } from './poster-hud.js';

export const PALETTE = { bg: M.INK, fg: M.PAPER, acc: M.SIGNAL };
const { INK, PAPER, SIGNAL, TAU, clamp, ease, hash } = M;

export const sectionAt = (track, t) => track.sections.find(x => t >= x.start && t < x.end) ?? null;

export class ArenaRenderer {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false });
    this.particles = Array.from({ length: 72 }, () => ({ until: -Infinity }));
    this.particleCursor = 0;
    this.W = 390; this.H = 600; this.dpr = 1; this.rect = arenaRect(390, 600);
    this.memo = {};
  }
  resize(W, H, dpr = 1) {
    this.W = W; this.H = H; this.dpr = Math.min(2, dpr);
    this.canvas.width = Math.round(W * this.dpr); this.canvas.height = Math.round(H * this.dpr);
    this.rect = arenaRect(W, H);
    // BG/MID are painted on their own layer so glitch slices and laser cuts copy from it
    // instead of reading the visible canvas back into itself (a stall on software canvases).
    if (typeof document !== 'undefined') {
      this.layer ??= document.createElement('canvas');
      this.layer.width = this.canvas.width; this.layer.height = this.canvas.height;
      this.layerCtx = this.layer.getContext('2d', { alpha: false });
    }
  }

  resetEffects() {
    for (const p of this.particles) p.until = -Infinity;
    this.memo = {};
  }

  /** Judgement feedback from StageRun: pixel shards + a remembered event for local FX. */
  burst(x, y, t, kind, low) {
    if (kind === 'just' || kind === 'hit') this.memo.impact = { kind, t, x, y };
    const n = low ? 5 : kind === 'just' ? 22 : kind === 'graze' ? 6 : 12;
    for (let i = 0; i < n; i++) {
      const p = this.particles[this.particleCursor++ % this.particles.length];
      const a = i * TAU / n + hash(i, Math.floor(t * 97)) * 0.6, speed = 40 + (i % 5) * 30;
      p.x = x; p.y = y; p.dx = Math.cos(a) * speed; p.dy = Math.sin(a) * speed;
      p.start = t; p.until = t + 0.3 + (i % 3) * 0.05;
      p.size = 2 + (i * 7 % 4); p.ring = i % 4 === 0;
      p.hot = (kind === 'just' || kind === 'hit') && i % 2 === 0;
    }
  }

  drawParticles(t) {
    const { ctx } = this;
    ctx.save(); ctx.lineWidth = 1;
    for (const p of this.particles) {
      if (t < p.start || t >= p.until || !Number.isFinite(p.until)) continue;
      const age = t - p.start, k = 1 - age / (p.until - p.start);
      // snap shards to a 2px grid: pixel debris, not smooth sparks
      const x = Math.round((p.x + p.dx * age) / 2) * 2, y = Math.round((p.y + p.dy * age) / 2) * 2;
      ctx.globalAlpha = k;
      ctx.fillStyle = ctx.strokeStyle = p.hot ? SIGNAL : PAPER;
      if (p.ring) ctx.strokeRect(x + 0.5, y + 0.5, p.size + 2, p.size + 2); else ctx.fillRect(x, y, p.size, p.size);
    }
    ctx.restore();
  }

  /**
   * @param {number} t   song time (s)
   * @param {object} s   { track, game?, flash, low, reduced, bass, player?, hud?, lastHitT?, clearT?, mercyUntil?, invertUntil? }
   */
  draw(t, s) {
    const main = this.ctx, { W, H, rect } = this, tr = s.track, tempo = tr.tempo, spb = tempo.spb(0);
    const d = tempo.describe(Math.max(0, t));
    const timeline = chartTimeline(tr.chart);
    const space = timeline.space(t), effects = timeline.effects(t);
    const cleared = s.clearT != null && t >= s.clearT;
    // Hazard pressure: the poster steps back while there is a lot to read.
    let pressure = 0;
    const live = [];
    if (!cleared) for (const e of timeline.visible(t)) {
      if (t < e.tWarn || t >= e.tEnd) continue;
      live.push(e); pressure += t >= e.tHit ? 1 : 0.7;
    }
    const motion = !s.reduced, rich = motion && !s.low;
    const layered = rich && this.layerCtx != null;
    const ctx = layered ? this.layerCtx : main;
    this.ctx = ctx; // BG/MID drawers paint here
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
    const st = {
      layered,
      W, H, rect, d, spb, space, effects, live, motion, rich, low: !!s.low,
      calm: clamp(1 - pressure * 0.065, 0.42, 1),
      section: sectionAt(tr, t), cx: rect.l + rect.w / 2, cy: rect.t + rect.h / 2,
      glitch: 0, glitchSeed: 0, furniture: 1,
    };

    const hitAge = t - (s.lastHitT ?? -Infinity);
    const shatter = space?.mode === 'shatter' ? Math.max(0, 1 - (t - space.tHit) / 0.33) : 0;
    const shake = Math.max(shatter * 6, Math.max(0, 1 - hitAge / 0.23) * 7);

    // ---- BG + MID (may shake, may be sliced)
    ctx.save();
    if (rich && shake > 0.2) ctx.translate((hash(Math.floor(t * 60)) - 0.5) * shake, (hash(Math.floor(t * 60), 7) - 0.5) * shake);
    this.drawSpace(t, s, d, spb, space, effects);
    tr.presentation?.draw(ctx, rect, t, s, d, space, effects, st);
    this.drawFurniture(t, s, st);
    this.drawText(t, s, st);
    ctx.restore();
    this.ctx = main;
    main.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    main.globalCompositeOperation = 'source-over'; main.globalAlpha = 1;
    if (layered) { main.save(); main.setTransform(1, 0, 0, 1, 0, 0); main.drawImage(this.layer, 0, 0); main.restore(); }
    this.drawMidFX(t, s, st, hitAge, shatter);

    // ---- HAZARDS
    if (!cleared) for (const e of live) {
      if (e.type === 'laser') this.drawLaser(e, t, spb);
      else if (e.type === 'block') this.drawBlock(e, t, spb);
      else if (e.type === 'ring') this.drawRing(e, t);
      else if (e.type === 'gate') this.drawGate(e, t);
      else if (e.type === 'orb') this.drawOrb(e, t);
    }

    // ---- FX + player
    if (s.player) this.drawTear(s, t, st);
    if (motion) this.drawParticles(t);
    if (s.player) this.drawPlayer(s, t, st);

    // ---- HUD
    drawHUD(this, t, s, st);

    // Full-field inversion is opt-in and limited to a single chart accent.
    if (s.flash && s.invertUntil != null && t < s.invertUntil) M.invertRect(main, 0, 0, W, H);
  }

  // ------------------------------------------------------------------ BG: space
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
    if (mode === 'drift') { gap = 36; alpha = 0.06; drift = 1; }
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
      // grid intersections every 4 cells get a "+" (coordinate lattice)
      if (!s.low) {
        ctx.fillStyle = `rgba(255,255,255,${clamp(alpha * 3.2, 0, 0.5).toFixed(3)})`;
        const g4 = gap * 4;
        for (let x = -Math.ceil(R / g4) * g4; x <= R; x += g4) for (let y = -Math.ceil(R / g4) * g4; y <= R; y += g4) {
          if (Math.abs(x) > W || Math.abs(y) > H) continue;
          ctx.fillRect(x - 3, y - 0.5, 7, 1); ctx.fillRect(x - 0.5, y - 3, 1, 7);
        }
      }
      ctx.restore();
    }
    // axes + ticks: the "coordinate" identity of TRACK 01
    ctx.strokeStyle = `rgba(255,255,255,${clamp(alpha * 2.2, 0, 0.5).toFixed(3)})`;
    ctx.beginPath(); ctx.moveTo(-R, 0); ctx.lineTo(R, 0); ctx.moveTo(0, -R); ctx.lineTo(0, R); ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${clamp(alpha * 3, 0, 0.6).toFixed(3)})`;
    for (let k = -8; k <= 8; k++) { if (!k) continue; const big = k % 2 === 0; ctx.fillRect(k * gap - 0.5, big ? -4 : -2, 1, big ? 8 : 4); ctx.fillRect(big ? -4 : -2, k * gap - 0.5, big ? 8 : 4, 1); }
    if (mode === 'invert-grid' && u < spb && s.flash) {
      ctx.fillStyle = `rgba(255,255,255,${(0.16 * (1 - u / spb)).toFixed(3)})`;
      for (let x = -4; x <= 4; x++) for (let y = -6; y <= 6; y++) if ((x + y) & 1) ctx.fillRect(x * gap, y * gap, gap, gap);
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ BG: poster furniture
  /** Arena frame, edge rulers, registration marks, vertical title. Shared by every scene. */
  drawFurniture(t, s, st) {
    const { ctx, rect, W } = this, sp = st.space, tr = s.track;
    let a = st.furniture * (t < 0 ? 0.6 : 1), keep = 1, drift = 0;
    if (sp?.mode === 'void') a *= 0.25;
    if (sp?.mode === 'drift') a *= 0.45;
    if (sp?.mode === 'collapse') { const u = ease((t - sp.tHit) / ((sp.dur || 16) * st.spb)); keep = 1 - u * 0.95; drift = u * 26; }
    if (st.section?.id === 'final') drift = Math.max(drift, 5 * ease((t - st.section.start) / (st.section.end - st.section.start)));
    if (a <= 0.01) return;
    const seed = 41;
    M.frame(ctx, rect.l, rect.t, rect.w, rect.h, { segs: 6, gapFrac: 0.08, drift, keep, seed, alpha: 0.2 * a });
    M.ruler(ctx, rect.l, rect.t, rect.w, { step: rect.w / 40, major: 5, tick: 3, majorTick: 7, alpha: 0.42 * a, labels: !s.low, keep, seed: seed + 1, labelEvery: 2 });
    M.ruler(ctx, rect.l, rect.t, rect.h, { vertical: true, step: rect.w / 40, major: 5, tick: 3, majorTick: 7, alpha: 0.42 * a, labels: !s.low, keep, seed: seed + 2, labelEvery: 2 });
    M.ruler(ctx, rect.r, rect.t, rect.h, { vertical: true, side: -1, step: rect.w / 20, major: 4, tick: 2, majorTick: 5, alpha: 0.3 * a, keep, seed: seed + 3 });
    for (const [x, y, i] of [[rect.l, rect.t, 0], [rect.r, rect.t, 1], [rect.l, rect.b, 2], [rect.r, rect.b, 3]]) {
      if (keep < 1 && hash(seed, i, 77) > keep) continue;
      M.registration(ctx, x, y, 6, { alpha: 0.55 * a });
    }
    const sec = st.section, b = st.d;
    const label = `${tr.no} ${tr.title} — ${tr.key ?? ''} — ${tr.bpm} BPM — ${sec ? sec.name : t < 0 ? 'SYNC' : 'EOT'} — ${String(Math.max(1, b.bar)).padStart(2, '0')}.${t < 0 ? 0 : b.beat}`;
    M.micro(ctx, label, W - 5, rect.t + 14, { rotate: Math.PI / 2, size: 7, alpha: 0.45 * a });
    M.micro(ctx, `Φ ${(st.cx / W).toFixed(3)} / ${(st.cy / this.H).toFixed(3)}`, rect.r - 6, rect.b - 6, { align: 'right', size: 7, alpha: 0.35 * a });
  }

  // ------------------------------------------------------------------ MID: typography
  drawText(t, s, st) {
    const { ctx, W, rect } = this, spb = st.spb, calm = st.calm, motion = st.motion;
    for (const e of st.effects) {
      if (e.type !== 'text') continue;
      if (e.tHit > t) break;
      const u = t - e.tHit, dur = (e.dur || 2) * spb;
      if (u > dur) continue;
      const life = u / dur, fade = life < 0.85 ? 1 : 1 - (life - 0.85) / 0.15;
      const enter = motion ? ease(u / 0.16) : 1, seed = e.id * 13 + Math.floor(t * 18);
      const at = e.at ? `${String(e.at[0]).padStart(2, '0')}.${e.at[1]}` : '';
      switch (e.style) {
        case 'type': {
          const n = Math.floor(u * 28), str = e.text.slice(0, n);
          const x = rect.l + 20, y = rect.t + 22;
          ctx.save(); M.monoFont(ctx, 12, 700); ctx.textAlign = 'left'; ctx.fillStyle = PAPER; ctx.globalAlpha = 0.92 * fade;
          ctx.fillText(str, x, y);
          const w = M.measure(ctx, str);
          if (n < e.text.length + 6 || Math.floor(st.d.beatFloat * 2) % 2) ctx.fillRect(x + w + 2, y - 9, 7, 11);
          ctx.globalAlpha = 0.3 * fade; ctx.fillRect(x + w + 14, y - 4, Math.max(0, rect.r - 18 - (x + w + 14)), 1);
          ctx.restore();
          M.micro(ctx, `[${at}] TX`, x, y - 13, { size: 7, alpha: 0.5 * fade });
          break;
        }
        case 'stamp': {
          // cropped poster word, entering as two slices that lock together
          const size = M.fitSize(ctx, e.text, rect.h * 0.4, rect.w * 1.1, 0.84);
          const a = (0.62 - 0.4 * ease(life * 1.4)) * fade * calm;
          const high = e.id % 2 === 1, x = rect.l - size * 0.05;
          const y = high ? rect.t + size * 0.82 : rect.b - size * 0.08;
          const split = { at: 0.52, dx: 26 * (1 - enter) };
          if (!st.low) M.cutText(ctx, e.text, x + 6, y + 4, size, { mode: 'hatch', color: SIGNAL, alpha: a * 0.9, split });
          M.cutText(ctx, e.text, x, y, size, { mode: 'stroke', alpha: a * 1.3, lineWidth: 1.5, split });
          M.micro(ctx, `${at} // ${e.text}`, rect.l + 20, high ? y + 14 : y - size * 0.78 - 6, { size: 8, alpha: 0.7 * fade });
          break;
        }
        case 'fade': {
          // breakdown words: medium weight, lots of air, placed around the field
          const size = M.fitSize(ctx, e.text, rect.w * 0.2, rect.w * 0.8, 0.84);
          const a = Math.sin(Math.PI * clamp(life, 0, 1)) * 0.5 * calm;
          const slot = e.id % 3, right = slot === 1;
          const x = right ? rect.r - 18 : rect.l + 18, y = rect.t + rect.h * [0.24, 0.5, 0.8][slot];
          M.micro(ctx, `${at} // SIGNAL STATE`, x, y - size * 0.78 - 8, { size: 8, align: right ? 'right' : 'left', alpha: a * 1.4 });
          M.cutText(ctx, e.text, x, y, size, { align: right ? 'right' : 'left', alpha: a, cuts: motion ? 1 : 0, shift: 3 * (1 - enter), seed: e.id });
          ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = PAPER;
          ctx.fillRect(right ? x - rect.w * 0.6 : x, y + 8, rect.w * 0.6 * ease(life * 3), 1); ctx.restore();
          break;
        }
        case 'split': case 'huge': {
          const huge = e.style === 'huge';
          const size = M.fitSize(ctx, e.text, rect.h * (huge ? 0.3 : 0.27), W * 0.98, 0.84) * (motion ? 1 + 0.12 * (1 - ease(u / 0.3)) : 1);
          const a = (0.8 - 0.6 * ease(life * 1.3)) * fade * calm;
          const y = st.cy + size * 0.37;
          if (huge) {
            if (!st.low) M.cutText(ctx, e.text, W / 2 + 7, y + 5, size, { align: 'center', mode: 'hatch', color: SIGNAL, alpha: a * 0.8, cuts: 3, shift: motion ? 18 * Math.exp(-u / 0.2) : 0, seed: e.id });
            M.cutText(ctx, e.text, W / 2, y, size, { align: 'center', mode: 'stroke', lineWidth: 1.75, alpha: a * 1.2, cuts: 3, shift: motion ? 14 * Math.exp(-u / 0.2) : 0, seed: e.id + 1 });
          } else {
            const split = { at: 0.5, dx: motion ? 30 * Math.exp(-u / 0.25) + 3 : 3 };
            if (!st.low) M.cutText(ctx, e.text, W / 2 + 6, y + 4, size, { align: 'center', mode: 'hatch', color: SIGNAL, alpha: a * 0.7, split });
            M.cutText(ctx, e.text, W / 2, y, size, { align: 'center', alpha: a * 0.55, split });
          }
          M.micro(ctx, `${at} — ${e.text} — ${at}`, W / 2, y + 16, { align: 'center', size: 8, alpha: 0.6 * fade });
          break;
        }
        case 'scroll': {
          // marquee ticker band — a brutal running header across the field
          const y = rect.t + 30, h = 22, a = fade * Math.min(1, u / 0.12);
          ctx.save(); ctx.globalAlpha = 0.8 * a; ctx.fillStyle = INK; ctx.fillRect(0, y, W, h);
          ctx.globalAlpha = 0.75 * a; ctx.fillStyle = PAPER; ctx.fillRect(0, y, W, 1); ctx.fillRect(0, y + h - 1, W, 1);
          M.monoFont(ctx, 11, 800); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
          const chunk = `${e.text}  ▪  ${at}  ▪  `, cw = M.measure(ctx, chunk);
          const off = motion ? (u * 90) % cw : 0;
          for (let x = -off; x < W; x += cw) ctx.fillText(chunk, x, y + h / 2 + 1);
          ctx.restore();
          break;
        }
        case 'glitch': {
          const res = clamp(u / 0.45, 0, 1), chars = '01#/\\_-=+*';
          const str = [...e.text].map((ch, i) => (ch === ' ' || hash(i, Math.floor(t * 30)) < res ? ch : chars[Math.floor(hash(i * 3, Math.floor(t * 30)) * chars.length)])).join('');
          const size = M.fitSize(ctx, e.text, rect.h * 0.2, rect.w * 0.96, 0.84);
          const y = st.cy + size * 0.37;
          if (!st.low) M.cutText(ctx, str, W / 2 + 5, y + 3, size, { align: 'center', mode: 'hatch', color: SIGNAL, alpha: 0.9 * fade * calm });
          M.cutText(ctx, str, W / 2, y, size, { align: 'center', alpha: 0.9 * fade * calm, cuts: 3, shift: motion ? 12 * (1 - res) : 0, seed });
          if (motion && res < 1) st.glitch = Math.max(st.glitch, 8 * (1 - res));
          break;
        }
      }
    }
  }

  // ------------------------------------------------------------------ MID-FX
  drawMidFX(t, s, st, hitAge, shatter) {
    const { ctx, layer, dpr, W, H, rect } = this;
    if (st.layered) {
      // glitch slices: hits, shatter, and whatever the scene asked for
      let amount = st.glitch, seed = st.glitchSeed, bands = 2;
      if (hitAge < 0.18) { amount = Math.max(amount, 16 * (1 - hitAge / 0.18)); bands = 4; seed = 911; }
      if (shatter > 0.05) { amount = Math.max(amount, 24 * shatter); bands = 6; seed = 17; }
      const sec = st.section, sAge = sec ? t - sec.start : Infinity;
      if (sAge >= 0 && sAge < 0.14) { amount = Math.max(amount, 14); bands = Math.max(bands, 4); seed = sec.from; }
      if (amount > 0.5) {
        const k = Math.floor(t * 24), list = [];
        for (let i = 0; i < bands; i++) {
          const h = 4 + hash(seed, i, k) * 26, y = rect.t + hash(seed + 3, i, k) * (rect.h - h);
          list.push({ y, h, dx: (hash(seed + 7, i, k) * 2 - 1) * amount });
        }
        M.sliceBands(ctx, layer, dpr, list);
      }
      // the poster is physically cut along big lasers at the moment they fire
      let cuts = 0;
      for (const e of st.live) {
        if (e.type !== 'laser' || e.width < 12 || cuts >= 1) continue;
        const age = t - e.tHit;
        if (age < 0 || age > 0.16) continue;
        const l = laserLines(e, rect, t)[0];
        M.cutAlong(ctx, layer, dpr, l.x, l.y, l.ux, l.uy, 9 * (1 - age / 0.16));
        cuts++;
      }
    }
    if (st.motion) {
      // short local inversion where the player was struck / pierced (BG only — hazards keep their colour)
      const im = this.memo.impact;
      if (im && t - im.t >= 0 && t - im.t < (im.kind === 'just' ? 0.07 : 0.09)) {
        const r = im.kind === 'just' ? 30 : 38;
        M.invertRect(ctx, im.x - r, im.y - r, r * 2, r * 2);
      }
      // hard cut card on every section downbeat
      const sec = st.section;
      if (sec) {
        const age = t - sec.start, h = clamp(H * 0.11, 52, 88), y = st.cy - h / 2;
        const idx = s.track.sections.indexOf(sec) + 1;
        if (age >= 0 && age < 0.11) {
          ctx.save(); ctx.fillStyle = PAPER; ctx.fillRect(0, y, W, h); ctx.restore();
          const size = h * 1.32;
          M.cutText(ctx, sec.name, rect.l - 4, y + h * 0.98, size, { color: INK, clip: [0, y, W, h], squash: 0.78 });
          M.micro(ctx, `SECTION 0${idx} / BAR ${String(sec.from).padStart(2, '0')}`, rect.r, y + 12, { color: INK, align: 'right', alpha: 1, size: 8 });
        } else if (age >= 0.11 && age < 0.7) {
          const k = 1 - (age - 0.11) / 0.59, dx = -60 * ease((age - 0.11) / 0.59);
          ctx.save(); ctx.globalAlpha = 0.5 * k; ctx.fillStyle = PAPER; ctx.fillRect(0, y, W, 1); ctx.fillRect(0, y + h - 1, W, 1); ctx.restore();
          M.cutText(ctx, sec.name, rect.l - 4 + dx, y + h * 0.98, h * 1.32, { mode: 'stroke', alpha: 0.4 * k * st.calm, clip: [0, y, W, h], squash: 0.78 });
        }
      }
    }
  }

  // ------------------------------------------------------------------ hazards
  // Telegraph = white hairline over an ink halo (readable over type and cut cards).
  // Lethal = solid red, exact collision geometry, white marks only *outside* the shape.
  drawLaser(e, t, spb) {
    const { ctx, rect, W, H } = this, active = t >= e.tHit, lines = laserLines(e, rect, t);
    ctx.save();
    const band = (l, s0, s1, half) => {
      const nx = -l.uy * half, ny = l.ux * half;
      ctx.beginPath();
      ctx.moveTo(l.x + l.ux * s0 + nx, l.y + l.uy * s0 + ny); ctx.lineTo(l.x + l.ux * s1 + nx, l.y + l.uy * s1 + ny);
      ctx.lineTo(l.x + l.ux * s1 - nx, l.y + l.uy * s1 - ny); ctx.lineTo(l.x + l.ux * s0 - nx, l.y + l.uy * s0 - ny);
      ctx.closePath(); ctx.fill();
    };
    if (active) {
      const age = t - e.tHit, w = e.width;
      for (const l of lines) {
        const span = M.lineSpan(l.x, l.y, l.ux, l.uy, W, H, w + 8);
        if (!span) continue;
        const [s0, s1] = span;
        ctx.globalAlpha = 0.85; ctx.fillStyle = INK; band(l, s0, s1, w / 2 + 2);
        ctx.globalAlpha = 1; ctx.fillStyle = SIGNAL; band(l, s0, s1, w / 2);
        // cutting-mat ticks just outside both edges
        ctx.fillStyle = PAPER; ctx.globalAlpha = age < 0.12 ? 0.95 : 0.5;
        const nx = -l.uy, ny = l.ux, step = w >= 10 ? 22 : 34;
        for (let p = Math.ceil(s0 / step) * step; p < s1; p += step) {
          for (const sg of [-1, 1]) {
            const ox = l.x + l.ux * p + nx * sg * (w / 2 + 3), oy = l.y + l.uy * p + ny * sg * (w / 2 + 3);
            ctx.fillRect(ox - 1, oy - 1, 2, 2);
          }
        }
      }
    } else {
      const u = (t - e.tWarn) / (e.tHit - e.tWarn), left = e.tHit - t, near = left < spb;
      const k = near ? 1 - left / spb : 0;
      const len = Math.hypot(W, H) * 1.5;
      for (const l of lines) {
        const x1 = l.x - l.ux * len, y1 = l.y - l.uy * len, x2 = l.x + l.ux * len, y2 = l.y + l.uy * len;
        ctx.globalAlpha = 0.55; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.globalAlpha = 0.35 + 0.65 * u; ctx.strokeStyle = PAPER; ctx.lineWidth = 1;
        ctx.setLineDash(near ? [] : [6, 6]); ctx.lineDashOffset = -t * 40;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        // ruler ticks along the coming cut
        const span = M.lineSpan(l.x, l.y, l.ux, l.uy, W, H);
        if (span && lines.length <= 4) {
          ctx.globalAlpha = 0.45 * u; ctx.lineWidth = 1; ctx.setLineDash([]); ctx.beginPath();
          const nx = -l.uy, ny = l.ux, first = Math.ceil(span[0] / 16);
          for (let i = first; i * 16 < span[1]; i++) {
            const tl = i % 4 === 0 ? 5 : 2.5, px = l.x + l.ux * i * 16, py = l.y + l.uy * i * 16;
            ctx.moveTo(px - nx * tl, py - ny * tl); ctx.lineTo(px + nx * tl, py + ny * tl);
          }
          ctx.stroke();
        }
        if (near) {
          // pre-fire compression: the corridor squeezes onto the real width
          const off = e.width / 2 + 26 * (1 - ease(k));
          ctx.globalAlpha = 0.4 + 0.5 * k; ctx.setLineDash([2, 4]); ctx.lineDashOffset = 0;
          for (const sgn of [-1, 1]) {
            const ox = -l.uy * off * sgn, oy = l.ux * off * sgn;
            ctx.beginPath(); ctx.moveTo(x1 + ox, y1 + oy); ctx.lineTo(x2 + ox, y2 + oy); ctx.stroke();
          }
        }
      }
      if (e.sweep) {
        ctx.globalAlpha = 0.3 * u; ctx.setLineDash([4, 8]);
        for (const l of laserLines(e, rect, e.tEnd)) {
          ctx.beginPath(); ctx.moveTo(l.x - l.ux * len, l.y - l.uy * len);
          ctx.lineTo(l.x + l.ux * len, l.y + l.uy * len); ctx.stroke();
        }
      }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      // anchor: diamond with a countdown square inside, on an ink plate
      const { x, y } = lines[0], r = e.width > 8 ? 10 : 7;
      ctx.fillStyle = INK; dia(ctx, x, y, r + 2, true);
      ctx.strokeStyle = PAPER; ctx.lineWidth = 1; dia(ctx, x, y, r, false);
      const q = r * 0.7 * u; ctx.fillStyle = PAPER; ctx.fillRect(x - q / 2, y - q / 2, q, q);
      if (e.width >= 12 && u > 0.3) M.micro(ctx, `Ø${e.width} ${e.angles.map(a => String(a).padStart(3, '0')).join('/')}°`, x + r + 5, y - r - 2, { size: 7, alpha: 0.8 });
      if (e.phase && near) {
        // Outward chevrons mark a phase opportunity, with edges traced above.
        const { ux, uy } = lines[0];
        ctx.strokeStyle = SIGNAL;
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
    const x = cx - half, y = cy - half;
    ctx.save();
    if (t >= e.tHit) {
      const age = t - e.tHit;
      ctx.fillStyle = INK; ctx.globalAlpha = 0.85; ctx.fillRect(x - 2, y - 2, size + 4, size + 4);
      ctx.globalAlpha = 1; ctx.fillStyle = SIGNAL; ctx.fillRect(x, y, size, size);
      // print error: scan cut-outs and dropped pixels inside the tile
      ctx.fillStyle = INK;
      for (let i = -1; i <= 1; i++) ctx.fillRect(x + 3, cy + i * size / 5, size - 6, 1);
      for (let i = 0; i < 5; i++) {
        const px = x + 4 + hash(e.id, i) * (size - 10), py = y + 4 + hash(e.id, i, 3) * (size - 10);
        ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
      }
      // registration slip: white plate offset for the first instant, then crop marks
      ctx.strokeStyle = PAPER; ctx.lineWidth = 1;
      if (age < 0.1) { ctx.globalAlpha = 0.9; ctx.strokeRect(x - 4.5, y + 3.5, size, size); }
      ctx.globalAlpha = 0.85; M.brackets(ctx, x - 5, y - 5, size + 10, size + 10, Math.min(8, half));
    } else {
      const u = (t - e.tWarn) / (e.tHit - e.tWarn);
      ctx.globalAlpha = 0.14 * u + 0.04; ctx.fillStyle = M.texture(ctx, '/', PAPER, 6, 1); ctx.fillRect(x, y, size, size);
      ctx.globalAlpha = 0.5; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(x, y, size, size);
      ctx.strokeStyle = PAPER; ctx.lineWidth = 1; ctx.globalAlpha = 0.4 + 0.6 * u;
      ctx.setLineDash([4, 4]); ctx.strokeRect(x, y, size, size); ctx.setLineDash([]);
      ctx.globalAlpha *= 0.35; ctx.strokeRect(x + 3.5, y - 3.5, size, size); // mis-registered ghost
      ctx.globalAlpha = 0.4 + 0.6 * u;
      const c = Math.min(10, half * 0.5); // corner brackets
      ctx.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const bx = cx + sx * half, by = cy + sy * half;
        ctx.moveTo(bx, by - sy * c); ctx.lineTo(bx, by); ctx.lineTo(bx - sx * c, by);
      }
      ctx.stroke();
      ctx.fillStyle = PAPER; ctx.fillRect(x, cy + half + 3, size * u, 2); // countdown bar
      if (size >= 36) M.micro(ctx, `ERR.${String(e.id).padStart(3, '0')}`, x + 3, y + 9, { size: 7, alpha: 0.75 * u });
    }
    ctx.restore();
  }

  drawRing(e, t) {
    const { ctx, rect } = this;
    const [x, y] = toPx(rect, e.x, e.y), gap = e.gap * Math.PI / 180, half = e.half * Math.PI / 180;
    ctx.save();
    if (t >= e.tHit) {
      const r = Math.max(0, ringRadius(e, rect, t));
      ctx.lineCap = 'round';
      ctx.strokeStyle = INK; ctx.globalAlpha = 0.85; ctx.lineWidth = e.width + 4;
      ctx.beginPath(); ctx.arc(x, y, r, gap + half, gap + TAU - half); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = SIGNAL; ctx.lineWidth = e.width;
      ctx.beginPath(); ctx.arc(x, y, r, gap + half, gap + TAU - half); ctx.stroke();
      M.arc(ctx, x, y, r + e.width / 2 + 5, gap + half, gap + TAU - half, { alpha: 0.6, ticks: 10, tickLen: 3, width: 0.01 });
    } else {
      const r0 = e.r0 * Math.hypot(rect.w, rect.h);
      for (const k of [1, 0.56, 0.28]) {
        ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.globalAlpha = 0.5; ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(x, y, r0 * k, gap + half, gap + TAU - half); ctx.stroke();
        ctx.strokeStyle = PAPER; ctx.lineWidth = 1; ctx.globalAlpha = 1; ctx.setLineDash([5, 7]);
        ctx.beginPath(); ctx.arc(x, y, r0 * k, gap + half, gap + TAU - half); ctx.stroke();
      }
      ctx.setLineDash([]);
      M.arc(ctx, x, y, r0 + 6, gap + half, gap + TAU - half, { alpha: 0.5, ticks: 6, tickLen: 3, width: 0.01, majorEvery: 5 });
    }
    ctx.restore();
  }

  drawGate(e, t) {
    const { ctx, W, H, rect } = this, active = t >= e.tHit;
    const [lo, hi] = gateGap(e, rect, t);
    const width = gateWidth(e, rect);
    const vertical = e.axis === 'x';
    const y = rect.t + e.y * rect.h - width / 2, x = rect.l + e.x * rect.w - width / 2;
    const panels = vertical ? [[0, y, lo, width], [hi, y, W - hi, width]] : [[x, 0, width, lo], [x, hi, width, H - hi]];
    ctx.save();
    if (active) {
      ctx.globalAlpha = e.depth ? 0.62 : 1;
      ctx.fillStyle = SIGNAL; for (const p of panels) ctx.fillRect(...p);
      // shutter slats
      ctx.globalAlpha *= 0.45; ctx.fillStyle = M.texture(ctx, '-', INK, 6, 1);
      for (const p of panels) ctx.fillRect(...p);
      // the opening is framed in white: that is where to go
      ctx.globalAlpha = 0.95; ctx.fillStyle = PAPER;
      if (vertical) { ctx.fillRect(lo + 2, y - 6, 1, width + 12); ctx.fillRect(hi - 3, y - 6, 1, width + 12); }
      else { ctx.fillRect(x - 6, lo + 2, width + 12, 1); ctx.fillRect(x - 6, hi - 3, width + 12, 1); }
    } else {
      const u = (t - e.tWarn) / (e.tHit - e.tWarn);
      ctx.globalAlpha = 0.18 * u; ctx.fillStyle = M.texture(ctx, '-', PAPER, 5, 1);
      for (const p of panels) ctx.fillRect(...p);
      ctx.globalAlpha = 0.5; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      for (const p of panels) ctx.strokeRect(...p);
      ctx.strokeStyle = PAPER; ctx.lineWidth = 1; ctx.setLineDash([5, 7]); ctx.globalAlpha = 0.45 + 0.5 * u;
      for (const p of panels) ctx.strokeRect(...p);
      if (e.gapEnd != null) {
        const [from, to] = gateGap(e, rect, e.tEnd);
        ctx.globalAlpha *= 0.6;
        if (vertical) ctx.strokeRect(from, y, to - from, width);
        else ctx.strokeRect(x, from, width, to - from);
        // travel arrow for a sliding opening
        ctx.setLineDash([]); ctx.globalAlpha = 0.8 * u;
        const a0 = (lo + hi) / 2, a1 = (from + to) / 2, mid = vertical ? y + width / 2 : x + width / 2;
        ctx.beginPath();
        if (vertical) { ctx.moveTo(a0, mid); ctx.lineTo(a1, mid); ctx.moveTo(a1 - Math.sign(a1 - a0) * 6, mid - 4); ctx.lineTo(a1, mid); ctx.lineTo(a1 - Math.sign(a1 - a0) * 6, mid + 4); }
        else { ctx.moveTo(mid, a0); ctx.lineTo(mid, a1); ctx.moveTo(mid - 4, a1 - Math.sign(a1 - a0) * 6); ctx.lineTo(mid, a1); ctx.lineTo(mid + 4, a1 - Math.sign(a1 - a0) * 6); }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawOrb(e, t) {
    const { ctx, rect } = this, active = t >= e.tHit;
    const [x, y] = orbCenter(e, rect, t);
    ctx.save();
    if (!active) {
      ctx.strokeStyle = PAPER; ctx.globalAlpha = 0.45; ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let i = 1; i <= 10; i++) ctx.lineTo(...orbCenter(e, rect, e.tHit + (e.tEnd - e.tHit) * i / 10));
      ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(x, y, e.radius, 0, TAU); ctx.stroke();
      M.crosshair(ctx, x, y, e.radius + 6, { gap: e.radius + 1, alpha: 0.8 });
    } else {
      for (let k = 3; k >= 1; k--) { // vector ghosts along the path
        const [gx, gy] = orbCenter(e, rect, t - k * 0.045);
        ctx.globalAlpha = 0.18 * (4 - k); ctx.strokeStyle = PAPER; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(gx, gy, e.radius, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 0.85; ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, e.radius + 2, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = SIGNAL; ctx.beginPath(); ctx.arc(x, y, e.radius, 0, TAU); ctx.fill();
      ctx.fillStyle = INK; ctx.fillRect(x - e.radius * 0.6, y - 0.5, e.radius * 1.2, 1); ctx.fillRect(x - 0.5, y - e.radius * 0.6, 1, e.radius * 1.2);
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ player
  /** Dash = vector tear: speed lines + scan-distorted ghosts from the dash origin. */
  drawTear(s, t, st) {
    const { ctx } = this, p = s.player;
    if (!st.motion || !(t >= p.dashAt) || t > p.dashUntil + 0.16 || p.fromX == null) return;
    const after = Math.max(0, t - p.dashUntil), k = 1 - after / 0.16;
    const x0 = p.fromX, y0 = p.fromY, dx = p.x - x0, dy = p.y - y0, len = Math.hypot(dx, dy);
    if (len < 4) return;
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    ctx.save(); ctx.lineWidth = 1; ctx.strokeStyle = PAPER; ctx.fillStyle = PAPER;
    for (const [o, a] of [[-7, 0.35], [0, 0.8], [7, 0.35], [-13, 0.18], [13, 0.18]]) {
      const cut = 0.12 + hash(o + 20, Math.floor(p.dashAt * 50)) * 0.3; // tear starts at different points
      ctx.globalAlpha = a * k; ctx.beginPath();
      ctx.moveTo(x0 + dx * cut + nx * o, y0 + dy * cut + ny * o); ctx.lineTo(p.x - ux * 16 + nx * o, p.y - uy * 16 + ny * o); ctx.stroke();
    }
    // scan strips: horizontal slivers displaced across the path
    const seed = Math.floor(p.dashAt * 50);
    for (let i = 0; i < 9; i++) {
      const q = (i + 0.5) / 9, sx = x0 + dx * q, sy = y0 + dy * q;
      const w = 10 + hash(seed, i) * 22, off = (hash(seed, i, 4) * 2 - 1) * 10;
      ctx.globalAlpha = (0.25 + 0.5 * q) * k;
      ctx.fillRect(sx - w / 2 + off, sy + (hash(seed, i, 9) * 2 - 1) * 8, w, i % 3 ? 1 : 2);
    }
    // ghost reticles
    for (const q of [0.3, 0.6]) M.brackets(ctx, x0 + dx * q - 12, y0 + dy * q - 12, 24, 24, 5, { alpha: 0.35 * k * q });
    ctx.restore();
  }

  drawPlayer(s, t, st) {
    const { ctx, rect } = this, p = s.player, dashing = t < p.dashUntil && t >= p.dashAt;
    const pulse = st.motion ? (1 - st.d.phase) ** 4 : 0;
    const R = (dashing ? 19 : 14) + pulse * 2.5;
    ctx.save();
    // reticle: square brackets + hairline cross, rotating a quarter turn per bar on the beat
    const rot = st.motion ? (Math.floor(st.d.beatFloat) % 4) * Math.PI / 8 * (st.d.beatFloat > 0 ? 1 : 0) : 0;
    ctx.translate(p.x, p.y); ctx.rotate(rot);
    M.brackets(ctx, -R, -R, R * 2, R * 2, 5, { alpha: 0.95, width: 1.25 });
    ctx.globalAlpha = 0.5; ctx.fillStyle = PAPER;
    ctx.fillRect(-R - 6, -0.5, 4, 1); ctx.fillRect(R + 2, -0.5, 4, 1); ctx.fillRect(-0.5, -R - 6, 1, 4); ctx.fillRect(-0.5, R + 2, 1, 4);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = t < (s.mercyUntil ?? -Infinity) ? (Math.floor(t * 20) % 2 ? 0.35 : 0.7) : 1;
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(p.x, p.y, CORE + 2, 0, TAU); ctx.fill();
    ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(p.x, p.y, CORE, 0, TAU); ctx.fill();
    ctx.fillStyle = INK; ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
    ctx.restore();
    if (dashing) { ctx.save(); ctx.strokeStyle = SIGNAL; ctx.lineWidth = 1.5; dia(ctx, p.x, p.y, 11, false); ctx.restore(); }
    if (!st.low) {
      const nx = (p.x - rect.l) / rect.w, ny = (p.y - rect.t) / rect.h;
      M.micro(ctx, `${nx.toFixed(2)}·${ny.toFixed(2)}`, p.x + R + 4, p.y + R + 8, { size: 7, alpha: 0.5 });
    }
  }
}

function dia(ctx, x, y, r, fill) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); if (fill) ctx.fill(); else ctx.stroke(); }
