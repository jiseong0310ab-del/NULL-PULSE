import { judgementFeedback, judgementTone } from './judgement.js';
import { renderPoster, posterName, canShareFiles, download, sharePoster } from './share.js';
import { LESSONS, trainingChart, calibrationOffset, calibrationSpread, aimError, insideGoal, lessonPassed } from './training.js';
import { TRACKS } from '../tracks/registry.js';
import { ArenaRenderer } from '../render/arena-renderer.js';
import { StageRun, MAX_CLOCK_GAP } from '../engine/stage.js';
import { records } from '../engine/scoring.js';
import { bindControls } from '../engine/controls.js';
import { GameAudio } from './audio.js';
import { PosterStage } from './poster-stage.js';
import { letter } from './lettering-dom.js';
import { albumArt, titlePoster, resultPoster, ALBUM_ART } from '../render/posters.js';
import { themeOf, themeCss } from '../render/theme.js';

const $ = id => document.getElementById(id);
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const store = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage can be disabled */ }
};
const settingKey = 'nullpulse.stage.settings';
const defaults = { music: 90, sfx: 70, offset: clamp(Number(read('nullpulse.v2.offsetMs', 0)) || 0, -200, 200),
  reduced: reducedMotion.matches, low: false, flash: false, haptics: false };
const settings = { ...defaults };
const saved = read(settingKey, {});
for (const key of Object.keys(defaults)) {
  const value = saved?.[key];
  if (typeof value === 'boolean' && typeof defaults[key] === 'boolean') settings[key] = value;
  if (typeof value === 'number' && typeof defaults[key] === 'number') {
    settings[key] = key === 'offset' ? clamp(value, -200, 200) : clamp(value, 0, 100);
  }
}
const audio = new GameAudio(settings);
const entries = TRACKS.filter(e => e.status === 'playable');
const canvas = $('arena'), arena = new ArenaRenderer(canvas);
const health = [...$('health').children], beats = [...$('beats').children];
let scene = 'title', selection = 0, track, difficulty, session, revision = 0;
let samplePlaying = false, pendingSample = false, busy = false, listeningContext;
let raf = 0, lastFrame = 0, feedbackEnd = -Infinity, paintTime = 0, lastTone = -Infinity, lastFeedback = null;
const frameStats = { averageMs: 16.7, stalls: 0 };
let hud = {}, lesson = 0, lessonRetry = false;
const tutorialKey = 'nullpulse.v3.tutorial';

function motion() { return settings.reduced || reducedMotion.matches; }

// Brand posters: the title, the album art (reacts to the preview) and the result card.
let resultState = {};
const posters = {
  title: new PosterStage($('title-poster'), (p, W, H, t) => titlePoster(p, W, H, t, { playable: entries.map(e => e.no) }), { reduced: motion }),
  library: new PosterStage($('album-art'), (p, W, H, t) => p.group({ clip: [0, 0, W, H], translate: [0, (H - W) / 2] },
    q => (ALBUM_ART[entries[selection]?.id] ?? albumArt)(q, W, t, { bass: samplePlaying ? audio.bass() : 0 })), { reduced: motion }),
  result: new PosterStage($('result-poster'), (p, W, H, t) => resultPoster(p, W, H, t, resultState), { reduced: motion, settleAfter: 2.4 }),
};

function show(next) {
  scene = next;
  if (next === 'title') applyTheme(null); // the title is the brand poster: hot pink
  for (const name of ['title', 'library', 'game', 'result']) $(name).hidden = name !== next;
  for (const [name, stage] of Object.entries(posters)) if (name !== next) stage.stop();
  if (posters[next] && !posters[next].running) posters[next].play();
  $('navigation').hidden = next === 'game';
  document.body.classList.toggle('playing', next === 'game');
  window.scrollTo(0, 0);
  const heading = next === 'game' ? $('pause') : $(next).querySelector('h1');
  heading.tabIndex = next === 'game' ? 0 : -1;
  heading.focus({ preventScroll: true });
}

function loading(message = '') {
  $('status').textContent = message;
  $('status').hidden = !message;
}

function libraryButtons() {
  $('sample').disabled = !track || busy;
  for (const id of ['start', 'practice']) $(id).disabled = !track || busy;
}

function cancelSample() {
  if (!samplePlaying && !pendingSample) return;
  samplePlaying = pendingSample = false;
  audio.stop();
  $('sample').setAttribute('aria-pressed', 'false');
  $('sample').innerHTML = '<span aria-hidden="true">▶</span> 미리 듣기';
}

