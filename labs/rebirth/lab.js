// RE:BIRTH direct-touch lab (cards RB1-05, RB1-06). Wires the pure core (playfield, contacts,
// judge, score) to a canvas, Web Audio and the EDITORIAL SIGNAL draft grammar. Lab only:
// it never reads or writes player records or game settings (its own key: np.rebirth.lab.v1).
import { createPlayfield, toScreen, toPlay, unitPx, needsRotation } from '../../src/core/playfield.js';
import { ContactTracker, bindContacts } from '../../src/core/input/contacts.js';
import { Judge, judgementCount, cursorAt, JUDGE_DEFAULTS } from '../../src/core/judge/judge.js';
import { scoreOf, offsetHistogram, completedChords } from '../../src/core/judge/score.js';
import { parseChartV3 } from '../../src/core/chart-v3/schema.js';
import { eventAudioTime } from '../../src/engine/rhythm/input.js';
import { CanvasPen } from '../../src/render/pen.js';
import { compose, protectedZones, MOTION_LEVELS } from '../../src/render/compositor/layers.js';
import { NOTE_PALETTES, drawNote, drawApproach, drawPath, drawCursor, drawConnector, drawMark } from '../../src/render/rebirth/notes.js';
import { materialFor, responseShape, playResponseSound } from '../../src/render/response/material.js';
import { LAB_CHARTS, BEAT, BAR } from './charts.js';
import { buildCutChart, CutJudge, cutEnds } from './cut.js';
import { createLabAudio } from './audio.js';
import { loadSettings, saveSettings, LAB_OPTIONS } from './settings.js';
import { measure, visualOffsetFrom } from './calibration.js';

const $ = id => document.getElementById(id);
const canvas = $('stage'), g = canvas.getContext('2d'), pen = new CanvasPen(g);
const storage = (() => { try { return globalThis.localStorage; } catch { return null; } })();
const S = loadSettings(storage);
const CUT = buildCutChart();
const ENTRIES = [...LAB_CHARTS.map(json => ({ json })), { json: CUT.chart, cuts: CUT.cuts }];
const material = materialFor('lost-signal');
const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

let W = 0, H = 0, dpr = 1, pf = null, audio = null, mode = 'menu', raf = 0;
let run = null;          // current play state
let calib = null;        // current calibration state

