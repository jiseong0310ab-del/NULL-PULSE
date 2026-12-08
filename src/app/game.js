import { judgementFeedback, judgementTone } from './judgement.js';
import { renderPoster, posterName, canShareFiles, download, sharePoster } from './share.js';
import { LESSONS, trainingChart, calibrationOffset, calibrationSpread, aimError, insideGoal, lessonPassed } from './training.js';
import { TRACKS } from '../tracks/registry.js';
import { ArenaRenderer } from '../render/arena-renderer.js';
import { StageRun, MAX_CLOCK_GAP } from '../engine/stage.js';
import { records } from '../engine/scoring.js';
import { bindControls } from '../engine/controls.js';
import { bindResync,eventAudioTime } from '../engine/rhythm/input.js';
import { resyncRecords } from '../engine/rhythm/records.js';
import { releaseResync,resyncVersion } from '../chart/resync-release.js';
import { GameAudio } from './audio.js';
import { PosterStage } from './poster-stage.js';
import { letter } from './lettering-dom.js';
import { titlePoster, resultPoster } from '../render/posters.js';
import { entryArt, drawEntry } from '../render/stage-entry.js';
import { themeOf, themeCss, uiOf } from '../render/theme.js';
import { Library } from './library.js';
import { loadTrackArt } from '../render/track-art.js';
import { PreviewPlayer } from './preview.js';
import { libraryModel, recordSummary, levelCells, duration, rosterLines } from './library-model.js';
import { buildLostSignalShowcase } from '../tracks/lost-signal/resync-showcase.js';
import { buildAfterlightShowcase } from '../tracks/afterlight/resync-showcase.js';
import { buildZeroDivisionShowcase } from '../tracks/zero-division/resync-showcase.js';
import { CANDIDATE_AUDIO_META as TR02_NEURO_AUDIO } from '../tracks/synaptic-error/audio-candidate-meta.js';
import { isPhantomMode, setPhantomMode, onPhantomReady, preloadPhantomPlates, PHANTOM_WHISPER } from '../tracks/false-memory/phantom.js';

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
  reduced: reducedMotion.matches, low: false, flash: false, haptics: false, preview: true };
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
const previewer = new PreviewPlayer(audio);
const shelfModel = libraryModel(TRACKS);
const entries = shelfModel.shelf;
// tracks that ship their own art (manifest art: 'module') install it before any menu paints
await loadTrackArt(entries);
const canvas = $('arena'), arena = new ArenaRenderer(canvas);
const health = [...$('health').children], beats = [...$('beats').children];
let scene = 'title', selection = 0, track, difficulty, session, revision = 0;
let trimming = false; // a history.back() of our own is on its way (see the back guard below)
// QA only: `?autopilot` lets the reference player (src/engine/autopilot.js) drive stage and
// practice runs in the real app, so a whole chart can be played to its end in a browser. Its runs
// are never written to the record store and the result says so.
const qaPilot = new URLSearchParams(location.search).has('autopilot') ? import('../engine/autopilot.js') : null;
const resyncQA=new URLSearchParams(location.search).has('resync-qa');
let freshBest = null; // { track, difficulty } of the best the last stage set — marked NEW until the next stage
let busy = false, listeningContext, previewRevision = 0, previewPending = false;
const DIFFICULTY_IDS = ['normal', 'hard', 'expert'];
const isResync=id=>!!resyncVersion(id)&&!qaPilot;
const identityCache=new Map();
const readBest=(id,d)=>{
 if(!isResync(id))return records.get(id,d);
 const identity=identityCache.get(id)?.get(d);
 return identity?resyncRecords.get(id,d,identity.recordIdentity,identity):null;
};
const libraryKey = 'nullpulse.v4.library';
const lastPick = read(libraryKey, {});
let chosen = typeof lastPick?.difficulty === 'string' ? lastPick.difficulty : 'normal';
const SHOWCASES = {
  'lost-signal': {
    build: buildLostSignalShowcase,
    badge: 'PHASE 02 · SHOWCASE',
    span: 'BAR 13–28 · 29.5s',
    label: '리마스터 쇼케이스',
    code: 'BAR 13–28 →',
    copy: '수작업 대표 구간 — PULSE 3+3+2 워프, 게이트 통과 FLOW, 회전빔 서핑 TRACE. 연습 전용(기록 미저장).',
  },
  afterlight: {
    build: buildAfterlightShowcase,
    badge: 'BATCH 02 · MELODIC',
    span: 'BAR 45–56 · 19.7s',
    label: '멜로딕 쇼케이스',
    code: 'BAR 45–56 →',
    copy: '48.12 1박 완전 정적 HOLD → LIGHT B 황금 선율 TRACE & 유리 벨 FLOW. 연습 전용(기록 미저장).',
  },
  'zero-division': {
    build: buildZeroDivisionShowcase,
    badge: 'BATCH 02 · 7/8 + 5/8',
    span: 'BAR 49–58 · 10.0s',
    label: '변박 분할 쇼케이스',
    code: 'BAR 49–58 →',
    copy: '7/8+5/8 교대 변박 · 8분할 안전 칸 직행 PULSE 워프 & 비대칭 TRACE. 연습 전용(기록 미저장).',
  },
};
const query = new URLSearchParams(location.search);
const showcaseParam = query.get('showcase');
const initialTrack = SHOWCASES[showcaseParam] ? showcaseParam
  : ['1', 'true'].includes(query.get('phantom')) ? 'false-memory'
  : ['1', 'true'].includes(query.get('audio-candidate')) ? 'synaptic-error' : lastPick?.track;
selection = Math.max(0, entries.findIndex(e => e.id === initialTrack));
let raf = 0, lastFrame = 0, feedbackEnd = -Infinity, paintTime = 0, lastTone = -Infinity, lastFeedback = null;
const frameStats = { averageMs: 16.7, stalls: 0 };
let hud = {}, lesson = 0, lessonRetry = false;
const tutorialKey = 'nullpulse.v3.tutorial';
const holdTutorialKey = 'nullpulse.v5.holdTutorial';
const guideKey = 'nullpulse.v4.guideRuns';