/** Menus follow the selected track's TrackVisualTheme (accent + text on accent). */
function applyTheme(theme) {
  for (const [key, value] of Object.entries(themeCss(themeOf(theme?.id ?? 'lost-signal')))) document.documentElement.style.setProperty(key, value);
}

async function browse(index = selection) {
  ++revision;
  cancelSample();
  if ($('paused').open) $('paused').close();
  audio.stop();
  session = null;
  busy = false;
  resetInput();
  if (!entries.length) { show('title'); return; }
  selection = (index + entries.length) % entries.length;
  const request = revision, entry = entries[selection], previous = difficulty?.id;
  track = null;
  show('library');
  libraryButtons();
  $('track-nav').hidden = entries.length <= 1;
  applyTheme(entry.theme);
  $('track-number').textContent = `TRACK ${entry.no}`;
  letter($('song'), entry.title, { mode: 'fill' });
  $('genre').textContent = entry.genre;
  $('bpm').textContent = `${entry.bpm} BPM`;
  $('album-art').setAttribute('aria-label', `${entry.title} 앨범 아트`);
  posters.library.play(); // geometric re-entry on every track change
  loading('곡 정보를 불러오는 중…');
  const album = $('album-art').closest('.album');
  album.classList.remove('changing');
  requestAnimationFrame(() => { if (request === revision) album.classList.add('changing'); });
  try {
    const loaded = await entry.load();
    if (request !== revision) return;
    track = loaded;
    difficulty = track.difficulties.find(chart => chart.id === previous) ?? track.difficulties[0];
    choose(difficulty);
    loading();
  } catch {
    if (request === revision) loading('곡 정보를 불러오지 못했습니다. 곡 선택을 다시 열어 주세요.');
  } finally {
    if (request === revision) libraryButtons();
  }
}

function choose(chart) {
  const hadFocus = $('difficulties').contains(document.activeElement);
  difficulty = chart;
  $('difficulties').replaceChildren(...track.difficulties.map(d => {
    const button = document.createElement('button'), level = document.createElement('span');
    button.textContent = d.label;
    button.type = 'button';
    level.textContent = d.level;
    button.append(level);
    button.setAttribute('aria-pressed', String(d === chart));
    button.setAttribute('aria-label', d.label + ' ' + d.level);
    button.onclick = () => choose(d);
    return button;
  }));
  if (hadFocus) $('difficulties').querySelector('[aria-pressed="true"]').focus();
  $('challenge').textContent = chart.description;
  const best = records.get(track.id, chart.id);
  if (best) {
    letter($('best-rank'), best.rank, { label: `${best.rank} 랭크` });
    letter($('best-score'), String(best.score).padStart(7, '0'), { label: `${best.score.toLocaleString('ko-KR')}점` });
  } else { $('best-rank').textContent = '—'; $('best-score').textContent = '—'; }
  const legacy = records.legacy(track.id, chart.id);
  $('best-legacy').hidden = !legacy;
  if (legacy) $('best-legacy').textContent = `v2 기록 보존 · ${legacy.rank} · ${Number(legacy.score).toLocaleString('ko-KR')}점 (이전 채점 방식)`;
}

function watchContext() {
  const ctx = audio.ctx;
  if (listeningContext === ctx) return;
  ctx.addEventListener('sinkchange', routeChange);
  listeningContext = ctx;
}

async function preview() {
  if (samplePlaying || pendingSample) { ++revision; cancelSample(); loading(); return; }
  if (!track || scene !== 'library' || busy) return;
  const request = ++revision, song = track;
  pendingSample = true;
  loading('미리 듣기를 준비하는 중…');
  try {
    await audio.unlock();
    watchContext();
    if (request !== revision || document.hidden) return;
    const decoded = await audio.load(song);
    if (request !== revision || document.hidden) return;
    const end = () => { cancelSample(); loading(); };
    const c = audio.attach(song, decoded, { interrupt: end, end });
    if (!await c.play(song.sample.at) || request !== revision) return;
    const now = c.when0, gain = c.out.gain, volume = settings.music / 100;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(0, now);
    gain.linearRampToValueAtTime(volume, now + 0.17);
    gain.setValueAtTime(volume, now + song.sample.duration - 0.42);
    gain.linearRampToValueAtTime(0, now + song.sample.duration);
    c.source.stop(now + song.sample.duration + 0.02);
    samplePlaying = true;
    $('sample').setAttribute('aria-pressed', 'true');
    $('sample').innerHTML = '<span aria-hidden="true">Ⅱ</span> 미리 듣기 정지';
    loading();
  } catch {
    if (request === revision) { cancelSample(); loading('음악을 재생하지 못했습니다. 다시 눌러 주세요.'); }
  } finally {
    if (request === revision) pendingSample = false;
  }
}

