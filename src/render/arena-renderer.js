// Canvas renderer for chart playback. Pure function of (song time, state) apart from short-lived
// FX memory (particles, HUD counters) — it never advances time itself, so it can be driven by
// Conductor.audibleTime() in the game, in the preview, or by a fixed clock in tools/frames.html.
//
// Layer stack (bottom → top). Only BG/MID are ever displaced or masked by FX, so what is drawn
// on the hazard layer is always exactly where geometry.js says it is.
//
//   BG      ground colour (scheme), grid, coordinate furniture        paintScene / drawSpace / drawFurniture
//   MID     section composition + typography (track presentation)    presentation.draw
//   MID-FX  section mask transitions, glitch slices, laser cuts       paintScene ×2 / drawMidFX
//   HAZARD  telegraph (scheme line + halo) → lethal (hazard pattern)  drawLaser / Block / Ring / Gate / Orb
//   FX      dash tear, pixel shards, player                           drawTear / drawParticles / drawPlayer
//   HUD     poster HUD                                                poster-hud.js
//
// Hazard pattern (identical on every ground): SIGNAL fill + ink 45° stripes + ink contour +
// paper outer contour. Decoration never uses that combination.
import { arenaRect, laserLines, blockCentre, blockHalf, isZone, openCells, ringRadius, toPx, gateGap, gateWidth, orbCenter, CORE } from '../chart/geometry.js';
import { chartTimeline } from '../chart/timeline.js';
import * as M from './motifs.js';
import * as S from './shapes.js';
import * as T from './lettering.js';
import { drawHUD } from './poster-hud.js';
import { drawPulseNotes } from './pulse-notes.js';
import { drawResyncNotes } from './resync-notes.js';
import { expoOut } from './motion.js';
import { contrast } from './theme.js';
import { ResonanceField, normalizeResonanceEvent } from './creative-lib.js';

export const PALETTE = { bg: M.INK, fg: M.PAPER, acc: M.SIGNAL };
const { INK, PAPER, SIGNAL, TAU, clamp, ease, hash } = M;

/** The track's accent (detail colour) and hazard fill — see src/render/theme.js. */
export const accentOf = track => track?.theme?.accent ?? SIGNAL;
export const hazardOf = track => track?.theme?.hazard ?? SIGNAL;

/** '÷2', '÷4', '÷8' — how finely a zone divides the arena (its share of the area, rounded). */
const zoneTag = e => `÷${Math.max(1, Math.round(1 / (e.w * e.h)))}`;

export const sectionAt = (track, t) => track.sections.find(x => t >= x.start && t < x.end) ?? null;