function motion() { return settings.reduced || reducedMotion.matches; }

// Brand posters: the title and the result card (the album art lives on the library shelf).
// The title assembles from far away on a first visit and settles quickly on a return; a tap skips
// it, PLAY breaks it apart before the library assembles.
const visitedKey = 'nullpulse.v4.visited';
const firstVisit = !read(visitedKey, false);
let resultState = {}, titleExit = null;
const posters = {
  title: new PosterStage($('title-poster'), (p, W, H, t) => titlePoster(p, W, H, t, {
    roster: rosterLines(TRACKS), intensity: firstVisit ? 1 : 0.4, speed: firstVisit ? 1 : 1.8,
    exit: titleExit == null ? null : (performance.now() - titleExit) / 1000,
  }), { reduced: motion }),
  result: new PosterStage($('result-poster'), (p, W, H, t) => resultPoster(p, W, H, t, resultState), { reduced: motion, settleAfter: 2.4 }),
};

function show(next) {
  const previous = scene;
  scene = next;
  if (next === 'title') applyTheme(null); // the title is the brand poster: hot pink
  if (previous === 'library' && next !== 'library') { stopPreview(); library.leave(); }
  for (const name of ['title', 'library', 'game', 'result']) $(name).hidden = name !== next;
  for (const [name, stage] of Object.entries(posters)) if (name !== next) stage.stop();
  if (posters[next] && !posters[next].running) posters[next].play();
  if (next === 'library' && previous !== 'library') library.enter(selection);
  $('navigation').hidden = next === 'game' || next === 'library';
  document.body.classList.toggle('playing', next === 'game');
  window.scrollTo(0, 0);
  const heading = next === 'game' ? $('pause') : $(next).querySelector('h1');
  heading.tabIndex = next === 'game' ? 0 : -1;
  heading.focus({ preventScroll: true });
  if (next !== 'title') guard();
  else if (history.state?.np === 'guard') { trimming = true; history.back(); }
}

// Back (Android button, iOS edge swipe, browser back): one guard entry sits above the page while
// anything but the title shows, so back steps through the app instead of leaving it — a running
// stage pauses, a paused stage or a result returns to the library, the library to the title.
function guard() {
  if (history.state?.np !== 'guard') history.pushState({ np: 'guard' }, '');
}
window.addEventListener('popstate', () => {
  if (trimming) { trimming = false; if (scene !== 'title') guard(); return; }
  if (scene === 'title') return;
  const dialog = [...document.querySelectorAll('dialog[open]')].find(d => d.id !== 'paused');
  if (dialog) dialog.close();
  else if (scene === 'game' && ['playing', 'resuming'].includes(session?.state)) pause();
  else if (scene === 'game' || scene === 'result') browse();
  else { $('title-back').click(); return; }
  guard();
});

let loadingTimer = 0;
function loading(message = '', delay = 0) {
  clearTimeout(loadingTimer);
  const set = () => { $('status').textContent = message; $('status').hidden = !message; };
  if (message && delay) loadingTimer = setTimeout(set, delay); else set();
}

function libraryButtons() {
  for (const id of ['start', 'practice']) $(id).disabled = !track || busy;
  $('sample').disabled = busy;
}

/** Menus follow the selected track's TrackVisualTheme (accent, text on accent, ground, title cut). */
function applyTheme(theme) {
  const resolved = themeOf(theme ?? 'lost-signal');
  document.documentElement.dataset.ground = theme ? (resolved.ground ?? 'dark') : 'dark';
  document.documentElement.dataset.track = theme ? (resolved.id ?? '') : '';
  for (const [key, value] of Object.entries(themeCss(resolved))) document.documentElement.style.setProperty(key, value);
}

// ------------------------------------------------------------------ MUSIC LIBRARY
const library = new Library({
  root: $('library'), shelf: entries, production: shelfModel.production,
  clock: () => {
    const b = previewer.beat();
    return b ? { beat: b.beat, live: 1, bass: audio.bass() } : null;
  },
  reduced: motion, low: () => settings.low,
  onFocus: showEntry, onCommit: commitEntry, onActivate: () => togglePreview(),
  onFrame: previewMeter,
});
$('library-count').innerHTML = `<b>${shelfModel.countLabel}</b> PLAYABLE <span>/ ${String(shelfModel.total).padStart(2, '0')}</span>`;
$('library-count').setAttribute('aria-label', `플레이 가능한 곡 ${shelfModel.playable}곡, 전체 ${shelfModel.total}곡`);

function syncPhantomUI(entry) {
  const box = $('phantom-pilot');
  if (!box) return;
  const isTR05 = entry?.id === 'false-memory';
  box.hidden = !isTR05;
  if (!isTR05) return;
  const on = isPhantomMode();
  for (const btn of box.querySelectorAll('button[data-phantom]')) {
    btn.setAttribute('aria-pressed', String((btn.dataset.phantom === '1') === on));
  }
  const moodEl = $('track-mood');
  if (moodEl) moodEl.textContent = on ? PHANTOM_WHISPER : (entry.mood ?? '');
  if (on) preloadPhantomPlates();
}

$('phantom-pilot')?.addEventListener('click', e => {
  const btn = e.target.closest('button[data-phantom]');
  if (!btn) return;
  const on = btn.dataset.phantom === '1';
  setPhantomMode(on);
  syncPhantomUI(entries[selection]);
  library.repaintFocus();
});