function measureArena() {
  const box = $('field').getBoundingClientRect();
  if (!box.width || !box.height) return false;
  const dpr = settings.low ? 1 : Math.min(1.75, window.devicePixelRatio || 1);
  if (box.width === arena.W && box.height === arena.H && dpr === arena.dpr) return false;
  arena.resize(box.width, box.height, dpr);
  return true;
}

async function start(mode = 'stage', section = null) {
  if (busy || !track || !difficulty) return;
  const request = ++revision;
  cancelSample();
  $('practice-picker').close();
  $('paused').close();
  audio.stop();
  if (session) session.state = 'loading';
  const song = { ...track, chart: difficulty.chart, rhythm: difficulty.rhythm };
  let goal = null;
  if (mode === 'tutorial') {
    const lessonChart = trainingChart(song, lesson);
    Object.assign(song, { chart: lessonChart.chart, rhythm: lessonChart.rhythm });
    section = lessonChart.section;
    goal = lessonChart.goal;
  } else if (mode === 'calibration') {
    Object.assign(song, { chart:[], rhythm:[] });
    section = { start:0, end:song.tempo.beatToSec(16) };
  }
  const beatsBefore = mode === 'tutorial' ? 1 : 3;
  const begin = section ? song.tempo.secToBeat(section.start) : 0;
  const from = mode === 'practice' && section?.start > 0
    ? song.tempo.beatToSec(begin - beatsBefore) : -beatsBefore * song.tempo.spb(0);
  busy = true;
  libraryButtons();
  loading('음악을 준비하는 중…');
  if (scene !== 'library' && scene !== 'game') show('library');
  try {
    await audio.unlock();
    watchContext();
    if (request !== revision || document.hidden) return;
    const decoded = await audio.load(song);
    if (request !== revision || document.hidden) return;
    const c = audio.attach(song, decoded, { interrupt: interrupted, end: audioEnded });
    // Use the audible timeline, including user correction, for both count and judgement.
    const started = await c.play(from - c.userOffsetSec);
    if (request !== revision) return;
    if (!started) throw new Error('audio unavailable');
    show('game');
    measureArena();
    const run = new StageRun({ track: song, rect: arena.rect, from, mode,
      startAt: section?.start ?? 0, endAt: section?.end, feedback: effect });
    session = { run, song, mode, section, begin, state: 'playing', clockReady: false, flashAt: song.presentation?.invertAt
      ? song.tempo.posToSec(...song.presentation.invertAt) : Infinity };
    session.samples = new Map();
    session.goal = goal;
    session.log = { reached: false, dashes: [], rhythm: run.rhythm };
    $('training').hidden = !['tutorial','calibration'].includes(mode);
    $('tap-cal').hidden = mode !== 'calibration';
    $('skip').hidden = mode !== 'tutorial';
    $('lesson-title').textContent = mode === 'tutorial' ? `${lesson+1}/${LESSONS.length} · ${LESSONS[lesson].title}` : '싱크 보정 연습';
    $('lesson-help').textContent = mode === 'tutorial' ? (lessonRetry ? '다시 · ' + LESSONS[lesson].retry : LESSONS[lesson].help)
      : '클릭음에 맞춰 매 박자 탭하세요. 네 번 이상 탭하면 보정값을 계산합니다.';
    $('training').dataset.state = mode === 'tutorial' && lessonRetry ? 'retry' : '';
    $('game-song').textContent = song.title;
    $('guide').hidden = true;
    $('feedback').textContent = '';
    hud = {};
    paintTime = from;
    lastTone = feedbackEnd = -Infinity;
    lastFeedback = null;
    arena.resetEffects();
    resetInput();
    audio.metronome(song, (mode === 'practice' && $('metronome').checked) || mode === 'calibration' || mode === 'tutorial');
    lastFrame = performance.now();
    scheduleFrame();
    loading();
  } catch {
    if (request === revision) { audio.stop(); show('library'); loading('음악을 시작하지 못했습니다. 다시 시도해 주세요.'); }
  } finally {
    if (request === revision) { busy = false; libraryButtons(); }
  }
}