// ── layout ───────────────────────────────────────────────────────────────────────────────────
function safeInsets() {
  const cs = getComputedStyle($('probe'));
  return { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
}
function resize() {
  W = innerWidth; H = innerHeight; dpr = Math.min(3, devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  pf = createPlayfield({ width: W, height: H }, safeInsets(), { pad: 6 });
  if (mode !== 'play') drawIdle();
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 120));

// ── menu ─────────────────────────────────────────────────────────────────────────────────────
const LABELS = {
  chart: ['채보', ['기초 · NORMAL', '흐름 · HARD', '양손 · HARD', 'CUT 실험 · X-07']],
  approach: ['X-01 접근 표시', ['괄호', '고리']],
  ticks: ['X-02 TRACE 눈금', ['표시만', '판정']],
  showBad: ['X-03 BAD 후보 보기', ['끔', '켬']],
  connector: ['X-04 다음 노트 선', ['없음', '전부', '손별']],
  motion: ['X-05 배경 움직임', ['정지', '중간', '강함']],
  radius: ['X-06 판정 반경', ['8%', '9%', '10%']],
  plate: ['바탕', ['어두움', '밝음']],
  speed: ['접근 시간', ['0.7초', '0.9초', '1.2초']],
  lowStim: ['저자극 모드', ['끔', '켬']],
};
function buildMenu() {
  const box = $('options'); box.textContent = '';
  for (const [key, [label, names]] of Object.entries(LABELS)) {
    const row = document.createElement('div'); row.className = 'row';
    const span = document.createElement('span'); span.textContent = label; row.append(span);
    const seg = document.createElement('div'); seg.className = 'seg';
    LAB_OPTIONS[key].forEach((v, i) => {
      const b = document.createElement('button'); b.textContent = names[i];
      b.setAttribute('aria-pressed', String(S[key] === v));
      b.onclick = () => { S[key] = v; saveSettings(storage, S); buildMenu(); drawIdle(); };
      seg.append(b);
    });
    row.append(seg); box.append(row);
  }
  $('aVal').textContent = S.audioOffset; $('vVal').textContent = S.visualOffset;
}
function show(id) { for (const p of ['menu', 'result', 'calib']) $(p).hidden = p !== id; $('quit').hidden = id !== null; }

async function ensureAudio() {
  if (!audio) audio = await createLabAudio();
  else if (audio.ctx.state !== 'running') await audio.ctx.resume();
  return audio;
}
const songMs = (sec, t0) => (sec - t0) * 1000;

// ── input ────────────────────────────────────────────────────────────────────────────────────
const tracker = new ContactTracker({ onContact: c => { if (mode === 'play' && run) run.queue.push(c); } });
function stampToRaw(stamp) {
  if (!audio || !run) return null;
  const now = audio.audibleNow(), sec = eventAudioTime(stamp, performance.now(), now, performance.timeOrigin);
  return songMs(sec ?? now, run.t0);
}
bindContacts(canvas, {
  tracker,
  songTime: stamp => { if (mode !== 'play') return null; const raw = stampToRaw(stamp); return raw == null ? null : raw - S.audioOffset; },
  toPlay: (cx, cy) => toPlay(pf, cx, cy),
});

// ── play ─────────────────────────────────────────────────────────────────────────────────────
async function startRun() {
  $('msg').textContent = '';
  try { await ensureAudio(); } catch (e) { $('msg').textContent = `소리를 켤 수 없어요: ${e.message}`; return; }
  const entry = ENTRIES[S.chart];
  const { chart, errors } = parseChartV3(entry.json);
  if (!chart) { $('msg').textContent = `채보 오류: ${errors[0]?.message}`; return; }
  const js = { ...JUDGE_DEFAULTS, radius: S.radius / 100, traceTicks: S.ticks };
  const t0 = audio.ctx.currentTime + 0.6;
  run = {
    entry, chart, js, t0, queue: [], all: [], marks: [], last: null,
    judge: new Judge(chart, js), cut: entry.cuts ? new CutJudge(entry.cuts, js) : null,
    total: judgementCount(chart.notes, js) + (entry.cuts?.length ?? 0),
    byId: new Map([...chart.notes.map(n => [n.id, n]), ...(entry.cuts ?? []).map(c => [c.id, c])]),
    heads: new Map(), done: new Set(), points: new Map(), combo: 0,
  };
  tracker.reset();
  audio.stopMusic(); audio.backing(t0, chart.durationMs);
  mode = 'play'; show(null);
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
function handle(list) {
  for (const j of list) {
    run.all.push(j);
    const n = run.byId.get(j.id); if (!n) continue;
    if (j.part === 'head') run.heads.set(j.id, j.grade);
    if (j.part === 'tail' || j.part === 'body' || (j.part === 'head' && (n.type === 'tap' || n.type === 'cut'))) run.done.add(j.id);
    if (j.part === 'point') { const set = run.points.get(j.id) ?? new Set(); set.add(j.index); run.points.set(j.id, set); }
    if (j.part === 'head' && j.grade === 'MISS' && (n.type === 'hold' || n.type === 'trace')) run.done.add(j.id);
    // Mark position: heads at the note, points at the point, tails/bodies at the end.
    let x = n.x, y = n.y;
    if (j.part === 'point') [x, y] = n.points[j.index];
    else if (j.part === 'body' || j.part === 'tick') [x, y] = cursorAt(n.path, j.at);
    const shape = responseShape(j, { ...n, x, y }, material, { radiusPx: 1, lowStim: S.lowStim });
    run.marks.push({ x, y, grade: j.grade, born: performance.now(), life: shape?.lifeMs ?? 400 });
    if (run.marks.length > 48) run.marks.shift();
    playResponseSound(audio.hits, j, { ...n, x }, material, { combo: run.combo, chord: !!n.chord });
    if (j.part === 'head' && j.offset != null) run.last = { grade: j.grade, offset: j.offset, at: performance.now() };
  }
}
function frame() {
  if (mode !== 'play' || !run) return;
  const raw = songMs(audio.audibleNow(), run.t0), tR = raw + S.visualOffset, tJ = raw - S.audioOffset;
  for (const c of run.queue.splice(0)) {
    const ev = { ...c, t: Math.max(c.t, run.judge.now) };
    handle(run.judge.push(ev));
    if (run.cut) handle(run.cut.push(ev));
  }
  // Keep a short horizon so late-arriving touch stamps are never behind the judge clock.
  handle(run.judge.advance(tJ - 100)); if (run.cut) handle(run.cut.advance(tJ - 100));
  run.score = scoreOf(run.all, run.total); run.combo = run.score.combo;
  draw(tR);
  if (tJ > run.chart.durationMs + 300) { finish(); return; }
  raf = requestAnimationFrame(frame);
}
function stopRun() {
  cancelAnimationFrame(raf); tracker.cancelAll(); audio?.stopMusic();
  mode = 'menu'; run = null; show('menu'); drawIdle();
}
function finish() {
  cancelAnimationFrame(raf);
  tracker.cancelAll();
  handle(run.judge.advance(Infinity)); if (run.cut) handle(run.cut.advance(Infinity));
  audio.stopMusic();
  mode = 'result'; showResult(); show('result');
}

// ── results ──────────────────────────────────────────────────────────────────────────────────
function showResult() {
  const r = run, s = scoreOf(r.all, r.total), R = r.js.radius;
  $('rChart').textContent = `${r.chart.label} · ${r.chart.difficulty.toUpperCase()}`;
  $('rScore').textContent = s.score.toLocaleString('en-US');
  const tags = [s.allPerfect ? 'ALL PERFECT' : s.fullCombo ? 'FULL COMBO' : null].filter(Boolean).join(' · ');
  $('rLine').textContent = `${s.rank} · 정확도 ${(s.accuracy * 100).toFixed(2)}% · 최대 콤보 ${s.maxCombo}${tags ? ' · ' + tags : ''}`;
  const downs = tracker.log.filter(c => c.phase === 'down');
  const used = new Set(r.all.filter(j => j.contact != null).map(j => j.contact));
  // X-03: MISS heads that had a touch on them just outside GOOD (135–180 ms): would have been BAD.
  const bad = r.all.filter(j => j.part === 'head' && j.grade === 'MISS').filter(j => {
    const n = r.byId.get(j.id); if (!n || n.type === 'cut') return false;
    return downs.some(c => { const dt = Math.abs(c.t - n.t); return dt > 135 && dt <= 180 && Math.hypot((c.x - n.x) * 16 / 9, c.y - n.y) <= R; });
  }).length;
  const rows = [
    ['PERFECT', s.counts.PERFECT], ['GREAT', s.counts.GREAT], ['GOOD', s.counts.GOOD], ['MISS', s.counts.MISS],
    ['평균 타이밍', s.meanOffset == null ? '—' : `${s.meanOffset > 0 ? '+' : ''}${s.meanOffset.toFixed(1)}ms (${s.meanOffset > 0 ? '늦음' : '빠름'})`],
    ['빠름 / 늦음', `${s.early} / ${s.late}`], ['흔들림(표준편차)', s.offsetSd == null ? '—' : `${s.offsetSd.toFixed(1)}ms`],
    ['아무 노트도 안 잡은 터치', downs.filter(c => !used.has(c.id)).length],
    ...(S.showBad ? [['X-03 BAD였을 터치', bad]] : []),
    ['완성된 CHORD', `${completedChords(r.chart, r.all).length} / ${r.chart.chords.length}`],
    ['설정', `반경 ${S.radius}% · ${S.approach === 'bracket' ? '괄호' : '고리'} · 눈금 ${S.ticks === 'judged' ? '판정' : '표시'} · 보정 ${S.audioOffset}/${S.visualOffset}ms`],
  ];
  const t = $('rTable'); t.textContent = '';
  for (const [k, v] of rows) { const tr = t.insertRow(); tr.insertCell().textContent = k; tr.insertCell().textContent = String(v); }
  const hist = offsetHistogram(r.all), max = Math.max(1, ...hist.map(b => b.count)), hb = $('rHist'); hb.textContent = '';
  for (const b of hist) { const i = document.createElement('i'); i.style.height = `${Math.round(4 + 56 * b.count / max)}px`; if (b.from === -15 || b.from === 0) i.className = 'c'; i.title = `${b.from}ms: ${b.count}`; hb.append(i); }
  $('rNotes').textContent = 'BAD 판정은 없습니다(Q-03). X-03 줄은 "BAD가 있었다면 걸렸을 터치" 수만 보여 줍니다. 결과는 저장하지 않습니다.';
}

// ── drawing ──────────────────────────────────────────────────────────────────────────────────
const px = (x, y) => toScreen(pf, x, y);
function plateLayers(t, pal, rpx) {
  // Reduced motion (OS setting) keeps the background still whatever X-05 says.
  const m = reducedMotion?.matches ? 0 : MOTION_LEVELS[S.motion] * (S.lowStim ? 0.5 : 1);
  return {
    plate: c => { c.fillStyle = pal.plate; c.fillRect(0, 0, W, H); },
    plateMotion: m > 0 ? c => {
      // MASS: one large arc (≥ 6 r, B §4.3) breathing with the bar.
      const [cx, cy] = px(0.5 + 0.18 * Math.sin(t / (BAR * 4) * Math.PI) * m, 0.5);
      c.globalAlpha = 0.1 + 0.06 * m; c.fillStyle = pal.soft;
      c.beginPath(); c.arc(cx, cy, rpx * (7 + 0.6 * Math.sin(t / BAR * Math.PI * 2) * m), 0, Math.PI * 2); c.fill();
    } : null,
    stage: c => {
      c.strokeStyle = pal.soft; c.globalAlpha = 0.35; c.lineWidth = 1;
      c.strokeRect(pf.x + 0.5, pf.y + 0.5, pf.w - 1, pf.h - 1);
    },
    stageMotion: m > 0 ? c => {
      const drift = Math.sin(t / BAR * Math.PI) * rpx * 0.5 * m, beat = (t % BEAT) / BEAT;
      c.strokeStyle = pal.soft; c.lineWidth = 1; c.globalAlpha = 0.16 + 0.1 * m * (1 - beat);
      c.beginPath();
      for (let i = 1; i < 8; i++) { const x = pf.x + pf.w * i / 8 + drift; c.moveTo(x, pf.y); c.lineTo(x, pf.y + pf.h); }
      for (let j = 1; j < 4; j++) { const y = pf.y + pf.h * j / 4; c.moveTo(pf.x, y); c.lineTo(pf.x + pf.w, y); }
      c.stroke();
    } : null,
  };
}
function drawIdle() {
  if (!pf) return;
  const pal = NOTE_PALETTES[S.plate], rpx = unitPx(pf, S.radius / 100);
  compose(g, { W, H, zones: { discs: [], bands: [] } }, plateLayers(0, pal, rpx));
}
function visible(t) {
  const r = run, out = [];
  for (const n of r.chart.notes) {
    if (n.type === 'chord') continue;
    if (n.t - S.speed > t) break;
    if (r.done.has(n.id)) continue;
    if (n.type === 'stream' && (r.points.get(n.id)?.size ?? 0) >= n.points.length) continue;
    out.push(n);
  }
  for (const c of r.entry.cuts ?? []) if (!r.done.has(c.id) && c.t - S.speed <= t) out.push(c);
  return out;
}
function draw(t) {
  const r = run, pal = NOTE_PALETTES[S.plate], rpx = unitPx(pf, r.js.radius), now = performance.now();
  const vis = visible(t);
  const zoneSrc = vis.map(n => {
    const [x, y] = px(n.x, n.y);
    const path = n.type === 'trace' ? n.path.map(p => px(p[0], p[1])) : n.type === 'stream' ? n.points.map(p => px(p[0], p[1])) : null;
    return { x, y, type: n.type, path };
  });
  const zones = protectedZones(zoneSrc, rpx);
  const live = [...tracker.live.values()];
  compose(g, { W, H, zones }, {
    ...plateLayers(t, pal, rpx),
    play: () => {
      // X-04 connectors between upcoming heads.
      if (S.connector !== 'none') {
        const heads = vis.filter(n => !r.heads.has(n.id) && n.t >= t - 135).sort((a, b) => a.t - b.t).slice(0, 6);
        const link = list => { for (let i = 1; i < list.length; i++) drawConnector(pen, px(list[i - 1].x, list[i - 1].y), px(list[i].x, list[i].y), rpx, { pal }); };
        if (S.connector === 'all') link(heads); else for (const h of ['L', 'R']) link(heads.filter(n => n.hand === h));
      }
      for (const n of vis) {
        const u = 1 - (n.t - t) / S.speed, alpha = Math.min(1, Math.max(0, u / 0.15));
        const [x, y] = px(n.x, n.y), hit = r.heads.get(n.id);
        if (n.type === 'cut') {
          const [a, b] = cutEnds(n).map(p => px(p[0], p[1]));
          pen.line(a[0], a[1], b[0], b[1], { stroke: pal.ink, width: rpx * 0.16, alpha });
          if (t < n.t + 135) drawApproach(pen, x, y, rpx, u, { mode: S.approach, pal, alpha });
          continue;
        }
        if (n.type === 'trace') {
          const pts = n.path.map(p => px(p[0], p[1]));
          drawPath(pen, pts, rpx, { pal, kind: 'trace', alpha });
          for (const tk of n.ticks ?? []) { const [tx, ty] = px(...cursorAt(n.path, tk)); pen.line(tx - rpx * 0.25, ty, tx + rpx * 0.25, ty, { stroke: pal.ink, width: Math.max(1, rpx * 0.08), alpha }); }
          if (hit && hit !== 'MISS') {
            const [cx, cy] = cursorAt(n.path, Math.min(t, n.end)), [sx, sy] = px(cx, cy);
            const on = live.some(c => Math.hypot((c.x - cx) * 16 / 9, c.y - cy) <= r.js.radius * r.js.traceRadius);
            drawCursor(pen, sx, sy, rpx, { pal, on });
          } else drawNote(pen, { type: 'trace', x, y }, rpx, { pal, alpha });
        } else if (n.type === 'stream') {
          const done = r.points.get(n.id) ?? new Set();
          const pts = n.points.filter((_, i) => !done.has(i)).map(p => px(p[0], p[1]));
          if (pts.length > 1) drawPath(pen, pts, rpx, { pal, kind: 'stream', alpha }); else if (pts.length) drawNote(pen, { type: 'stream', x: pts[0][0], y: pts[0][1] }, rpx, { pal, alpha });
        } else if (n.type === 'hold') {
          const fill = hit && hit !== 'MISS' ? Math.min(1, Math.max(0, (t - n.t) / (n.end - n.t))) : 0;
          drawNote(pen, { type: 'hold', x, y }, rpx, { pal, fill, alpha });
        } else drawNote(pen, { type: 'tap', x, y }, rpx, { pal, alpha, chord: !!n.chord });
        if (!hit && t < n.t + 135) drawApproach(pen, x, y, rpx, u, { mode: S.approach, pal, alpha });
      }
    },
    response: () => {
      for (const m of run.marks) {
        const u = (now - m.born) / m.life; if (u >= 1) continue;
        const [x, y] = px(m.x, m.y);
        drawMark(pen, x, y, rpx * (S.lowStim ? 0.9 : 1), m.grade, u, { pal, accent: !S.lowStim });
      }
    },
    hud: c => {
      const s = run.score, prog = Math.min(1, Math.max(0, t / run.chart.durationMs));
      c.fillStyle = pal.ink; c.globalAlpha = 0.8; c.fillRect(pf.x, pf.y, pf.w * prog, 2);
      c.globalAlpha = 0.9; c.font = `700 ${Math.round(Math.max(11, rpx * 0.32))}px "NP Mono", ui-monospace, Menlo, monospace`;
      c.textAlign = 'right'; c.fillText(`${s ? (s.accuracy * 100).toFixed(1) : '0.0'}%`, pf.x + pf.w - 8, pf.y + 18);
      c.textAlign = 'center'; if (s?.combo > 1) c.fillText(`${s.combo}`, pf.x + pf.w / 2, pf.y + 18);
      const l = run.last;
      if (l && now - l.at < 700) { c.globalAlpha = 0.7 * (1 - (now - l.at) / 700); c.fillText(`${l.grade} ${l.offset > 0 ? '+' : ''}${Math.round(l.offset)}ms`, pf.x + pf.w / 2, pf.y + pf.h - 8); }
      if (t < 4000) { c.globalAlpha = 0.85; c.fillText(t < 0 ? '' : `${4 - Math.floor(t / 1000)}`, pf.x + pf.w / 2, pf.y + pf.h / 2); }
    },
  });
}

// ── calibration (RB1-06) ─────────────────────────────────────────────────────────────────────
const CAL_BEATS = 20, CAL_LEAD = 2 * BAR;
async function startCalib(kind) {
  try { await ensureAudio(); } catch (e) { $('msg').textContent = `소리를 켤 수 없어요: ${e.message}`; return; }
  const t0 = audio.ctx.currentTime + 0.4;
  const cues = Array.from({ length: CAL_BEATS }, (_, i) => CAL_LEAD + i * BEAT);
  calib = { kind, t0, cues, taps: [], end: CAL_LEAD + CAL_BEATS * BEAT + 600 };
  run = null; mode = 'calib'; show('calib');
  $('calTitle').textContent = kind === 'audio' ? '소리 보정' : '화면 보정';
  $('calSave').hidden = true; $('calRetry').hidden = true;
  audio.stopMusic();
  if (kind === 'audio') audio.clicks(t0, [0, BEAT, 2 * BEAT, 3 * BEAT, ...cues]);
  else audio.clicks(t0, [0, BEAT, 2 * BEAT, 3 * BEAT]);   // count-in only; the beats are visual
  cancelAnimationFrame(raf); raf = requestAnimationFrame(calibFrame);
}
function calibTap(e) {
  if (mode !== 'calib' || !calib || e.target.closest('button')) return;
  e.preventDefault();
  const now = audio.audibleNow(), sec = eventAudioTime(e.timeStamp, performance.now(), now, performance.timeOrigin);
  // Visual taps are measured against the moment the cue was shown (render clock = raw + V).
  calib.taps.push(songMs(sec ?? now, calib.t0) + (calib.kind === 'visual' ? S.visualOffset : 0));
}
$('calib').addEventListener('pointerdown', calibTap);
function calibFrame() {
  if (mode !== 'calib' || !calib) return;
  const raw = songMs(audio.audibleNow(), calib.t0), pal = NOTE_PALETTES[S.plate], rpx = unitPx(pf, S.radius / 100);
  const tV = raw + (calib.kind === 'visual' ? S.visualOffset : 0);
  compose(g, { W, H, zones: { discs: [], bands: [] } }, {
    ...plateLayers(0, pal, rpx),
    play: () => {
      if (calib.kind !== 'visual') return;
      const next = calib.cues.find(c => c > tV - 120);
      if (next == null) return;
      const [x, y] = px(0.5, 0.55), u = 1 - (next - tV) / 600;
      drawNote(pen, { type: 'tap', x, y }, rpx, { pal });
      if (u >= 0) drawApproach(pen, x, y, rpx, Math.min(1, u), { mode: 'bracket', pal });
    },
  });
  const left = Math.max(0, calib.cues.filter(c => c > raw).length);
  const how = calib.kind === 'audio' ? '눈을 감고 딸깍 소리에 맞춰 화면 아무 곳이나 톡 치세요.' : '소리 없이 괄호가 점에 닿는 순간에 맞춰 화면 아무 곳이나 톡 치세요.';
  if (raw < calib.end) { $('calibText').textContent = `${how} 처음 4박은 준비 박자예요. 남은 박 ${left} · 입력 ${calib.taps.length}`; raf = requestAnimationFrame(calibFrame); return; }
  const m = measure(calib.taps, calib.cues);
  if (m.offset == null) { $('calibText').textContent = '박자 근처의 입력이 없어 측정하지 못했어요. 다시 재 볼까요?'; $('calRetry').hidden = false; return; }
  const value = calib.kind === 'audio' ? m.offset : visualOffsetFrom(m.offset, S.audioOffset);
  calib.value = value;
  $('calibText').textContent = `${m.count}번 입력 · 중앙값 ${m.offset > 0 ? '+' : ''}${m.offset}ms · 흔들림 ${m.spread?.toFixed(0)}ms. `
    + (m.ok ? `${calib.kind === 'audio' ? '소리' : '화면'} 보정을 ${value}ms로 저장할 수 있어요.` : '입력이 고르지 않아요. 다시 재는 것을 권해요. 그래도 저장할 수는 있어요.');
  $('calSave').hidden = false; $('calRetry').hidden = false;
}
$('calSave').onclick = () => {
  if (!calib) return;
  if (calib.kind === 'audio') S.audioOffset = Math.max(-300, Math.min(300, calib.value));
  else S.visualOffset = Math.max(-300, Math.min(300, calib.value));
  S.calibratedAt = new Date().toISOString(); saveSettings(storage, S);
  closeCalib();
};
$('calRetry').onclick = () => calib && startCalib(calib.kind);
$('calCancel').onclick = () => closeCalib();
function closeCalib() { cancelAnimationFrame(raf); audio?.stopMusic(); calib = null; mode = 'menu'; buildMenu(); show('menu'); drawIdle(); }

// ── wiring ───────────────────────────────────────────────────────────────────────────────────
$('start').onclick = startRun;
$('again').onclick = startRun;
$('toMenu').onclick = () => { mode = 'menu'; run = null; buildMenu(); show('menu'); drawIdle(); };
$('quit').onclick = stopRun;
$('calA').onclick = () => startCalib('audio');
$('calV').onclick = () => startCalib('visual');
$('calReset').onclick = () => { S.audioOffset = 0; S.visualOffset = 0; S.calibratedAt = null; saveSettings(storage, S); buildMenu(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play') stopRun(); else if (mode === 'calib') closeCalib(); } });
if (needsRotation({ width: innerWidth, height: innerHeight })) $('msg').textContent = '가로로 돌리면 시작할 수 있어요.';
buildMenu(); resize(); show('menu');