const TR02_AUDIO_KEY = 'nullpulse.tr02.audioCandidate';
let tr02AudioOverride = null;
function isTR02NeuroAudio() {
  if (tr02AudioOverride !== null) return tr02AudioOverride;
  const q = query.get('audio-candidate');
  if (q === '1' || q === 'true') return true;
  if (q === '0' || q === 'false') return false;
  return read(TR02_AUDIO_KEY, false) === true;
}
function applyAudioVariant(loaded) {
  if (!loaded || loaded.id !== 'synaptic-error') return loaded;
  const origAudio = loaded._origAudio ?? loaded.audio;
  const audioMeta = isTR02NeuroAudio()
    ? { ...TR02_NEURO_AUDIO, url: new URL(`../../${TR02_NEURO_AUDIO.file}`, import.meta.url).href, cacheKey: 'synaptic-error:neuro-v2' }
    : { ...origAudio, cacheKey: 'synaptic-error:original' };
  return { ...loaded, _origAudio: origAudio, audio: audioMeta };
}
function syncAudioPilotUI(entry) {
  const box = $('audio-pilot');
  if (!box) return;
  const isTR02 = entry?.id === 'synaptic-error';
  box.hidden = !isTR02;
  if (!isTR02) return;
  const on = isTR02NeuroAudio();
  for (const btn of box.querySelectorAll('button[data-audio-cand]')) {
    btn.setAttribute('aria-pressed', String((btn.dataset.audioCand === '1') === on));
  }
  const moodEl = $('track-mood');
  if (moodEl) moodEl.textContent = on ? 'AUDIO CANDIDATE // INDEPENDENT NEURO-GLITCH D&B (256 KBPS A/B)' : (entry.mood ?? '');
}
$('audio-pilot')?.addEventListener('click', e => {
  const btn = e.target.closest('button[data-audio-cand]');
  if (!btn) return;
  const on = btn.dataset.audioCand === '1';
  tr02AudioOverride = on;
  store(TR02_AUDIO_KEY, on);
  if (track?.id === 'synaptic-error') track = applyAudioVariant(track);
  syncAudioPilotUI(entries[selection]);
  stopPreview();
  if (settings.preview) audio.unlock().then(() => { watchContext(); autoPreview(); }, () => {});
});

onPhantomReady(() => {
  if (entries[selection]?.id === 'false-memory') library.repaintFocus();
  if (scene === 'result' && resultState?.track === 'false-memory' && resultState?.phantom) {
    posters.result.draw(1e9);
    preparePoster({ ...resultState });
  }
});

/** NP GRID title cut into three slices; the middle one slips (the track's TrackUi). */
function songTitle(entry) {
  const ui = uiOf(entry.theme), el = $('song'), holder = document.createElement('span');
  letter(holder, entry.title, { mode: ui.title, aspect: ui.aspect });
  const svg = holder.querySelector('svg'), box = svg.getAttribute('viewBox').split(' ').map(Number);
  svg.setAttribute('preserveAspectRatio', 'xMinYMid meet');
  el.style.setProperty('--ratio', (box[2] / box[3]).toFixed(3));
  const slices = [0, 1, 2].map(n => {
    const slice = document.createElement('span');
    slice.className = `slice s${n}`;
    slice.append(n ? svg.cloneNode(true) : svg);
    return slice;
  });
  const spoken = document.createElement('span');
  spoken.className = 'sr-only';
  spoken.textContent = entry.title;
  el.replaceChildren(...slices, spoken);
}

/** The centred album changed: everything the registry knows is shown at once (no loading). */
function showEntry(i) {
  const entry = entries[i], root = $('library');
  selection = i;
  applyTheme(entry.theme);
  root.dataset.entrance = uiOf(entry.theme).entrance;
  $('track-number').textContent = `TR.${entry.no}`;
  $('track-meta').textContent = `${entry.bpm} BPM · ${duration(entry.lengthSec)} · ${entry.genre}${isResync(entry.id)?' · RE:SYNC':''}`;
  songTitle(entry);
  const moodEl = $('track-mood');
  if (moodEl) moodEl.textContent = entry.mood ?? '';
  syncPhantomUI(entry);
  syncAudioPilotUI(entry);
  if (entry.id === 'false-memory') preloadPhantomPlates();
  // records can have changed since the last visit (a stage just ended): always re-read them
  if (track?.id === entry.id) renderDifficulties(entry, track.difficulties.map(difficultyView));
  else {
    track = null;
    renderDifficulties(entry, entry.levels.map((level, k) => ({ id: DIFFICULTY_IDS[k], label: DIFFICULTY_IDS[k].toUpperCase(), level })));
  }
  libraryButtons();
  // the detail re-enters with the track's own motion
  root.removeAttribute('data-enter');
  void root.offsetWidth;
  root.setAttribute('data-enter', '');
}

/** The shelf settled on album i: load its bundle, keep the difficulty, preview it. */
async function commitEntry(i) {
  const request = ++revision, entry = entries[i];
  store(libraryKey, { track: entry.id, difficulty: chosen });
  if (track?.id === entry.id) { track = applyAudioVariant(track); autoPreview(); return; }
  loading('곡 정보를 불러오는 중…', 250);
  try {
    const loaded = await entry.load();
    if (request !== revision) return;
    track = applyAudioVariant(isResync(loaded.id)?releaseResync(loaded):loaded);
    if(isResync(loaded.id))identityCache.set(loaded.id,new Map(track.difficulties.map(d=>[d.id,d])));
    choose(track.difficulties.find(d => d.id === chosen) ?? track.difficulties[0]);
    loading();
    autoPreview();
  } catch {
    if (request === revision) loading('곡 정보를 불러오지 못했습니다. 다시 선택해 주세요.');
  } finally {
    if (request === revision) libraryButtons();
  }
}

function difficultyView(d) {
  return { id: d.id, label: d.label, level: d.level, description: d.description,
    notes: d.rhythm?.length, phases: d.rhythm?.filter(n => n.type === 'phase').length };
}