function pause(reason = '이어하기를 누르면 같은 위치에서 시작합니다.') {
  if (scene !== 'game' || !['playing','resuming'].includes(session?.state)) return;
  ++revision;
  session.state = 'paused';
  session.clockReady = false;
  audio.conductor.pause(session.run.t - audio.conductor.userOffsetSec);
  audio.silence();
  resetInput();
  $('pause-reason').textContent = reason;
  if (!$('paused').open && !document.hidden) $('paused').showModal();
}

async function resume() {
  if (session?.state !== 'paused' || document.hidden) return;
  const request = ++revision, active = session;
  active.state = 'resuming';
  $('resume').disabled = true;
  try {
    await audio.unlock();
    if (request !== revision || active !== session || document.hidden) return;
    const c = audio.conductor;
    c.userOffsetSec = settings.offset / 1000;
    const offset = active.run.t - c.userOffsetSec;
    // A short audible lead-in re-establishes the beat. The simulation remains
    // frozen until that lead-in reaches the committed tick.
    const started = await c.play(offset - 0.32, { margin: 0.1 });
    if (request !== revision) return;
    if (!started) throw new Error('audio unavailable');
    active.state = 'playing';
    active.clockReady = false;
    resetInput();
    lastFrame = performance.now();
    $('paused').close();
    audio.metronome(active.song, (active.mode === 'practice' && $('metronome').checked) || ['tutorial','calibration'].includes(active.mode));
    scheduleFrame();
  } catch {
    if (request === revision) pause('오디오 출력을 확인한 후 이어하기를 다시 눌러 주세요.');
  } finally {
    $('resume').disabled = false;
  }
}

function routeChange() {
  if (scene === 'game') pause('오디오 출력이 변경되었습니다. 박자를 확인한 뒤 이어서 플레이하세요.');
  else if (samplePlaying || pendingSample) { ++revision; cancelSample(); loading(); }
}
function interrupted() { pause('오디오 재생이 일시 중단되었습니다.'); }
function audioEnded() {
  if (session?.state === 'playing' && !session.run.result) pause('오디오가 중단되었습니다. 이어하기를 눌러 주세요.');
}

function leave() {
  if (scene === 'game') pause('화면을 벗어나 재생을 일시정지했습니다.');
  else if (samplePlaying || pendingSample || busy) {
    ++revision;
    cancelSample();
    audio.stop();
    busy = false;
    libraryButtons();
    loading();
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leave();
  else if (scene === 'game' && session?.state === 'paused' && !$('paused').open) $('paused').showModal();
});
window.addEventListener('pagehide', leave);
window.addEventListener('pageshow', () => {
  if (scene === 'game' && session?.state === 'paused' && !$('paused').open) $('paused').showModal();
});
navigator.mediaDevices?.addEventListener?.('devicechange', routeChange);
new ResizeObserver(() => {
  if (scene !== 'game' || !session || !measureArena()) return;
  const resized = session.run.rect.w !== arena.rect.w || session.run.rect.h !== arena.rect.h;
  if (resized && session.state === 'playing') pause('화면 크기가 변경되었습니다.');
  session.run.resize(arena.rect);
  resetInput();
  arena.resetEffects();
  paintTime = session.run.t;
  scheduleFrame();
}).observe($('field'));

// Input events carry their own timestamps; judge them on the audible clock at that instant.
function inputTime(stamp) {
  const now = audio.conductor.audibleTime();
  const lag = Number.isFinite(stamp) ? (performance.now() - stamp) / 1000 : 0;
  return now - clamp(lag, 0, 0.1);
}

function aimedDash(via, act) {
  const run = session.run, from = { x: run.player.x, y: run.player.y };
  const ok = act(run);
  if (ok && session.mode === 'tutorial' && session.goal) {
    const aim = aimError(session.goal, run.rect, from, run.player.dx, run.player.dy);
    session.log.dashes.push({ via, aim });
    checkLesson();
    if (!session.passed && ['aim', 'flick'].includes(LESSONS[lesson].id)) {
      $('lesson-help').textContent = (via === 'tap' ? '더블탭' : '플릭') + ` 대시 · 방향 오차 ${Math.round(aim)}°` +
        (aim <= 30 ? '' : ' — 표적 쪽으로 다시');
    }
  }
  return ok;
}