export class ArenaRenderer {
  constructor(canvas) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false });
    this.particles = Array.from({ length: 72 }, () => ({ until: -Infinity }));
    this.particleCursor = 0;
    this.ripples = Array.from({ length: 12 }, () => ({ until: -Infinity }));
    this.rippleCursor = 0;
    this.W = 390; this.H = 600; this.dpr = 1; this.rect = arenaRect(390, 600);
    this.memo = {};
    this.resonance = new ResonanceField();
    this.resonanceEvents = [];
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

  reset() {
    this.resetEffects();
  }

  resetEffects() {
    for (const p of this.particles) p.until = -Infinity;
    for (const r of this.ripples) r.until = -Infinity;
    this.memo = {};
    this.resonance?.clear();
    this.resonanceEvents = [];
  }

  /**
   * Feed a normalized (or raw) player feedback event into the visual ResonanceField.
   * Purely visual and post-judgement — never modifies gameplay timing or scoring.
   */
  resonate(feedbackEvent, metaOrOpts = null, opts = null) {
    let meta = null;
    let ctxOpts = opts;
    if (ctxOpts == null && metaOrOpts && typeof metaOrOpts === 'object') {
      const hasCtxKey = ['trackId', 'root', 'combo', 't', 'player', 'rect'].some(k => k in metaOrOpts);
      if (hasCtxKey) ctxOpts = metaOrOpts;
      else meta = metaOrOpts;
    } else {
      meta = metaOrOpts;
    }
    const normalized = normalizeResonanceEvent(feedbackEvent, {
      ...(ctxOpts ?? {}),
      meta,
      rect: ctxOpts?.rect ?? this.rect,
    });
    const entry = this.resonance.trigger(normalized, { rect: this.rect });
    this.resonanceEvents.push(entry);
    while (this.resonanceEvents.length > this.resonance.maxEvents) this.resonanceEvents.shift();
    return entry;
  }

  /** Judgement feedback from StageRun: pixel shards + a remembered event for local FX. */
  burst(x, y, t, kind, low) {
    if (kind === 'just' || kind === 'hit') this.memo.impact = { kind, t, x, y };
    if (!low && (kind === 'just' || kind === 'good')) {
      const rp = this.ripples[this.rippleCursor++ % this.ripples.length];
      rp.x = x; rp.y = y; rp.start = t; rp.until = t + (kind === 'just' ? 0.34 : 0.24);
      rp.maxR = kind === 'just' ? 44 : 28; rp.hot = kind === 'just';
    }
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

  drawParticles(t, sch) {
    const { ctx } = this;
    ctx.save(); ctx.lineWidth = 1;
    // Player-triggered resonance ripples (distinct from automatic music world motion)
    for (const rp of this.ripples) {
      if (t < rp.start || t >= rp.until || !Number.isFinite(rp.until)) continue;
      const u = (t - rp.start) / (rp.until - rp.start), fade = 1 - ease(u);
      const r = 10 + expoOut(u) * rp.maxR;
      ctx.globalAlpha = (rp.hot ? 0.42 : 0.26) * fade;
      ctx.strokeStyle = rp.hot ? (contrast(this.accent ?? SIGNAL, sch.bg) < 3 ? sch.fg : this.accent ?? SIGNAL) : sch.fg;
      ctx.lineWidth = rp.hot ? 1.5 : 1;
      ctx.beginPath(); ctx.arc(rp.x, rp.y, r, 0, TAU); ctx.stroke();
    }
    ctx.lineWidth = 1;
    for (const p of this.particles) {
      if (t < p.start || t >= p.until || !Number.isFinite(p.until)) continue;
      const age = t - p.start, k = 1 - age / (p.until - p.start);
      const x = Math.round((p.x + p.dx * age) / 2) * 2, y = Math.round((p.y + p.dy * age) / 2) * 2;
      ctx.globalAlpha = k;
      ctx.fillStyle = ctx.strokeStyle = p.hot ? this.accent ?? SIGNAL : sch.fg;
      if (p.ring) ctx.strokeRect(x + 0.5, y + 0.5, p.size + 2, p.size + 2); else ctx.fillRect(x, y, p.size, p.size);
    }
    ctx.restore();
  }

  /**
   * @param {number} t   song time (s)
   * @param {object} s   { track, flash, low, reduced, bass, player?, hud?, lastHitT?, clearT?, mercyUntil?, invertUntil? }
   */
  draw(t, s) {
    const main = this.ctx, { W, H, rect } = this, tr = s.track, tempo = tr.tempo, spb = tempo.spb(0);
    const geometryClock=tr.rhythmRules==='resync-1'?tempo:spb;
    const pres = tr.presentation;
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
    const section = sectionAt(tr, t);
    const st = {
      W, H, rect, d, spb, space, effects, live, motion, rich, low: !!s.low, layered, dpr: this.dpr,
      calm: clamp(1 - pressure * 0.065, 0.42, 1),
      section, cx: rect.l + rect.w / 2, cy: rect.t + rect.h / 2,
      glitch: 0, glitchSeed: 0, band: { top: null, bottom: null },
      scheme: S.schemeFor(pres?.scheme?.(section, t) ?? 'dark', tr.theme),
    };
    const scheme = st.scheme;
    st.accent = this.accent = accentOf(tr);
    this.hazard = hazardOf(tr);

    // ---- BG + MID, with a mask transition at section starts
    const ctx = layered ? this.layerCtx : main;
    this.ctx = ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    const hitAge = t - (s.lastHitT ?? -Infinity);
    const shatter = space?.mode === 'shatter' ? Math.max(0, 1 - (t - space.tHit) / 0.33) : 0;
    st.shake = rich ? Math.max(shatter * 6, Math.max(0, 1 - hitAge / 0.23) * 7) : 0;
    const tx = this.transition(t, s, st);
    if (!tx) this.paintScene(ctx, t, s, st, section);
    else {
      this.paintScene(ctx, t, s, st, tx.from);
      ctx.save();
      if (tx.fade) ctx.globalAlpha = tx.u;
      else if (tx.clip) ctx.clip(tx.clip);
      else { ctx.beginPath(); tx.mask(ctx); ctx.clip(); }
      this.paintScene(ctx, t, s, st, tx.to);
      ctx.restore();
      if (!tx.fade && tx.edge) tx.edge(ctx);
    }
    st.scheme = scheme;
    if (!pres?.ownsText) this.drawText(t, s, st);
    this.ctx = main;
    main.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    main.globalCompositeOperation = 'source-over'; main.globalAlpha = 1;
    if (layered) { main.save(); main.setTransform(1, 0, 0, 1, 0, 0); main.drawImage(this.layer, 0, 0); main.restore(); }
    this.drawMidFX(t, s, st, hitAge, shatter);
    if (s.hud) this.drawComboStamp(t, s, st);

    // ---- HAZARDS
    // E2: while a division is telegraphed, the cells it leaves open are marked first (under it)
    if (!cleared) {
      const zones = live.filter(isZone);
      if (zones.some(e => t < e.tHit)) this.drawOpenCells(zones, t, geometryClock, scheme);
    }
    if (!cleared) for (const e of live) {
      if (e.echoIndex > 0 && t < e.tHit && t < Math.min(e.echoOriginHit ?? e.tWarn, e.tHit - 0.55)) continue;
      if (e.type === 'laser') this.drawLaser(e, t, spb, scheme);
      else if (e.type === 'block') this.drawBlock(e, t, geometryClock, scheme);
      else if (e.type === 'ring') this.drawRing(e, t, scheme);
      else if (e.type === 'gate') this.drawGate(e, t, scheme);
      else if (e.type === 'orb') this.drawOrb(e, t, scheme);
    }

    if(tr.rhythmRules==='resync-1')drawResyncNotes(main,rect,t,s,st);
    else drawPulseNotes(main, rect, t, s, st, accentOf(tr));

    // ---- FX + player
    if (s.player) this.drawTear(s, t, st);
    if (motion) this.drawParticles(t, scheme);
    if (s.player) this.drawPlayer(s, t, st);

    // ---- stage entry (the album breaking into the stage during the count-in), under the HUD
    if (s.entry) { main.save(); main.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); s.entry(main, W, H); main.restore(); }

    // ---- HUD
    drawHUD(this, t, s, st);

    // Full-field inversion is opt-in and limited to a single chart accent.
    if (s.flash && s.invertUntil != null && t < s.invertUntil) M.invertRect(main, 0, 0, W, H);

    this.resonance.prune(t);
    if (this.resonanceEvents.length) {
      const liveSeqs = new Set(this.resonance.items.map(it => it.seq));
      this.resonanceEvents = this.resonanceEvents.filter(ev => liveSeqs.has(ev.seq));
    }
  }

  /**
   * Combo milestone (10, then every 25): a huge wire numeral behind the hazards for two beats.
   * It is MID-layer decoration — never over an attack — and its accent plate is a deep tint.
   */
  drawComboStamp(t, s, st) {
    const { ctx, rect } = this, combo = s.hud.combo ?? 0, memo = this.memo;
    if (combo !== memo.stampCombo) {
      if (combo > (memo.stampCombo ?? 0) && (combo === 10 || (combo >= 25 && combo % 25 === 0))) memo.stamp = { n: combo, t };
      if (combo === 0) memo.stamp = null;
      memo.stampCombo = combo;
    }
    const m = memo.stamp, age = m ? t - m.t : Infinity, dur = 2 * st.spb;
    if (!m || age < 0 || age >= dur) return;
    const k = age / dur, text = `×${m.n}`, size = T.fit(text, rect.h * 0.3, rect.w * 0.86);
    const grow = st.motion ? 1 + 0.06 * expoOut(k * 3) : 1, fade = 1 - ease(Math.max(0, k - 0.5) / 0.5), sz = size * grow;
    const x = st.cx, y = st.cy - sz / 2;
    T.draw(ctx, text, x + 6, y + 6, { size: sz, align: 'center', color: accentOf(s.track), alpha: S.DEEP * fade });
    T.draw(ctx, text, x, y, { size: sz, align: 'center', color: st.scheme.fg, mode: 'wire', lineWidth: 1.5, alpha: 0.75 * fade,
      part: st.motion && k < 0.12 ? (gi, pi) => ({ dy: (hash(gi, pi) - 0.5) * 40 * (1 - k / 0.12) }) : null });
    M.micro(ctx, `SYNC CHAIN ×${m.n}`, x, y + sz + 14, { size: 8, weight: 800, align: 'center', alpha: 0.9 * fade, color: st.scheme.fg });
  }

  /** Section mask transition, or null. Reduced motion turns a ground change into a cross-fade. */
  transition(t, s, st) {
    const tr = s.track, sec = st.section, pres = tr.presentation, spec = sec && pres?.transitions?.[sec.id];
    if (!spec) return null;
    const dur = spec.beats * st.spb, age = t - sec.start;
    if (age < 0 || age >= dur) return null;
    const from = tr.sections[tr.sections.indexOf(sec) - 1];
    if (!from) return null;
    const u = age / dur, { W, H, cx, cy } = st;
    const regrounds = (pres.scheme?.(from, t) ?? 'dark') !== (pres.scheme?.(sec, t) ?? 'dark');
    if (!st.motion) return regrounds ? { from, to: sec, u: ease(u), fade: true } : null;
    const k = ease(u);
    if (spec.mask === 'diagonal') return { from, to: sec, u, mask: c => S.diagonalPath(c, W, H, k), edge: c => this.maskEdge(c, () => S.diagonalPath(c, W, H, k)) };
    if (spec.mask === 'blinds') return { from, to: sec, u, mask: c => S.blindsPath(c, W, H, 9, u, 0.55) };
    if (spec.mask === 'iris') {
      const r = Math.hypot(W, H) * 0.6 * (u ** 1.6);
      const circle = c => { c.moveTo(cx + r, cy); c.arc(cx, cy, r, 0, TAU); };
      return { from, to: sec, u, mask: circle, edge: c => this.maskEdge(c, () => circle(c)) };
    }
    if (spec.mask === 'type') {
      // the next scene is seen through its own word, which grows until it covers the field
      const size = H * (0.16 + 9 * u ** 3), word = spec.word ?? sec.name;
      const path = T.wordPath(word, cx, cy - size / 2, size, { aspect: 0.72, align: 'center' });
      return { from, to: sec, u, clip: path, edge: c => { c.save(); c.strokeStyle = st.accent; c.lineWidth = 3; c.stroke(path); c.restore(); } };
    }
    return null;
  }

  maskEdge(c, build) {
    c.save(); c.strokeStyle = this.accent ?? SIGNAL; c.lineWidth = 4; c.beginPath(); build(); c.stroke(); c.restore();
  }

  /** One complete BG+MID painting of a section in its own scheme. */
  paintScene(ctx, t, s, st, sec) {
    const tr = s.track, prev = st.scheme;
    const sch = S.schemeFor(tr.presentation?.scheme?.(sec, t) ?? 'dark', tr.theme);
    st.scheme = sch;
    ctx.save();
    ctx.fillStyle = sch.bg; ctx.fillRect(0, 0, this.W, this.H);
    if (st.shake > 0.2) ctx.translate((hash(Math.floor(t * 60)) - 0.5) * st.shake, (hash(Math.floor(t * 60), 7) - 0.5) * st.shake);
    this.drawSpace(t, s, st.d, st.spb, st.space, st.effects, sch);
    tr.presentation?.draw(ctx, this.rect, t, s, st.d, st.space, st.effects, st, sec);
    const activeResonance = this.resonance.active(t);
    const resonanceHandled = tr.presentation?.onResonance?.(ctx, this.rect, t, st, activeResonance, this.resonance);
    if (resonanceHandled !== true) {
      this.resonance.draw(ctx, this.rect, t, {
        bg: sch.bg,
        fg: sch.fg,
        accent: st.accent ?? this.accent,
        hazard: this.hazard,
        second: tr.theme?.second,
        scheme: sch,
      }, {
        reducedMotion: !st.motion,
        low: st.low,
        calm: st.calm,
      });
    }
    this.drawFurniture(t, s, st, sch, sec);
    ctx.restore();
    st.scheme = prev;
  }

  // ------------------------------------------------------------------ BG: space
  drawSpace(t, s, d, spb, sp, effects, sch) {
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
    if (mode === 'drift') { gap = 36; alpha = 0.08; drift = 1; }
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
    ctx.strokeStyle = S.tint(sch, clamp(alpha, 0, 0.3)); ctx.lineWidth = 1;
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
      if (!s.low) {
        ctx.fillStyle = S.tint(sch, clamp(alpha * 3.2, 0, 0.5));
        const g4 = gap * 4;
        for (let x = -Math.ceil(R / g4) * g4; x <= R; x += g4) for (let y = -Math.ceil(R / g4) * g4; y <= R; y += g4) {
          if (Math.abs(x) > W || Math.abs(y) > H) continue;
          ctx.fillRect(x - 3, y - 0.5, 7, 1); ctx.fillRect(x - 0.5, y - 3, 1, 7);
        }
      }
      ctx.restore();
    }
    ctx.strokeStyle = S.tint(sch, clamp(alpha * 2.2, 0, 0.5));
    ctx.beginPath(); ctx.moveTo(-R, 0); ctx.lineTo(R, 0); ctx.moveTo(0, -R); ctx.lineTo(0, R); ctx.stroke();
    ctx.fillStyle = S.tint(sch, clamp(alpha * 3, 0, 0.6));
    for (let k = -8; k <= 8; k++) { if (!k) continue; const big = k % 2 === 0; ctx.fillRect(k * gap - 0.5, big ? -4 : -2, 1, big ? 8 : 4); ctx.fillRect(big ? -4 : -2, k * gap - 0.5, big ? 8 : 4, 1); }
    if (mode === 'invert-grid' && u < spb && s.flash) {
      ctx.fillStyle = S.tint(sch, 0.16 * (1 - u / spb));
      for (let x = -4; x <= 4; x++) for (let y = -6; y <= 6; y++) if ((x + y) & 1) ctx.fillRect(x * gap, y * gap, gap, gap);
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ BG: poster furniture
  drawFurniture(t, s, st, sch, sec) {
    const { ctx, rect, W } = this, sp = st.space, tr = s.track, fg = sch.fg;
    let a = (t < 0 ? 0.6 : 1) * (tr.presentation?.furniture?.(sec, t, st) ?? 1), keep = 1, drift = 0;
    if (sp?.mode === 'void') a *= 0.25;
    if (sp?.mode === 'collapse') { const u = ease((t - sp.tHit) / ((sp.dur || 16) * st.spb)); keep = 1 - u * 0.95; drift = u * 26; }
    if (a <= 0.01) return;
    const seed = 41;
    M.frame(ctx, rect.l, rect.t, rect.w, rect.h, { segs: 6, gapFrac: 0.08, drift, keep, seed, alpha: 0.22 * a, color: fg });
    M.ruler(ctx, rect.l, rect.t, rect.w, { step: rect.w / 40, major: 5, tick: 3, majorTick: 7, alpha: 0.45 * a, labels: !s.low, keep, seed: seed + 1, labelEvery: 2, color: fg });
    M.ruler(ctx, rect.l, rect.t, rect.h, { vertical: true, step: rect.w / 40, major: 5, tick: 3, majorTick: 7, alpha: 0.45 * a, labels: !s.low, keep, seed: seed + 2, labelEvery: 2, color: fg });
    M.ruler(ctx, rect.r, rect.t, rect.h, { vertical: true, side: -1, step: rect.w / 20, major: 4, tick: 2, majorTick: 5, alpha: 0.3 * a, keep, seed: seed + 3, color: fg });
    for (const [x, y, i] of [[rect.l, rect.t, 0], [rect.r, rect.t, 1], [rect.l, rect.b, 2], [rect.r, rect.b, 3]]) {
      if (keep < 1 && hash(seed, i, 77) > keep) continue;
      M.registration(ctx, x, y, 6, { alpha: 0.6 * a, color: fg });
    }
    const b = st.d;
    const label = `${tr.no} ${tr.title} — ${tr.key ?? ''} — ${tr.bpm} BPM — ${sec ? sec.name : t < 0 ? 'SYNC' : 'EOT'} — ${String(Math.max(1, b.bar)).padStart(2, '0')}.${t < 0 ? 0 : b.beat}`;
    M.micro(ctx, label, W - 5, rect.t + 14, { rotate: Math.PI / 2, size: 7, alpha: 0.5 * a, color: fg });
  }

  // ------------------------------------------------------------------ MID: generic typography
  /** Chart text events in NP GRID — used by tracks whose presentation does not own its type. */
  drawText(t, s, st) {
    const { ctx, W, rect } = this, spb = st.spb, fg = st.scheme.fg;
    for (const e of st.effects) {
      if (e.type !== 'text') continue;
      if (e.tHit > t) break;
      const u = t - e.tHit, dur = (e.dur || 2) * spb;
      if (u > dur) continue;
      const life = u / dur, fade = life < 0.85 ? 1 : 1 - (life - 0.85) / 0.15;
      if (e.style === 'type' || e.style === 'scroll') {
        M.micro(ctx, e.text.slice(0, Math.floor(u * 28)), rect.l + 20, rect.t + 24, { size: 12, weight: 700, alpha: 0.9 * fade, color: fg });
        continue;
      }
      const size = T.fit(e.text, rect.h * 0.3, rect.w * 0.95);
      T.draw(ctx, e.text, W / 2, st.cy, { size, align: 'center', valign: 'middle', color: fg, alpha: 0.6 * fade * st.calm, mode: 'stencil' });
    }
  }

  // ------------------------------------------------------------------ MID-FX
  drawMidFX(t, s, st, hitAge, shatter) {
    const { ctx, layer, dpr, rect } = this;
    if (st.layered) {
      let amount = st.glitch, seed = st.glitchSeed, bands = 2;
      if (hitAge < 0.18) { amount = Math.max(amount, 16 * (1 - hitAge / 0.18)); bands = 4; seed = 911; }
      if (shatter > 0.05) { amount = Math.max(amount, 24 * shatter); bands = 6; seed = 17; }
      if (amount > 0.5) {
        const k = Math.floor(t * 24), list = [];
        for (let i = 0; i < bands; i++) {
          const h = 4 + hash(seed, i, k) * 26, y = rect.t + hash(seed + 3, i, k) * (rect.h - h);
          list.push({ y, h, dx: (hash(seed + 7, i, k) * 2 - 1) * amount });
        }
        M.sliceBands(ctx, layer, dpr, list);
      }
      // big lasers physically cut the poster (and the lettering on it) as they fire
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
      const im = this.memo.impact;
      if (im && t - im.t >= 0 && t - im.t < (im.kind === 'just' ? 0.07 : 0.09)) {
        const r = im.kind === 'just' ? 30 : 38;
        // A presentation may draw its own impact mark and return true (TR05: on photo paper the
        // inverted square is an ink flash at every PERFECT); otherwise the square is inverted.
        if (!s.track.presentation?.impact?.(ctx, im, t - im.t, r, st)) M.invertRect(ctx, im.x - r, im.y - r, r * 2, r * 2);
      }
    }
  }

  // ------------------------------------------------------------------ hazards
  /** Lethal surface: paper rim, ink rim, signal body, ink caution stripes. */
  lethal(shape, ctx = this.ctx) {
    ctx.save();
    ctx.fillStyle = PAPER; shape(3); ctx.fill();
    ctx.fillStyle = INK; shape(2); ctx.fill();
    ctx.fillStyle = this.hazard ?? SIGNAL; shape(0); ctx.fill();
    ctx.globalAlpha = 0.34; ctx.fillStyle = M.texture(ctx, '/', INK, 7, 2); shape(0); ctx.fill();
    ctx.restore();
  }

  drawLaser(e, t, spb, sch) {
    const { ctx, rect, W, H } = this, active = t >= e.tHit, lines = laserLines(e, rect, t);
    ctx.save();
    if (active) {
      const age = t - e.tHit, w = e.width;
      for (const l of lines) {
        const span = M.lineSpan(l.x, l.y, l.ux, l.uy, W, H, w + 8);
        if (!span) continue;
        const [s0, s1] = span;
        this.lethal(grow => {
          const half = w / 2 + grow, nx = -l.uy * half, ny = l.ux * half;
          ctx.beginPath();
          ctx.moveTo(l.x + l.ux * s0 + nx, l.y + l.uy * s0 + ny); ctx.lineTo(l.x + l.ux * s1 + nx, l.y + l.uy * s1 + ny);
          ctx.lineTo(l.x + l.ux * s1 - nx, l.y + l.uy * s1 - ny); ctx.lineTo(l.x + l.ux * s0 - nx, l.y + l.uy * s0 - ny); ctx.closePath();
        });
        if (age < 0.12) { // impact: rim ticks
          ctx.fillStyle = sch.fg; const nx = -l.uy, ny = l.ux;
          for (let p = Math.ceil(s0 / 22) * 22; p < s1; p += 22) for (const sg of [-1, 1]) {
            ctx.fillRect(l.x + l.ux * p + nx * sg * (w / 2 + 6) - 1.5, l.y + l.uy * p + ny * sg * (w / 2 + 6) - 1.5, 3, 3);
          }
        }
      }
    } else {
      const u = (t - e.tWarn) / (e.tHit - e.tWarn), left = e.tHit - t, near = left < spb;
      const k = near ? 1 - left / spb : 0;
      const len = Math.hypot(W, H) * 1.5;
      for (const l of lines) {
        const x1 = l.x - l.ux * len, y1 = l.y - l.uy * len, x2 = l.x + l.ux * len, y2 = l.y + l.uy * len;
        ctx.globalAlpha = 0.7; ctx.strokeStyle = sch.bg; ctx.lineWidth = 4; ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.globalAlpha = 0.45 + 0.55 * u; ctx.strokeStyle = sch.fg; ctx.lineWidth = near ? 1.5 : 1;
        ctx.setLineDash(near ? [] : [6, 6]); ctx.lineDashOffset = -t * 40;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        const span = M.lineSpan(l.x, l.y, l.ux, l.uy, W, H);
        if (span && lines.length <= 4) {
          ctx.globalAlpha = 0.5 * u; ctx.lineWidth = 1; ctx.setLineDash([]); ctx.beginPath();
          const nx = -l.uy, ny = l.ux, first = Math.ceil(span[0] / 16);
          for (let i = first; i * 16 < span[1]; i++) {
            const tl = i % 4 === 0 ? 5 : 2.5, px = l.x + l.ux * i * 16, py = l.y + l.uy * i * 16;
            ctx.moveTo(px - nx * tl, py - ny * tl); ctx.lineTo(px + nx * tl, py + ny * tl);
          }
          ctx.stroke();
        }
        if (near) { // pre-fire compression onto the real width
          const off = e.width / 2 + 26 * (1 - ease(k));
          ctx.globalAlpha = 0.45 + 0.5 * k; ctx.setLineDash([2, 4]); ctx.lineDashOffset = 0;
          for (const sgn of [-1, 1]) {
            const ox = -l.uy * off * sgn, oy = l.ux * off * sgn;
            ctx.beginPath(); ctx.moveTo(x1 + ox, y1 + oy); ctx.lineTo(x2 + ox, y2 + oy); ctx.stroke();
          }
        }
      }
      if (e.sweep || e.slide) {
        ctx.globalAlpha = 0.38 * u; ctx.setLineDash([4, 8]); ctx.strokeStyle = sch.fg; ctx.lineWidth = 1.25;
        for (const l of laserLines(e, rect, e.tEnd)) {
          ctx.beginPath(); ctx.moveTo(l.x - l.ux * len, l.y - l.uy * len); ctx.lineTo(l.x + l.ux * len, l.y + l.uy * len); ctx.stroke();
        }
      }
      if (e.slide) {
        const endLine = laserLines(e, rect, e.tEnd)[0];
        const sx = lines[0].x, sy = lines[0].y, ex = endLine.x, ey = endLine.y;
        const ddx = ex - sx, ddy = ey - sy, dl = Math.hypot(ddx, ddy);
        if (dl > 8) {
          const ux = ddx / dl, uy = ddy / dl, nx = -uy, ny = ux;
          ctx.setLineDash([]); ctx.globalAlpha = 0.75 * u; ctx.strokeStyle = sch.bg; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.globalAlpha = 0.85 * u; ctx.strokeStyle = sch.fg; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey);
          ctx.moveTo(ex - ux * 7 + nx * 5, ey - uy * 7 + ny * 5); ctx.lineTo(ex, ey);
          ctx.lineTo(ex - ux * 7 - nx * 5, ey - uy * 7 - ny * 5);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
      const { x, y } = lines[0], r = e.width > 8 ? 10 : 7;
      ctx.fillStyle = sch.bg; dia(ctx, x, y, r + 2.5, true);
      ctx.strokeStyle = sch.fg; ctx.lineWidth = 1.25; dia(ctx, x, y, r, false);
      const q = r * 0.7 * u; ctx.fillStyle = this.hazard; ctx.fillRect(x - q / 2, y - q / 2, q, q);
      if (e.echoCount > 0 && u > 0.2) {
        const tag = e.echoIndex > 0 ? `ECHO ${e.echoIndex}/${e.echoCount}` : `ECHO ×${e.echoCount + 1}`;
        M.micro(ctx, tag, x + r + 5, y + r + 6, { size: 7, weight: 800, alpha: 0.9, color: sch.fg });
      }
      if (e.width >= 12 && u > 0.3) M.micro(ctx, `Ø${e.width} ${e.angles.map(a => String(a).padStart(3, '0')).join('/')}°`, x + r + 5, y - r - 2, { size: 7, alpha: 0.85, color: sch.fg });
      if (e.phase && near) {
        const { ux, uy } = lines[0];
        ctx.strokeStyle = this.hazard; ctx.lineWidth = 2;
        for (const sign of [-1, 1]) {
          const ox = x - uy * sign * (e.width / 2 + 12), oy = y + ux * sign * (e.width / 2 + 12);
          ctx.beginPath();
          ctx.moveTo(ox - ux * 6 + uy * sign * 5, oy - uy * 6 - ux * sign * 5); ctx.lineTo(ox, oy);
          ctx.lineTo(ox + ux * 6 + uy * sign * 5, oy + uy * 6 - ux * sign * 5); ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  drawBlock(e, t, spb, sch) {
    const { ctx, rect } = this, zone = isZone(e);
    const [cx, cy] = blockCentre(e, rect, t, spb), [hw, hh] = blockHalf(e, rect), sw = hw * 2, sh = hh * 2;
    const x = cx - hw, y = cy - hh, short = Math.min(sw, sh);
    ctx.save();
    if (t >= e.tHit) {
      const age = t - e.tHit;
      this.lethal(g => { ctx.beginPath(); ctx.rect(x - g, y - g, sw + g * 2, sh + g * 2); });
      ctx.fillStyle = INK; // print error: dropped pixels
      for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(x + 5 + hash(e.id, i) * (sw - 12)), Math.round(y + 5 + hash(e.id, i, 3) * (sh - 12)), 3, 3);
      if (age < 0.1) { ctx.strokeStyle = sch.fg; ctx.lineWidth = 1; ctx.strokeRect(x - 6.5, y + 4.5, sw, sh); }
      M.brackets(ctx, x - 7, y - 7, sw + 14, sh + 14, Math.min(9, short / 2), { alpha: 0.9, color: sch.fg, width: 1.5 });
      if (zone && short >= 40) M.micro(ctx, zoneTag(e), x + 5, y + 11, { size: 8, weight: 800, alpha: 0.9, color: INK });
    } else {
      const u = (t - e.tWarn) / (e.tHit - e.tWarn);
      ctx.globalAlpha = 0.18 * u + 0.05; ctx.fillStyle = M.texture(ctx, '/', sch.fg, 6, 1); ctx.fillRect(x, y, sw, sh);
      ctx.globalAlpha = 0.6; ctx.strokeStyle = sch.bg; ctx.lineWidth = 4; ctx.strokeRect(x, y, sw, sh);
      // A zone's outline goes from dashed to solid over its telegraph (the division line closing).
      ctx.strokeStyle = sch.fg; ctx.lineWidth = 1.25; ctx.globalAlpha = 0.5 + 0.5 * u;
      if (!zone || u < 0.7) ctx.setLineDash([4, 4]);
      ctx.strokeRect(x, y, sw, sh); ctx.setLineDash([]);
      const c = Math.min(10, short / 4);
      ctx.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const bx = cx + sx * hw, by = cy + sy * hh;
        ctx.moveTo(bx, by - sy * c); ctx.lineTo(bx, by); ctx.lineTo(bx - sx * c, by);
      }
      ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = this.hazard;
      if (zone) { // countdown runs along the inside of the top edge so it never leaves the cell
        ctx.fillRect(x + 3, y + 3, (sw - 6) * u, 3);
        if (short >= 40) M.micro(ctx, zoneTag(e), x + 5, y + 16, { size: 8, weight: 800, alpha: 0.9 * u, color: sch.fg });
      } else ctx.fillRect(x, cy + hh + 4, sw * u, 3);
      if (zone) return ctx.restore();
      if (e.echoCount > 0 && sw >= 30) {
        const tag = e.echoIndex > 0 ? `ECHO ${e.echoIndex}/${e.echoCount}` : `ECHO ×${e.echoCount + 1}`;
        M.micro(ctx, tag, x + 3, y + 9, { size: 7, weight: 800, alpha: 0.9 * u, color: sch.fg });
      } else if (sw >= 36) M.micro(ctx, `ERR.${String(e.id).padStart(3, '0')}`, x + 3, y + 9, { size: 7, alpha: 0.85 * u, color: sch.fg });
    }
    ctx.restore();
  }

  /**
   * E2: the open cells of a telegraphed division — accent corner brackets and an OPEN tag, never
   * the hazard pattern. Shown until the division fires so the player knows where to go.
   */
  drawOpenCells(zones, t, spb, sch) {
    const { ctx, rect } = this;
    const pending = zones.filter(e => t < e.tHit), next = Math.min(...pending.map(e => e.tHit));
    // the division being telegraphed plus whatever is already live when it fires
    const set = zones.filter(e => e.tEnd > next && e.tHit <= next + 1e-6);
    const u = clamp(1 - (next - t) / Math.max(0.2, next - Math.min(...pending.map(e => e.tWarn))), 0, 1);
    ctx.save();
    for (const [x0, y0, x1, y1] of openCells(set, next, spb)) {
      const x = rect.l + x0 * rect.w, y = rect.t + y0 * rect.h, w = (x1 - x0) * rect.w, h = (y1 - y0) * rect.h;
      if (w < 8 || h < 8) continue;
      ctx.globalAlpha = 0.55 + 0.45 * u;
      M.brackets(ctx, x + 4, y + 4, w - 8, h - 8, Math.min(12, Math.min(w, h) / 4), { alpha: 1, color: sch.bg, width: 4 });
      M.brackets(ctx, x + 4, y + 4, w - 8, h - 8, Math.min(12, Math.min(w, h) / 4), { alpha: 1, color: this.accent ?? sch.fg, width: 2 });
      if (w >= 44 && h >= 24) M.micro(ctx, 'OPEN', x + w / 2, y + h / 2 + 3, { size: 8, weight: 800, align: 'center', alpha: 0.9, color: sch.fg });
    }
    ctx.restore();
  }

  drawRing(e, t, sch) {
    const { ctx, rect } = this;
    const [x, y] = toPx(rect, e.x, e.y), gap = e.gap * Math.PI / 180, half = e.half * Math.PI / 180;
    ctx.save();
    if (t >= e.tHit) {
      const r = Math.max(0, ringRadius(e, rect, t));
      ctx.lineCap = 'round';
      for (const [col, w] of [[PAPER, e.width + 6], [INK, e.width + 4], [this.hazard, e.width]]) {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, r, gap + half, gap + TAU - half); ctx.stroke();
      }
    } else {
      const r0 = e.r0 * Math.hypot(rect.w, rect.h);
      for (const k of [1, 0.56, 0.28]) {
        ctx.strokeStyle = sch.bg; ctx.lineWidth = 4; ctx.globalAlpha = 0.6; ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(x, y, r0 * k, gap + half, gap + TAU - half); ctx.stroke();
        ctx.strokeStyle = sch.fg; ctx.lineWidth = 1.25; ctx.globalAlpha = 1; ctx.setLineDash([5, 7]);
        ctx.beginPath(); ctx.arc(x, y, r0 * k, gap + half, gap + TAU - half); ctx.stroke();
      }
      ctx.setLineDash([]);
      if (e.echoCount > 0) {
        const tag = e.echoIndex > 0 ? `ECHO ${e.echoIndex}/${e.echoCount}` : `ECHO ×${e.echoCount + 1}`;
        M.micro(ctx, tag, x, y + 3, { size: 7, weight: 800, align: 'center', alpha: 0.85, color: sch.fg });
      }
    }
    ctx.restore();
  }

  drawGate(e, t, sch) {
    const { ctx, W, H, rect } = this, active = t >= e.tHit;
    const [lo, hi] = gateGap(e, rect, t);
    const width = gateWidth(e, rect);
    const vertical = e.axis === 'x';
    const y = rect.t + e.y * rect.h - width / 2, x = rect.l + e.x * rect.w - width / 2;
    const panels = vertical ? [[0, y, lo, width], [hi, y, W - hi, width]] : [[x, 0, width, lo], [x, hi, width, H - hi]];
    ctx.save();
    if (active) {
      this.lethal(g => { ctx.beginPath(); for (const [px, py, pw, ph] of panels) ctx.rect(px - g, py - g, pw + g * 2, ph + g * 2); });
      ctx.globalAlpha = 0.95; ctx.fillStyle = sch.fg; // the opening is framed: that is where to go
      if (vertical) { ctx.fillRect(lo + 4, y - 8, 2, width + 16); ctx.fillRect(hi - 6, y - 8, 2, width + 16); }
      else { ctx.fillRect(x - 8, lo + 4, width + 16, 2); ctx.fillRect(x - 8, hi - 6, width + 16, 2); }
    } else {
      const u = (t - e.tWarn) / (e.tHit - e.tWarn);
      ctx.globalAlpha = 0.2 * u; ctx.fillStyle = M.texture(ctx, '-', sch.fg, 5, 1);
      for (const p of panels) ctx.fillRect(...p);
      ctx.globalAlpha = 0.6; ctx.strokeStyle = sch.bg; ctx.lineWidth = 4;
      for (const p of panels) ctx.strokeRect(...p);
      ctx.strokeStyle = sch.fg; ctx.lineWidth = 1.25; ctx.setLineDash([5, 7]); ctx.globalAlpha = 0.5 + 0.5 * u;
      for (const p of panels) ctx.strokeRect(...p);
      if (e.gapEnd != null) {
        const [from, to] = gateGap(e, rect, e.tEnd);
        ctx.globalAlpha *= 0.6;
        if (vertical) ctx.strokeRect(from, y, to - from, width); else ctx.strokeRect(x, from, width, to - from);
        ctx.setLineDash([]); ctx.globalAlpha = 0.85 * u;
        const a0 = (lo + hi) / 2, a1 = (from + to) / 2, mid = vertical ? y + width / 2 : x + width / 2, sg = Math.sign(a1 - a0);
        ctx.beginPath();
        if (vertical) { ctx.moveTo(a0, mid); ctx.lineTo(a1, mid); ctx.moveTo(a1 - sg * 6, mid - 4); ctx.lineTo(a1, mid); ctx.lineTo(a1 - sg * 6, mid + 4); }
        else { ctx.moveTo(mid, a0); ctx.lineTo(mid, a1); ctx.moveTo(mid - 4, a1 - sg * 6); ctx.lineTo(mid, a1); ctx.lineTo(mid + 4, a1 - sg * 6); }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawOrb(e, t, sch) {
    const { ctx, rect } = this, active = t >= e.tHit;
    const [x, y] = orbCenter(e, rect, t);
    ctx.save();
    if (!active) {
      const pts = [[x, y]];
      for (let i = 1; i <= 10; i++) pts.push(orbCenter(e, rect, e.tHit + (e.tEnd - e.tHit) * i / 10));
      ctx.strokeStyle = sch.bg; ctx.lineWidth = 4; ctx.globalAlpha = 0.55; ctx.setLineDash([]);
      ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
      ctx.strokeStyle = sch.fg; ctx.lineWidth = 1.25; ctx.globalAlpha = 0.65; ctx.setLineDash([3, 5]);
      ctx.beginPath(); pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = sch.bg; ctx.lineWidth = 4; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(x, y, e.radius, 0, TAU); ctx.stroke();
      ctx.strokeStyle = sch.fg; ctx.lineWidth = 1.5; ctx.globalAlpha = 0.95; ctx.beginPath(); ctx.arc(x, y, e.radius, 0, TAU); ctx.stroke();
      M.crosshair(ctx, x, y, e.radius + 6, { gap: e.radius + 1, alpha: 0.85, color: sch.fg });
    } else {
      for (let k = 3; k >= 1; k--) {
        const [gx, gy] = orbCenter(e, rect, t - k * 0.045);
        ctx.globalAlpha = 0.2 * (4 - k); ctx.strokeStyle = sch.fg; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(gx, gy, e.radius, 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      this.lethal(g => { ctx.beginPath(); ctx.arc(x, y, e.radius + g, 0, TAU); });
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------ player
  drawTear(s, t, st) {
    const { ctx } = this, p = s.player, fg = st.scheme.fg;
    if (!st.motion || !(t >= p.dashAt) || t > p.dashUntil + 0.16 || p.fromX == null) return;
    const after = Math.max(0, t - p.dashUntil), k = 1 - after / 0.16;
    const x0 = p.fromX, y0 = p.fromY, dx = p.x - x0, dy = p.y - y0, len = Math.hypot(dx, dy);
    if (len < 4) return;
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    ctx.save(); ctx.lineWidth = 1; ctx.strokeStyle = fg; ctx.fillStyle = fg;
    for (const [o, a] of [[-7, 0.35], [0, 0.85], [7, 0.35], [-13, 0.2], [13, 0.2]]) {
      const cut = 0.12 + hash(o + 20, Math.floor(p.dashAt * 50)) * 0.3;
      ctx.globalAlpha = a * k; ctx.beginPath();
      ctx.moveTo(x0 + dx * cut + nx * o, y0 + dy * cut + ny * o); ctx.lineTo(p.x - ux * 16 + nx * o, p.y - uy * 16 + ny * o); ctx.stroke();
    }
    const seed = Math.floor(p.dashAt * 50);
    for (let i = 0; i < 9; i++) {
      const q = (i + 0.5) / 9, sx = x0 + dx * q, sy = y0 + dy * q;
      const w = 10 + hash(seed, i) * 22, off = (hash(seed, i, 4) * 2 - 1) * 10;
      ctx.globalAlpha = (0.25 + 0.5 * q) * k;
      ctx.fillStyle = i % 4 === 0 ? st.accent : fg;
      ctx.fillRect(sx - w / 2 + off, sy + (hash(seed, i, 9) * 2 - 1) * 8, w, i % 3 ? 1 : 3);
    }
    for (const q of [0.3, 0.6]) M.brackets(ctx, x0 + dx * q - 12, y0 + dy * q - 12, 24, 24, 5, { alpha: 0.4 * k * q, color: fg });
    ctx.restore();
  }

  /**
   * Player = the NULL//PULSE mark. A solid core cut by an accent "//" turned to the heading, a
   * segmented PHASE charge ring (8 cells; closed = dash ready), a heading notch, and beat brackets
   * that stretch along a dash, snap outward on a PERFECT or BREAK and shake when a dash is refused.
   * Every part has a ground-coloured halo, so it reads on ink, paper and accent grounds alike.
   */
  drawPlayer(s, t, st) {
    const { ctx } = this, p = s.player, sch = st.scheme, accent = accentOf(s.track);
    const accWeak = contrast(accent, sch.bg) < 3;
    const accStroke = accWeak ? sch.fg : accent;
    const dashing = t < p.dashUntil && t >= p.dashAt, motion = st.motion;
    const pulse = motion ? (1 - st.d.phase) ** 4 : 0;
    const charge = clamp(s.hud?.dash ?? 1, 0, 1), ready = charge >= 1;
    let success = null;
    for (const r of s.resolved ?? []) if (r.event.rating === 'PERFECT' || r.event.rating === 'HOLD' || (r.n.type === 'phase' && r.event.rating !== 'MISS')) success = r;
    const sAge = success ? t - success.t : Infinity, snap = motion && sAge >= 0 && sAge < 0.2 ? 1 - sAge / 0.2 : 0;
    const dAge = t - (p.deniedAt ?? -Infinity), refused = dAge >= 0 && dAge < 0.25;
    const shake = motion && refused ? Math.sin(dAge * 90) * 3 * (1 - dAge / 0.25) : 0;
    const heading = Math.atan2(p.dy ?? -1, p.dx ?? 0);
    const R = 17 + pulse * 2.5 + snap * 7;
    // beat brackets
    ctx.save();
    ctx.translate(p.x + shake, p.y);
    if (dashing && motion) { ctx.rotate(heading); ctx.scale(1.4, 0.78); ctx.rotate(-heading); }
    ctx.rotate(motion && t >= 0 ? (Math.floor(st.d.beatFloat) % 4) * Math.PI / 8 : 0);
    M.brackets(ctx, -R, -R, R * 2, R * 2, 6, { alpha: 0.9, color: sch.bg, width: 4 });
    M.brackets(ctx, -R, -R, R * 2, R * 2, 6, { alpha: 1, color: snap ? accStroke : sch.fg, width: 1.75 });
    ctx.restore();
    ctx.save();
    ctx.translate(p.x + shake, p.y);
    ctx.globalAlpha = t < (s.mercyUntil ?? -Infinity) ? (motion ? (Math.floor(t * 20) % 2 ? 0.35 : 0.75) : 0.55) : 1;
    const base = ctx.globalAlpha;
    // halo disc
    ctx.fillStyle = sch.bg; ctx.beginPath(); ctx.arc(0, 0, CORE + 7.5, 0, TAU); ctx.fill();
    // PHASE charge ring: 8 cells from the top, clockwise
    const lit = ready ? 8 : Math.floor(charge * 8);
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a0 = -Math.PI / 2 + i * TAU / 8 + 0.12, a1 = a0 + TAU / 8 - 0.24;
      ctx.globalAlpha = base * (i < lit ? 1 : refused ? 0.85 : 0.28);
      ctx.strokeStyle = !ready && refused && i >= lit ? (accWeak ? this.hazard : accent) : sch.fg;
      ctx.beginPath(); ctx.arc(0, 0, CORE + 5, a0, a1); ctx.stroke();
    }
    ctx.globalAlpha = base;
    // core + "//"
    ctx.fillStyle = sch.fg; ctx.beginPath(); ctx.arc(0, 0, CORE, 0, TAU); ctx.fill();
    // the brand cut: "//" at the logo's slant, independent of heading so the mark stays legible
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, CORE, 0, TAU); ctx.clip();
    ctx.strokeStyle = accent; ctx.lineWidth = 2;
    ctx.beginPath();
    for (const o of [-2.6, 2.6]) { ctx.moveTo(o - 3.2, 7.5); ctx.lineTo(o + 3.2, -7.5); }
    ctx.stroke();
    ctx.restore();
    // heading notch: accent when a dash is ready (with ink rim when accent is light on paper)
    const hx = Math.cos(heading), hy = Math.sin(heading), nx = -hy, ny = hx, r0 = CORE + 9;
    ctx.beginPath(); ctx.moveTo(hx * (r0 + 6), hy * (r0 + 6)); ctx.lineTo(hx * r0 + nx * 4, hy * r0 + ny * 4); ctx.lineTo(hx * r0 - nx * 4, hy * r0 - ny * 4); ctx.closePath();
    ctx.lineWidth = 3.5; ctx.strokeStyle = sch.bg; ctx.stroke();
    ctx.fillStyle = ready ? accent : sch.fg; ctx.fill();
    if (ready && accWeak) { ctx.lineWidth = 1.25; ctx.strokeStyle = sch.fg; ctx.stroke(); }
    ctx.restore();
    if (dashing) { // vector ahead of the dash
      ctx.save();
      const hx = Math.cos(heading), hy = Math.sin(heading), nx = -hy, ny = hx;
      ctx.beginPath();
      for (const d of [24, 31]) { const cx = p.x + hx * d, cy = p.y + hy * d; ctx.moveTo(cx - hx * 5 + nx * 5, cy - hy * 5 + ny * 5); ctx.lineTo(cx, cy); ctx.lineTo(cx - hx * 5 - nx * 5, cy - hy * 5 - ny * 5); }
      ctx.strokeStyle = sch.bg; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = accStroke; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    }
  }
}

function dia(ctx, x, y, r, fill) { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); if (fill) ctx.fill(); else ctx.stroke(); }