/** Difficulty cards: level, 14-cell meter, best rank on that chart (or unplayed). */
function renderDifficulties(entry, list) {
  const hadFocus = $('difficulties').contains(document.activeElement);
  if (!list.some(d => d.id === chosen)) chosen = list[0].id;
  $('difficulties').replaceChildren(...list.map(d => {
    const r = recordSummary(readBest(entry.id, d.id));
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'radio');
    button.setAttribute('aria-checked', String(d.id === chosen));
    button.tabIndex = d.id === chosen ? 0 : -1;
    button.dataset.id = d.id;
    button.setAttribute('aria-label', `${d.label} 레벨 ${d.level}, ${r.played ? `최고 랭크 ${r.rank}` : '기록 없음'}`);
    button.innerHTML = `<span class="d-label"></span><span class="d-rank${r.played ? '' : ' none'}"></span><b class="d-level"></b><span class="d-meter">${levelCells(d.level).map(on => `<i${on ? ' class="on"' : ''}></i>`).join('')}</span>`;
    button.querySelector('.d-label').textContent = d.label;
    button.querySelector('.d-rank').textContent = r.played ? r.rank : '—';
    button.querySelector('.d-level').textContent = String(d.level).padStart(2, '0');
    if (freshBest?.track === entry.id && freshBest.difficulty === d.id) button.dataset.fresh = '';
    button.onclick = () => (track ? choose(track.difficulties.find(x => x.id === d.id)) : pick(entry, list, d.id));
    return button;
  }));
  if (hadFocus) $('difficulties').querySelector('[aria-checked="true"]')?.focus();
  const current = list.find(d => d.id === chosen);
  renderBest(entry, chosen);
  const facts = current.notes ? `${current.notes} NOTES${current.phases ? ` · ${current.phases} PHASE` : ''} — ` : '';
  $('challenge').textContent = current.description ? facts + current.description : '';
}

function pick(entry, list, id) {
  chosen = id;
  store(libraryKey, { track: entry.id, difficulty: chosen });
  renderDifficulties(entry, list);
}

/** What the record store knows for this chart — unknown fields stay "—", never invented. */
function renderBest(entry, id) {
  const stored = readBest(entry.id,id);
  const r = recordSummary(stored, isResync(entry.id)?records.get(entry.id,id):records.legacy(entry.id, id));
  const box = $('best');
  // a best played on an earlier chart generation of this track (re-chart / re-sync): shown, marked
  const stale = !isResync(entry.id)&&track?.id === entry.id && records.stale(stored, records.chartTag(track));
  const olderV2=isResync(entry.id)?resyncRecords.get(entry.id,id,resyncVersion(entry.id)):null;
  const oldV2Label=olderV2?`<span class="legacy">이전 V2 ${olderV2.rank} · ${olderV2.score.toLocaleString('ko-KR')}</span>`:'';
  const prior = stored?.previous ? `<span class="legacy" title="이전 채보 버전의 기록 · 보존됨">이전 채보 ${stored.previous.rank} · ${Number(stored.previous.score).toLocaleString('ko-KR')}</span>` : '';
  // a v2 (graze-scored) best is kept read-only and shown apart: it is never compared with v3 scores
  const legacy = r.legacy ? `<span class="legacy" title="이전 채점 방식(v2)의 기록 · 보존됨">${isResync(entry.id)?'CLASSIC':'v2'} ${r.legacy.rank} · ${r.legacy.score.toLocaleString('ko-KR')}</span>` : '';
  if (!r.played) {
    box.innerHTML = `<p class="unplayed"><b>NOT PLAYED</b><span>이 난이도의 기록이 아직 없습니다</span></p>${legacy||oldV2Label ? `<p class="flags">${legacy}${oldV2Label}</p>` : ''}`;
    return;
  }
  const cell = (term, value, cls = '') => `<div class="${cls}"><dt>${term}</dt><dd>${value ?? '—'}</dd></div>`;
  const flag = (label, value) => (value == null ? '' : `<span class="${value ? 'on' : 'off'}">${label}</span>`);
  const unknown = r.accuracy == null || r.maxCombo == null || r.noHit == null;
  box.innerHTML = `<dl>${cell('BEST', String(r.score).padStart(7, '0'), 'b-score')}${cell('RANK', r.rank, 'b-rank')}` +
    `${cell('ACC', r.accuracy == null ? null : (r.accuracy * 100).toFixed(1) + '%')}${cell('COMBO', r.maxCombo)}</dl>` +
    `<p class="flags">${flag('CLEAR', r.cleared)}${flag('NO HIT', r.noHit)}${legacy}${oldV2Label}${prior}${stale ? '<small>— 이전 채보 버전의 기록</small>' : ''}${unknown ? '<small>— 이전 기록에 없는 항목</small>' : ''}</p>`;
}

function choose(chart) {
  difficulty = chart;
  chosen = chart.id;
  if (track) store(libraryKey, { track: track.id, difficulty: chosen });
  renderDifficulties(entries[selection], track.difficulties.map(difficultyView));
}

function watchContext() {
  const ctx = audio.ctx;
  if (listeningContext === ctx) return;
  ctx.addEventListener('sinkchange', routeChange);
  listeningContext = ctx;
}

// ------------------------------------------------------------------ preview (highlight loop)
function previewState() {
  const on = previewer.playing || previewPending;
  $('sample').setAttribute('aria-pressed', String(on));
  $('sample').dataset.state = previewPending ? 'loading' : previewer.playing ? 'playing' : 'off';
  $('sample').setAttribute('aria-label', on ? '미리 듣기 정지' : '미리 듣기 재생');
}

let meterBeat = -1;
/** Beat cells on the preview button follow the preview (called every library frame). */
function previewMeter() {
  const b = previewer.beat(), cells = $('sample').querySelectorAll('.cells i');
  const beat = b ? Math.floor(b.beat) : -1;
  if (beat === meterBeat) return;
  meterBeat = beat;
  cells.forEach((cell, n) => cell.classList.toggle('on', b ? (motion() || n === ((beat % 4) + 4) % 4) : false));
}

function stopPreview() {
  ++previewRevision;
  previewPending = false;
  previewer.stop();
  previewState();
  previewMeter();
}

/** Start the selected album's highlight if the player wants previews and audio is allowed. */
async function autoPreview() {
  if (!settings.preview || scene !== 'library' || !track || busy || document.hidden) return;
  // iOS Safari: audio starts only after a gesture resumed the context; until then, wait for a tap
  if (!audio.ctx || audio.ctx.state !== 'running') return;
  if (previewer.trackId === track.id) return;
  const request = ++previewRevision, song = track;
  previewPending = true;
  previewState();
  try {
    const decoded = await audio.load(song);
    if (request !== previewRevision || song !== track || scene !== 'library' || !settings.preview) return;
    watchContext();
    previewer.play(song, decoded);
  } catch (error) {
    if (request === previewRevision && error?.name !== 'AbortError') loading('미리 듣기를 불러오지 못했습니다.');
  } finally {
    if (request === previewRevision) { previewPending = false; previewState(); }
  }
}