const resetInput = bindControls(canvas, {
  ready: () => advanceInput(),
  drag: (x, y) => session.run.drag(x,y),
  dashTo: (x, y, stamp) => aimedDash('tap', run => run.dashTo(x, y, inputTime(stamp))),
  dash: (x, y, stamp) => aimedDash('flick', run => run.dash(x, y, inputTime(stamp))),
  release: () => session?.run.release(),
});

function checkLesson() {
  if (session?.mode !== 'tutorial' || session.passed) return;
  if (!lessonPassed(lesson, session.log)) return;
  session.passed = true;
  $('lesson-help').textContent = '성공 · 다음 단계로 이어집니다';
  $('training').dataset.state = 'pass';
}

function nextLesson() {
  lessonRetry = !session.passed;
  if (session.passed) lesson++;
  if (lesson === LESSONS.length) return finishTutorial();
  return start('tutorial');
}

function finishTutorial() {
  store(tutorialKey,true);
  lessonRetry = false;
  start();
}

function advanceInput() {
  if (session?.state !== 'playing' || !session.clockReady || !audio.conductor.playing) return false;
  if (performance.now() - lastFrame > MAX_CLOCK_GAP * 1000) return stall();
  const t = audio.conductor.audibleTime();
  if (!session.run.advance(t)) return stall();
  if (session.run.result) { complete(); return false; }
  return true;
}

function stall() {
  frameStats.stalls++;
  pause('화면과 음악의 싱크를 복구했습니다. 마지막 판정 위치부터 이어서 플레이합니다.');
  return false;
}

function effect(event, t, p) {
  const { kind, dash } = event;
  if (kind === 'denied') {
    lastFeedback = judgementFeedback(event, t);
    $('feedback').textContent = '대시 충전 중';
    feedbackEnd = t + 0.3;
    audio.tone('denied', undefined, false, sfxRoot(t));
    return;
  }
  if (kind === 'rhythm') {
    if (session?.mode === 'tutorial') checkLesson();
    const phase = event.action === 'phase' && event.rating !== 'MISS';
    lastFeedback = judgementFeedback(event, t);
    $('feedback').textContent = lastFeedback.word + ' · ' + lastFeedback.detail;
    feedbackEnd = t + 0.48;
    audio.tone(judgementTone(event), undefined, false, sfxRoot(t));
    if (!motion() && event.rating !== 'MISS') arena.burst(p.x,p.y,t,event.rating === 'PERFECT' || phase ? 'just' : 'good',settings.low);
    if (settings.haptics && (phase || event.rating === 'PERFECT')) navigator.vibrate?.(phase ? [9,18,9] : 8);
    return;
  }
  if (!motion()) arena.burst(p.x, p.y, t, kind, settings.low);
  if (kind !== 'dash' && (kind !== 'graze' || t - lastTone > 0.075)) {
    audio.tone(kind);
    lastTone = t;
  }
  if (kind === 'dash') { audio.tone(kind); return; }
  if (kind === 'just' || kind === 'hit') {
    if (settings.haptics) navigator.vibrate?.(kind === 'just' ? 12 : 24);
  }
  if (kind === 'graze' && t < feedbackEnd - 0.16) return;
  $('feedback').textContent = {
    just: '저스트 대시', good: '대시 타이밍', hit: '피격', graze: dash ? '관통' : '그레이즈',
  }[kind];
  $('feedback').dataset.hot = String(kind === 'just' || kind === 'hit');
  feedbackEnd = t + 0.48;
  lastFeedback = judgementFeedback(event, t);
}

// Judgement sounds are pitched in the song's key (a track may modulate).
function sfxRoot(t) { return session?.song?.sfxRoot?.(t) ?? 65; }

function scheduleFrame() {
  if (!raf) raf = requestAnimationFrame(frame);
}

function frame(now) {
  raf = 0;
  if (scene !== 'game' || !session) return;
  const { run, song, state } = session;
  const c = audio.conductor;
  if (state === 'playing' && c.playing) {
    const wallGap = now - lastFrame;
    frameStats.averageMs = 0.94 * frameStats.averageMs + 0.06 * wallGap;
    const clock = c.audibleTime();
    if (wallGap > MAX_CLOCK_GAP * 1000 || (session.clockReady && clock < run.t - 0.055) || !run.advance(clock)) {
      stall();
    } else {
      session.clockReady ||= clock >= run.t;
      paintTime = Math.max(run.t, clock);
      if (run.result) { complete(); return; }
    }
  }
  lastFrame = now;
  const moving = session.state === 'playing' && session.clockReady;
  const t = moving ? paintTime : run.t;
  if (moving && session.mode === 'tutorial' && session.goal && t >= 0 && !session.passed &&
      LESSONS[lesson].id === 'drag' && run.player.dashAt === -Infinity && insideGoal(session.goal, run.rect, run.player)) {
    session.log.reached = true;
    checkLesson();
  }
  const choice = settings.low || frameStats.averageMs > 22;
  const accent = session.flashAt;
  const hud = readHUD(run, t);
  arena.draw(t, {
    game: true, track: song, low: choice, reduced: motion(), flash: settings.flash && !motion(),
    bass: moving && !choice ? audio.bass() : 0, hud,
    notes: run.rhythm.visible(t), resolved: run.rhythm.resolved(t), goal: session.goal, player: run.player, lastHitT: run.lastHitT, clearT: song.clearAt, mercyUntil: run.keeper.mercyUntil,
    invertUntil: t >= accent ? accent + 0.055 : -Infinity,
  });
  paintHUD(run, t, hud);
  if (session.state === 'playing') scheduleFrame();
}

// One HUD state feeds both the canvas poster HUD and the screen-reader copy in the DOM.
function readHUD(run, t) {
  const { keeper, track: song } = run;
  const countUntil = run.mode === 'practice' ? session.begin : 0;
  const count = song.tempo.secToBeat(t);
  const counting = count < countUntil && count >= countUntil - 3.1;
  return {
    score: run.score,
    combo: run.rhythm.combo, accuracy: run.rhythm.accuracy, integrity: keeper.integrityLeft, integrityMax: health.length,
    dash: run.charge(t),
    count: counting ? Math.min(3, Math.ceil(countUntil - count)) : '',
    mode: run.mode, difficulty: difficulty?.label, feedback: lastFeedback,
  };
}

function paintHUD(run, t, state) {
  const { keeper, track: song } = run;
  if (hud.score !== state.score) $('score').textContent = String(hud.score = state.score).padStart(6, '0');
  if (hud.combo !== state.combo) $('combo').textContent = hud.combo = state.combo;
  if (hud.hp !== keeper.integrityLeft) {
    hud.hp = keeper.integrityLeft;
    $('health').setAttribute('aria-valuenow', hud.hp);
    for (const [i, node] of health.entries()) node.classList.toggle('on', i < hud.hp);
  }
  const progress = Math.floor(run.progress * 1000) / 1000;
  if (progress !== hud.progress) $('progress').value = hud.progress = progress;
  const dash = state.dash;
  if (dash !== hud.dash) $('dash').value = hud.dash = dash;
  const position = song.tempo.describe(t);
  const beat = t < 0 ? -1 : position.beat - 1;
  if (beat !== hud.beat) {
    for (const [i, node] of beats.entries()) node.classList.toggle('on', i === beat);
    hud.beat = beat;
  }
  if (state.count !== hud.count) $('count').textContent = hud.count = state.count;
  $('guide').hidden = session.mode !== 'stage' || t > 5 || run.rhythm.combo > 0;
  if (t >= feedbackEnd && $('feedback').textContent) $('feedback').textContent = '';
}