/** Tap on the selected album or the preview button: a user gesture, so audio may start here. */
function togglePreview() {
  if (previewer.playing || previewPending) {
    settings.preview = false;
    store(settingKey, settings);
    stopPreview();
  } else {
    settings.preview = true;
    store(settingKey, settings);
    audio.unlock().then(() => { watchContext(); autoPreview(); }, () => loading('오디오를 시작하지 못했습니다. 다시 눌러 주세요.'));
  }
  settingsUI();
}

/** Open the MUSIC LIBRARY on album `index` (from the title, a result, or the pause menu). */
function browse(index = selection) {
  ++revision;
  if ($('paused').open) $('paused').close();
  audio.stop();
  session = null;
  busy = false;
  resetInput();
  if (!entries.length) { show('title'); return; }
  const target = (index + entries.length) % entries.length;
  if (scene === 'library') { library.select(target); return; }
  selection = target;
  show('library');
  libraryButtons();
}

function measureArena() {
  const box = $('field').getBoundingClientRect();
  if (!box.width || !box.height) return false;
  const dpr = settings.low ? 1 : Math.min(1.75, window.devicePixelRatio || 1);
  if (box.width === arena.W && box.height === arena.H && dpr === arena.dpr) return false;
  arena.resize(box.width, box.height, dpr);
  return true;
}

async function start(mode = 'stage', section = null, overrideDifficulty = null) {
  const activeDiff = overrideDifficulty ?? difficulty;
  if (busy || !track || !activeDiff) return;
  const request = ++revision;
  stopPreview();
  $('practice-picker').close();
  $('paused').close();
  audio.stop();
  if (session) session.state = 'loading';
  const song = { ...track, chart: activeDiff.chart, rhythm: activeDiff.rhythm, rhythmRules: ['stage','practice'].includes(mode)?activeDiff.rhythmRules:undefined };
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
  song.rhythmById = new Map((song.rhythm ?? []).map(n => [n.id, n]));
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
    let autopilot = false;
    if (qaPilot && ['stage', 'practice'].includes(mode)) {
      const pilot = new (await qaPilot).Autopilot(run), step = run.step.bind(run);
      run.step = () => { pilot.steer(); step(); };
      autopilot = true;
    }
    session = { run, song, mode, section, begin, autopilot, activeDiff, overrideDifficulty, state: 'playing', clockReady: false, flashAt: song.presentation?.invertAt
      ? song.tempo.posToSec(...song.presentation.invertAt) : Infinity };
    session.samples = new Map();
    // the controls guide is for the first three stage runs only (then it is HUD noise)
    const guideRuns = Number(read(guideKey, 0)) || 0;
    session.guide = mode === 'stage' && guideRuns < 3;
    if (session.guide) store(guideKey, guideRuns + 1);
    // the album breaks into the stage over the first two count-in beats (TrackUi.entrance)
    session.entry = ['stage', 'practice'].includes(mode) && !motion() ? {
      art: entryArt(song.id, Math.min(arena.W, arena.H) * 0.8, arena.dpr), style: uiOf(song.theme).entrance,
      accent: song.theme?.accent ?? '#FF1E56', ground: song.theme?.ground ?? 'dark', second: song.theme?.second ?? '#BCD3E6',
      paper: song.theme?.paper, ink: song.theme?.ink,
      from: begin - beatsBefore, to: begin - 1,
    } : null;
    session.goal = goal;
    session.log = { reached: false, dashes: [], rhythm: run.rhythm };
    $('resync-dash').hidden=!run.v2;
    $('resync-dash').dataset.ready = 'true';
    canvas.setAttribute('aria-label',run.v2?'원형 터치, 마름모 이동 수집, 연결된 원 궤적 추적':'드래그로 이동, 플릭 또는 두 번 탭으로 대시');
    $('guide').querySelector('span').textContent=run.v2?'○ 터치 · ◇ 이동 수집 · 연결선 따라가기':'흰 선은 예고 · 드래그로 이동 · 플릭 또는 두 번 탭으로 대시';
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
    // Paint frame 0 synchronously so { alpha: false } never flashes #000 on paper-ground tracks
    paintStage(from, false);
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
  else if (previewer.playing || previewPending) stopPreview();
}
function interrupted() { pause('오디오 재생이 일시 중단되었습니다.'); }
function audioEnded() {
  if (session?.state === 'playing' && !session.run.result) pause('오디오가 중단되었습니다. 이어하기를 눌러 주세요.');
}