function complete() {
  const { run, mode, song } = session;
  if (mode === 'tutorial') { session.state = 'over'; nextLesson(); return; }
  const result = run.result;
  session.state = 'over';
  audio.stop();
  resetInput();
  const { newBest } = records.put(track.id, difficulty.id, result);
  $('rank').textContent = $('rank').dataset.rank = mode === 'stage' ? result.rank : '–';
  $('rank').setAttribute('aria-label', mode === 'stage' ? `${result.rank} 랭크` : '연습');
  $('result-track').textContent = `${song.title} / ${difficulty.label}`;
  $('result-title').textContent = mode !== 'stage' ? '연습 종료' : result.cleared ? '스테이지 클리어' : '신호를 잃었습니다';
  // poster numerals: leading zeros as outlines, the earned digits solid
  const digits = String(result.score).padStart(7, '0'), zeros = Math.min(digits.length - 1, digits.match(/^0*/)[0].length);
  const zeroSpan = document.createElement('span');
  zeroSpan.className = 'zeros'; zeroSpan.textContent = digits.slice(0, zeros);
  $('result-score').replaceChildren(zeroSpan, digits.slice(zeros));
  $('result-score').setAttribute('aria-label', `${result.score.toLocaleString('ko-KR')}점`);
  const bar = Math.max(1, Math.min(song.bars, Math.ceil(result.progress * song.bars)));
  $('result-meta').textContent = `RESULT // TR.${song.no} ${song.title} // ${difficulty.label} // BAR ${String(bar).padStart(2, '0')}/${song.bars} // SYNC ${Math.floor(result.syncRate * 100)}%`;
  $('record').hidden = !newBest && !result.noHit;
  $('record').textContent = [newBest ? '최고 점수 갱신' : '', result.noHit ? '노히트 클리어' : ''].filter(Boolean).join(' · ');
  const rows = [
    ['RHYTHM COMBO', result.combo], ['MAX COMBO', result.maxCombo],
    ['ACCURACY', (100*result.accuracy).toFixed(1)+'%'], ...Object.entries(result.counts),
    ['EARLY / LATE', result.early+' / '+result.late], ['GRAZE', result.grazed],
    ['PHASE BREAK', result.phaseBreaks], ['INTEGRITY', run.keeper.integrityLeft+'/4'],
    ['진행률', Math.floor(result.progress*100)+'%'],
  ];
  $('apply-offset').hidden = true;
  if (mode === 'calibration') {
    const values = [...session.samples.values()], offset = calibrationOffset(values,settings.offset);
    const spread = calibrationSpread(values), steady = spread <= 45;
    rows.splice(0,rows.length,['탭 수',values.length],['현재 보정',settings.offset+' ms'],
      ['탭 편차', Number.isFinite(spread) ? '±'+Math.round(spread)+' ms' : '—'],
      ['권장 보정',offset === null ? '탭 4회 필요' : steady ? offset+' ms' : offset+' ms (편차 큼 · 재측정 권장)']);
    if (offset !== null && offset !== settings.offset) {
      $('apply-offset').hidden = false;
      $('apply-offset').textContent = offset+' ms 적용';
      $('apply-offset').onclick = () => {
        settings.offset = offset;
        store(settingKey,settings); settingsUI(); $('apply-offset').hidden = true;
      };
    }
  }
  $('stats').replaceChildren(...rows.map(([label, value]) => {
    const row = document.createElement('div'), term = document.createElement('dt'), definition = document.createElement('dd');
    term.textContent = label;
    definition.textContent = value;
    row.append(term, definition);
    return row;
  }));
  $('next-track').hidden = mode !== 'stage' || !result.cleared || selection >= entries.length - 1;
  const phases = song.difficulties.find(d => d.id === difficulty.id)?.rhythm?.filter(n => n.type === 'phase').length;
  resultState = { rank: result.rank, score: result.score, title: song.title, no: song.no, track: song.id, difficulty: difficulty.label, level: difficulty.level,
    newBest: mode === 'stage' && newBest, noHit: mode === 'stage' && result.noHit, practice: mode !== 'stage', progress: result.progress,
    syncRate: result.syncRate, accuracy: result.accuracy, counts: result.counts, early: result.early, late: result.late,
    maxCombo: result.maxCombo, phaseBreaks: result.phaseBreaks, phases: mode === 'stage' ? phases : undefined, hits: result.hits, accent: song.theme?.accent,
    date: new Date().toISOString().slice(0, 10).replace(/-/g, '.') };
  posters.result.stop();
  show('result');
  preparePoster(mode === 'calibration' ? null : { ...resultState });
}

// ------------------------------------------------------------------ result poster image
let posterFile = null, posterRequest = 0;
async function preparePoster(state) {
  const request = ++posterRequest;
  posterFile = null;
  $('poster-save').disabled = $('poster-share').disabled = true;
  $('poster-status').textContent = '';
  $('poster-actions').hidden = !state;
  if (!state) return;
  try {
    const blob = await renderPoster((p, W, H, t) => resultPoster(p, W, H, t, state));
    if (request !== posterRequest) return;
    posterFile = new File([blob], posterName(state), { type: 'image/png' });
    $('poster-save').disabled = false;
    $('poster-share').hidden = !canShareFiles(posterFile);
    $('poster-share').disabled = false;
  } catch {
    if (request === posterRequest) $('poster-status').textContent = '포스터 이미지를 만들지 못했습니다.';
  }
}
$('poster-save').onclick = () => {
  if (!posterFile) return;
  download(posterFile, posterFile.name);
  $('poster-status').textContent = `${posterFile.name} 저장`;
};
$('poster-share').onclick = async () => {
  if (!posterFile) return;
  const text = `NULL//PULSE ${resultState.title} ${resultState.difficulty} — ${resultState.practice ? 'PRACTICE' : 'RANK ' + resultState.rank} ${Number(resultState.score).toLocaleString('en-US')}`;
  const outcome = await sharePoster(posterFile, text);
  $('poster-status').textContent = outcome === 'shared' ? '공유했습니다' : outcome === 'saved' ? `${posterFile.name} 저장` : '';
};