function leave() {
  if (scene === 'game') pause('화면을 벗어나 재생을 일시정지했습니다.');
  else if (previewer.playing || previewPending || busy) {
    ++revision;
    stopPreview();
    audio.stop();
    busy = false;
    libraryButtons();
    loading();
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leave();
  else if (scene === 'game' && session?.state === 'paused' && !$('paused').open) $('paused').showModal();
  else if (scene === 'library') { library.resume(); autoPreview(); }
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

const resetLegacy = bindControls(canvas, {
  ready: () => !session?.run?.v2 && advanceInput(),
  drag: (x, y) => session.run.drag(x,y),
  dashTo: (x, y, stamp) => aimedDash('tap', run => run.dashTo(x, y, inputTime(stamp))),
  dash: (x, y, stamp) => aimedDash('flick', run => run.dash(x, y, inputTime(stamp))),
  release: () => session?.run.release(),
});

// Same snapshot for timestamp mapping and physical advance; fixed tick can lag ≤4.17ms.
function resyncSnapshot(stamp){
 if(!session?.run?.v2||session.state!=='playing'||!session.clockReady||!audio.conductor.playing)return null;
 const now=audio.conductor.audibleTime(),t=eventAudioTime(stamp,performance.now(),now,performance.timeOrigin);
 if(t===null)return null;
 if(!advanceInput(now))return null;
 return t;
}
const resetResync=bindResync(canvas,{
 snapshot:resyncSnapshot,
 down:e=>session?.run.tap(e),
 traceMove:e=>session?.run.traceMove(e),
 traceActive:id=>session?.run.rhythm?.trace?.pointerId===id,
 drag:(dx,dy)=>session?.run.drag(dx,dy),
 release:()=>session?.run.release(),
 releasePointer:id=>session?.run.releasePointer(id),
 resetTrace:()=>session?.run.resetRhythmInput(),
});
const resetInput=()=>{resetLegacy();resetResync();};
function v2Dash(e){
 const t=resyncSnapshot(e.timeStamp);if(t!==null)session.run.dash(0,0,t);
}
$('resync-dash').addEventListener('pointerdown',e=>{e.preventDefault();v2Dash(e);});
$('resync-dash').addEventListener('click',e=>{if(e.detail===0)v2Dash(e);});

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
  store(tutorialKey, true);
  store(holdTutorialKey, true);
  lessonRetry = false;
  start();
}

function advanceInput(now) {
  if (session?.state !== 'playing' || !session.clockReady || !audio.conductor.playing) return false;
  if (performance.now() - lastFrame > MAX_CLOCK_GAP * 1000) return stall();
  const t = now??audio.conductor.audibleTime();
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
    if (session?.run?.v2) {
      const meta = session.song?.rhythmById?.get(event.id);
      audio.musicalHit(
        { ...event, midi: meta?.midi, role: meta?.role, intensity: meta?.intensity, cadence: meta?.cadence },
        { trackId: session.song.id, root: sfxRoot(t), combo: session.run.rhythm.combo },
      );
    } else {
      audio.tone(judgementTone(event), undefined, false, sfxRoot(t));
    }
    if (!motion() && event.rating !== 'MISS' && event.rating !== 'RELEASE') {
      arena.burst(p.x, p.y, t, event.rating === 'PERFECT' || event.rating === 'HOLD' || phase ? 'just' : 'good', settings.low);
    }
    if (settings.haptics && (phase || event.rating === 'PERFECT' || event.rating === 'HOLD')) navigator.vibrate?.(phase ? [9, 18, 9] : 8);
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

function paintStage(t, moving) {
  const { run, song } = session;
  const choice = settings.low || frameStats.averageMs > 22;
  const accent = session.flashAt;
  const hudState = readHUD(run, t);
  const entry = session.entry, beatNow = entry ? song.tempo.secToBeat(t) : 0;
  if (entry && beatNow >= entry.to) session.entry = null;
  arena.draw(t, {
    entry: session.entry ? (ctx, W, H) => drawEntry(ctx, W, H, (beatNow - entry.from) / (entry.to - entry.from), entry.art, entry) : null,
    game: true, track: song, low: choice, reduced: motion(), flash: !run.v2 && settings.flash && !motion(),
    bass: moving && !choice ? audio.bass() : 0, hud: hudState,
    notes: run.rhythm.visible(t), resolved: run.rhythm.resolved(t), trace:run.v2?run.rhythm.trace:null, goal: session.goal, player: run.player, lastHitT: run.lastHitT, clearT: song.clearAt, mercyUntil: run.keeper.mercyUntil,
    invertUntil: t >= accent ? accent + 0.055 : -Infinity,
  });
  paintHUD(run, t, hudState);
}

function frame(now) {
  raf = 0;
  if (scene !== 'game' || !session) return;
  const { run, state } = session;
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
  if(resyncQA&&run.v2){canvas.dataset.songTime=String(t);canvas.dataset.judged=String(run.rhythm.events.size);canvas.dataset.coreX=String(run.player.x);canvas.dataset.coreY=String(run.player.y);canvas.dataset.grades=JSON.stringify(run.rhythm.counts);canvas.dataset.events=JSON.stringify([...run.rhythm.events.values()].map(({id,rating,action})=>({id,rating,action})));}
  if (moving && session.mode === 'tutorial' && session.goal && t >= 0 && !session.passed &&
      LESSONS[lesson].id === 'drag' && run.player.dashAt === -Infinity && insideGoal(session.goal, run.rect, run.player)) {
    session.log.reached = true;
    checkLesson();
  }
  paintStage(t, moving);
  if (session.state === 'playing') scheduleFrame();
}

// One HUD state feeds both the canvas poster HUD and the screen-reader copy in the DOM.
function readHUD(run, t) {
  const { keeper, track: song } = run;
  const countUntil = run.mode === 'practice' ? session.begin : 0;
  const count = song.tempo.secToBeat(t);
  const counting = count < countUntil && count >= countUntil - 3.1;
  // live accuracy is over the weighted notes judged so far (null before the first); once every note
  // and hold completes it equals the result's accuracy, which stays defined over the whole chart
  const r = run.rhythm;
  return {
    score: run.score,
    combo: r.combo, accuracy: r.liveAccuracy, integrity: keeper.integrityLeft, integrityMax: health.length,
    dash: run.charge(t),
    count: counting ? Math.min(3, Math.ceil(countUntil - count)) : '',
    mode: run.mode, difficulty: session?.activeDiff?.label ?? difficulty?.label, feedback: lastFeedback,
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
  if (dash !== hud.dash) {
    $('dash').value = hud.dash = dash;
    if (run.v2) $('resync-dash').dataset.ready = String(dash >= 1);
  }
  const position = song.tempo.describe(t);
  const beat = t < 0 ? -1 : position.beat - 1;
  if (beat !== hud.beat) {
    // E1: cells past the bar's length rest (7/8 and 5/8 bars are shorter than four beats)
    for (const [i, node] of beats.entries()) { node.classList.toggle('on', i === beat); node.classList.toggle('rest', t >= 0 && i >= Math.ceil(position.beats ?? 4)); }
    hud.beat = beat;
  }
  if (state.count !== hud.count) $('count').textContent = hud.count = state.count;
  $('guide').hidden = !session.guide || t > 5 || run.rhythm.combo > 0;
  if (t >= feedbackEnd && $('feedback').textContent) $('feedback').textContent = '';
}

function complete() {
  const { run, mode, song } = session;
  const activeDiff = session.activeDiff ?? difficulty;
  if (mode === 'tutorial') { session.state = 'over'; nextLesson(); return; }
  const result = run.result;
  session.state = 'over';
  audio.stop();
  resetInput();
  const experimentalAudio = song.audio?.cacheKey === 'synaptic-error:neuro-v2';
  const skipStore = session.autopilot || !!session.overrideDifficulty || experimentalAudio;
  const { newBest,status:recordStatus } = skipStore ? { newBest: false } : run.v2 ? resyncRecords.put(track.id,activeDiff.id,result,activeDiff.recordIdentity,activeDiff) : records.put(track.id, activeDiff.id, result, records.chartTag(track));
  freshBest = mode === 'stage' && newBest ? { track: track.id, difficulty: activeDiff.id } : null;
  $('rank').textContent = $('rank').dataset.rank = mode === 'stage' ? result.rank : '–';
  $('rank').setAttribute('aria-label', mode === 'stage' ? `${result.rank} 랭크` : '연습');
  $('result-track').textContent = `${song.title} / ${activeDiff.label}`;
  $('result-title').textContent = session.overrideDifficulty ? '쇼케이스 완료' : mode !== 'stage' ? '연습 종료' : result.cleared ? '스테이지 클리어' : '신호를 잃었습니다';
  // poster numerals: leading zeros as outlines, the earned digits solid
  const digits = String(result.score).padStart(7, '0'), zeros = Math.min(digits.length - 1, digits.match(/^0*/)[0].length);
  const zeroSpan = document.createElement('span');
  zeroSpan.className = 'zeros'; zeroSpan.textContent = digits.slice(0, zeros);
  $('result-score').replaceChildren(zeroSpan, digits.slice(zeros));
  $('result-score').setAttribute('aria-label', `${result.score.toLocaleString('ko-KR')}점`);
  const bar = Math.max(1, Math.min(song.bars, Math.ceil(result.progress * song.bars)));
  $('result-meta').textContent = `RESULT // TR.${song.no} ${song.title} // ${activeDiff.label} // BAR ${String(bar).padStart(2, '0')}/${song.bars} // SYNC ${Math.floor(result.syncRate * 100)}%`;
  const recordFailed=run.v2&&recordStatus&&!['saved','ineligible'].includes(recordStatus);
  $('record').hidden = !newBest && !result.noHit && !session.autopilot && !session.overrideDifficulty && !experimentalAudio && !recordFailed;
  $('record').textContent = session.autopilot ? 'AUTOPILOT (QA) — 기록하지 않음'
    : experimentalAudio ? 'NEURO V2 — 실험 음원 (기록 미저장)'
    : session.overrideDifficulty ? 'SHOWCASE — 실험 구간(기록 미저장)'
    : [newBest ? '최고 점수 갱신' : '', result.noHit ? '노히트 클리어' : '', recordFailed ? '기록을 저장하지 못했습니다' : ''].filter(Boolean).join(' · ');
  const rows = [
    ['RHYTHM COMBO', result.combo], ['MAX COMBO', result.maxCombo],
    ['ACCURACY', (100*result.accuracy).toFixed(1)+'%'], ...Object.entries(result.counts),
    ['EARLY / LATE', result.early+' / '+result.late], ['GRAZE', result.grazed],
    ...(run.v2?Object.entries(result.byType).map(([k,v])=>[k.toUpperCase(),v===null?'—':(100*v).toFixed(1)+'%']):[['PHASE BREAK', result.phaseBreaks]]),
    ...(run.v2?[['MEDALS',[result.fc?'FC':'',result.ap?'AP':'',result.noHit?'NH':'',result.nullSync?'NULL//SYNC':''].filter(Boolean).join(' · ')||'—']]:[]),
    ...(result.holdTotal ? [['HOLD NODE', `${result.holds}/${result.holdTotal}`]] : []),
    ['INTEGRITY', run.keeper.integrityLeft+'/4'],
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
  const phases = song.difficulties.find(d => d.id === activeDiff.id)?.rhythm?.filter(n => n.type === 'phase').length;
  resultState = { rank: result.rank, score: result.score, title: song.title, no: song.no, track: song.id, difficulty: activeDiff.label, level: activeDiff.level,
    newBest: mode === 'stage' && newBest, noHit: mode === 'stage' && result.noHit, practice: mode !== 'stage', progress: result.progress,
    syncRate: result.syncRate, accuracy: result.accuracy, counts: result.counts, early: result.early, late: result.late,
    rules:result.rules, fc:result.fc, ap:result.ap, nullSync: result.nullSync, maxCombo: result.maxCombo, phaseBreaks: result.phaseBreaks, phases: mode === 'stage' ? phases : undefined, hits: result.hits,
    accent: song.theme?.accent, accentInk: song.theme?.accentInk, ground: song.theme?.ground, paper: song.theme?.paper, ink: song.theme?.ink,
    phantom: song.id === 'false-memory' ? isPhantomMode() : undefined,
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
  for (const key of ['reduced', 'low', 'flash', 'haptics', 'preview']) $(key).checked = settings[key];
  $('haptics').closest('label').hidden = typeof navigator.vibrate !== 'function';
  $('offset-mark').style.setProperty('--offset-pos', `${(settings.offset + 200) / 4}%`);
  const canCalibrate = scene === 'library' && !!track && !busy;
  $('settings-calibrate').disabled = !canCalibrate;
  $('calibrate-hint').hidden = canCalibrate || scene === 'game';
  $('settings-calibrate').hidden = scene === 'game';
  document.documentElement.dataset.motion = motion() ? 'reduce' : 'full';
}
for (const key of Object.keys(defaults)) {
  $(key).addEventListener('input', () => {
    settings[key] = typeof defaults[key] === 'boolean' ? $(key).checked : $(key).valueAsNumber;
    store(settingKey, settings);
    settingsUI();
    audio.volume();
    if (key === 'preview' && scene === 'library') {
      if (settings.preview) audio.unlock().then(() => { watchContext(); autoPreview(); }, () => {});
      else stopPreview();
    }
    if ((key === 'reduced' || key === 'low') && scene === 'library') library.resume();
    if (scene === 'game' && session) {
      if (measureArena()) session.run.resize(arena.rect);
      scheduleFrame();
    }
  });
}
settingsUI();
posters.title.play();

$('enter').onclick = () => {
  if (titleExit != null) return;
  // the PLAY tap is the gesture that allows audio (iOS Safari): the library preview may start
  if (settings.preview) audio.unlock().then(watchContext, () => {});
  store(visitedKey, true);
  if (motion()) { browse(); return; }
  // the title breaks apart (0.42 s), then the library assembles
  titleExit = performance.now();
  $('title').classList.add('leaving');
  posters.title.skip(3);
  setTimeout(() => {
    titleExit = null;
    $('title').classList.remove('leaving');
    if (scene !== 'title') return;
    browse();
    const root = $('library');
    root.setAttribute('data-arrive', '');
    setTimeout(() => root.removeAttribute('data-arrive'), 800);
  }, 420);
};
// skip the entrance: a tap on the poster or any key
$('title-poster').addEventListener('pointerdown', () => posters.title.skip(3));
window.addEventListener('keydown', e => { if (scene === 'title' && e.target === document.body) posters.title.skip(3); });
$('title-back').onclick = () => {
  ++revision;
  audio.stop();
  show('title');
};
$('sample').onclick = () => togglePreview();
$('index-open').onclick = () => library.openIndex();
$('library-settings').onclick = () => { settingsUI(); $('settings').showModal(); };
$('settings-calibrate').onclick = () => { $('settings').close(); start('calibration'); };
$('next-track').onclick = () => browse(selection + 1);
$('start').onclick = () => {
  lessonRetry = false;
  if(difficulty?.rhythmRules==='resync-1'){
    if(!read('nullpulse.resync.guide',false))$('resync-guide').showModal();else start('stage');return;
  }
  const doneCore = read(tutorialKey, false);
  const hasHold = !!difficulty?.rhythm?.some(n => n.type === 'hold');
  if (!doneCore) {
    lesson = 0;
    start('tutorial');
  } else if (hasHold && !read(holdTutorialKey, false)) {
    lesson = LESSONS.findIndex(l => l.id === 'hold');
    start('tutorial');
  } else {
    start('stage');
  }
};
$('tutorial').onclick = () => { if(difficulty?.rhythmRules==='resync-1'){$('practice-picker').close();$('resync-guide').showModal();return;} lesson = 0; lessonRetry = false; start('tutorial'); };
$('resync-start').onclick=()=>{$('resync-guide').close();store('nullpulse.resync.guide',true);start('stage');};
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
// Practice: the song's sections as a timeline — each at its real position and length.
$('practice').onclick = () => {
  if (!track) return;
  const showcaseBox = $('showcase-box');
  if (showcaseBox) {
    const spec = SHOWCASES[track.id];
    showcaseBox.hidden = !spec;
    if (spec) {
      $('showcase-badge').textContent = spec.badge;
      $('showcase-span').textContent = spec.span;
      $('showcase-copy').textContent = spec.copy;
      $('showcase-label').textContent = spec.label;
      $('showcase-code').textContent = spec.code;
      $('start-showcase').onclick = () => {
        const sc = spec.build(track);
        start('practice', sc.section, sc.difficulty);
      };
    }
  }
  const end = track.clearAt ?? track.sections.at(-1).end, pct = x => `${(100 * x / end).toFixed(2)}%`;
  $('section-map').replaceChildren(...track.sections.map((section, n) => {
    const cell = document.createElement('i');
    cell.style.setProperty('--w', String(section.end - section.start));
    cell.style.setProperty('--n', String(n % 4));
    return cell;
  }));
  $('sections').replaceChildren(...track.sections.map(section => {
    const li = document.createElement('li'), button = document.createElement('button');
    button.type = 'button';
    const bars = `BAR ${String(section.from).padStart(2, '0')}–${String(section.to).padStart(2, '0')} · ${duration(section.start).slice(0, 5)}–${duration(section.end).slice(0, 5)}`;
    button.innerHTML = '<span class="name"></span><span class="bars"></span><i class="span"></i>';
    button.querySelector('.name').textContent = section.name;
    button.querySelector('.bars').textContent = bars;
    button.querySelector('.span').style.cssText = `--a:${pct(section.start)};--w:${pct(section.end - section.start)}`;
    button.setAttribute('aria-label', `${section.name}, ${section.to - section.from + 1}마디, ${bars}`);
    button.onclick = () => start('practice', section);
    li.append(button);
    return li;
  }));
  $('practice-picker').showModal();
};
$('pause').onclick = () => pause();
$('resume').onclick = resume;
$('result-back').onclick = $('pause-exit').onclick = () => browse();
$('retry').onclick = $('pause-retry').onclick = () => start(session.mode, session.section, session.overrideDifficulty);
$('settings-open').onclick = $('pause-settings').onclick = () => {
  settingsUI();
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
// MUSIC LIBRARY keys: ←/→ move along the shelf (unless a control that uses arrows has focus);
// inside the difficulty radio group the arrows move the difficulty instead.
window.addEventListener('keydown', e => {
  if (scene !== 'library' || e.defaultPrevented || document.querySelector('dialog[open]')) return;
  const arrows = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
  if (!(e.key in arrows)) return;
  const inRadios = $('difficulties').contains(document.activeElement);
  if (inRadios) {
    const buttons = [...$('difficulties').children], at = buttons.findIndex(b => b.getAttribute('aria-checked') === 'true');
    const next = buttons[(at + arrows[e.key] + buttons.length) % buttons.length];
    e.preventDefault();
    next.click();
    $('difficulties').querySelector('[aria-checked="true"]')?.focus();
    return;
  }
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.target.closest?.('input, #shelf-track')) return;
  e.preventDefault();
  library.select(library.focus + arrows[e.key]);
});