function settingsUI() {
  for (const key of ['music', 'sfx', 'offset']) {
    $(key).value = settings[key];
    $(`${key}-value`).textContent = key === 'offset'
      ? `${settings[key] > 0 ? '+' : ''}${settings[key]} ms` : `${settings[key]}%`;
  }
  for (const key of ['reduced', 'low', 'flash', 'haptics']) $(key).checked = settings[key];
  $('haptics').closest('label').hidden = typeof navigator.vibrate !== 'function';
  document.documentElement.dataset.motion = motion() ? 'reduce' : 'full';
}
for (const key of Object.keys(defaults)) {
  $(key).addEventListener('input', () => {
    settings[key] = typeof defaults[key] === 'boolean' ? $(key).checked : $(key).valueAsNumber;
    store(settingKey, settings);
    settingsUI();
    audio.volume();
    if (scene === 'game' && session) {
      if (measureArena()) session.run.resize(arena.rect);
      scheduleFrame();
    }
  });
}
settingsUI();
posters.title.play();

$('enter').onclick = () => browse();
$('title-back').onclick = () => {
  ++revision;
  cancelSample();
  audio.stop();
  show('title');
};
$('sample').onclick = preview;
$('previous').onclick = () => browse(selection - 1);
$('next').onclick = () => browse(selection + 1);
$('next-track').onclick = () => browse(selection + 1);
$('start').onclick = () => {
  lesson = 0;
  lessonRetry = false;
  start(read(tutorialKey,false) ? 'stage' : 'tutorial');
};
$('tutorial').onclick = () => { lesson = 0; lessonRetry = false; start('tutorial'); };
$('skip').onclick = finishTutorial;
$('calibrate').onclick = () => start('calibration');
$('tap-cal').onpointerdown = e => {
  e.preventDefault();
  if (session.mode !== 'calibration' || !advanceInput()) return;
  const t = inputTime(e.timeStamp), tempo = session.song.tempo;
  const beat = Math.round(tempo.secToBeat(t));
  if (beat < 0 || beat >= 16 || session.samples.has(beat)) return;
  const error = (t-tempo.beatToSec(beat))*1000;
  session.samples.set(beat,error);
  $('lesson-help').textContent = session.samples.size+'회 · '+(error < 0 ? 'EARLY ' : 'LATE ')+Math.abs(Math.round(error))+' ms';
};
$('practice').onclick = () => {
  if (!track) return;
  $('sections').replaceChildren(...track.sections.map(section => {
    const button = document.createElement('button');
    button.textContent = section.name;
    button.type = 'button';
    button.onclick = () => start('practice', section);
    return button;
  }));
  $('practice-picker').showModal();
};
$('pause').onclick = () => pause();
$('resume').onclick = resume;
$('result-back').onclick = $('pause-exit').onclick = () => browse();
$('retry').onclick = $('pause-retry').onclick = () => start(session.mode, session.section);
$('settings-open').onclick = $('pause-settings').onclick = () => {
  if (samplePlaying || pendingSample) { ++revision; cancelSample(); loading(); }
  $('settings').showModal();
};
for (const button of document.querySelectorAll('[data-close]')) button.onclick = () => button.closest('dialog').close();
$('paused').addEventListener('cancel', e => { e.preventDefault(); resume(); });
window.addEventListener('keydown', e => {
  if (e.repeat || session?.state !== 'playing' || scene !== 'game') return;
  if (e.key === 'Escape') pause();
  if (e.code === 'Space' && document.activeElement !== $('pause') && advanceInput()) {
    e.preventDefault();
    session.run.dash(0,0,inputTime(e.timeStamp));
  }
});
