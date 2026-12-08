# NULL//PULSE — CAPABILITY REGISTRY

> 상태: **AUTHORITATIVE (`origin/main` `a366064` + `RF-02 starter` 기준)**
> 목적: 저장소에 이미 존재하는 재사용 가능한 기술/창작 역량과 그 인터페이스·사용처·테스트·개선 과제를 한눈에 파악해 중복 구현을 방지한다.

---

## 1. Engine & Timing (`Layer 1 — UNIVERSAL CORE`)

| 역량 | 파일 | 주요 인터페이스 / Export | 현재 사용처 | 검증 테스트 | 알려진 공백 / 개선 과제 |
|---|---|---|---|---|---|
| **Sample-accurate Audio Clock** | `src/engine/conductor.js`, `src/engine/sync-onset.js` | `Conductor`, `AudioScheduler`, `detectOnset` | `game.js`, `preview.html`, `audio-loader` | `tests/engine.test.mjs`, `tests/audio.test.mjs` | 블루투스 등 OS 출력 지연은 실기기 보정 의존 |
| **Decoder Delay & Gain Loader** | `src/engine/audio-loader.js` | `createAudioContext`, `loadTrackAudio` | `src/app/audio.js` | `tests/external-audio.test.mjs` | `playbackGainDb` 후단 처리(외부 MP3 무변조) 지원 |
| **Tempo & Meter Maps (E1/E8)** | `src/engine/tempo-map.js`, `src/engine/anchor-tempo-map.js` | `TempoMap`, `AnchorTempoMap` | TR01–04(`TempoMap`), TR05(`AnchorTempoMap`) | `tests/meter-map.test.mjs`, `tests/external-audio.test.mjs` | TR04(7/8+5/8)·TR05(2/4 pickup+비트앵커) 실전 검증 |
| **Multi-touch Contact Router** | `src/engine/rhythm/contact-router.js`, `src/engine/rhythm/input.js` | `ContactRouter`, `bindResync`, `eventAudioTime` | `game.js` V2 스테이지 | `tests/resync-migration.test.mjs` | `preview.html` 미연결 (RF-02에서 연결 예정) |
| **RE:SYNC V2 Rhythm Engine** | `src/engine/rhythm/{engine,timing,pulse,flow,trace,sweep,world,score}.js` | `RhythmV2`, `grade`, `pickPulse`, `entryFraction`, `TraceCoverage`, `worldDistance`, `checkResyncContact` | `StageRun` (`v2` 모드: TR01, TR03, 3종 쇼케이스) | `tests/resync-*.test.mjs` | `settle()` 전체 재스캔 및 `visible(t)` 프레임 할당 최적화 여지 |
| **Classic Stage & Collision Engine** | `src/engine/{stage,pulse-sync,controls,scoring,autopilot}.js` | `StageRun`, `PulseSync`, `bindControls`, `ScoreKeeper`, `Autopilot` | TR02, TR04, TR05 본편 & `preview.html` | `tests/stage.test.mjs`, `tests/pulse-sync.test.mjs`, `tests/playthrough.test.mjs` | TR02/04/05 V2 전환 완료 전까지 보존 필수 |
| **Versioned Record Persistence** | `src/engine/rhythm/{records,record-integrity}.js`, `src/engine/scoring.js` | `resyncRecords`, `validRecord`, `records` (v3/v2) | `game.js`, `library-model.js` | `tests/resync-records.test.mjs`, `tests/score.test.mjs` | 백업 내보내기/가져오기 UI 미연결 (엔진 API만 존재) |

---

## 2. Chart, Validation & Route Diagnostics (`Layer 1 & Layer 2`)

| 역량 | 파일 | 주요 인터페이스 / Export | 현재 사용처 | 검증 테스트 | 알려진 공백 / 개선 과제 |
|---|---|---|---|---|---|
| **Attack & Zone Geometry (E2)** | `src/chart/timeline.js`, `src/chart/geometry.js`, `src/chart/schema.js` | `compileChart`, `Timeline`, `arenaRect`, `toPx`, `hazardDistance`, `openCells` | 전곡(01–05) | `tests/chart.test.mjs`, `tests/zone.test.mjs` | `TEST_FIELDS` 480px 상한 대비 큰 데스크톱/iPad 필드 보완 필요 |
| **Recall Macro System (E3)** | `src/chart/macros.js` | `compileMacros` / RECALL 변환기 | TR05 `false-memory/charts.js` | `tests/chart-macros.test.mjs` | 기억 변형/오차 패턴을 타 트랙에도 재활용 가능 |
| **RE:SYNC Profile Adapter & Authoring** | `src/chart/{resync-adapter,resync-authoring,resync-profiles,resync-release,rhythm-v2-schema,record-identity}.js` | `compileResyncDifficulty`, `releaseResync`, `validateRhythmV2`, `chartIdentity` | TR01(`resync.js`), TR03(`afterlight`), 3종 쇼케이스 | `tests/resync-authoring.test.mjs`, `tests/resync-catalog.test.mjs` | `resync-release.js`의 트랙 직접 import 제거 필요 |
| **Reference Route Diagnostics** | `src/engine/rhythm/reference-player.js`, `tools/validate-resync-*.mjs`, `tools/validate-chart.mjs` | `performResync`, `checkChart` | CI fast/full regression | `tests/resync-reference.test.mjs` | 기계 경로 통과 ≠ 사람 재미/플레이 가능성 |
| **Chart CLI** | `tools/chart/{cli,events,report}.mjs` | `npm run chart:{inspect,events,compile,validate}` | 채보 분석/검증 CLI | `chart` npm scripts | RE:SYNC V2 리듬 단위 diff/inspect 확대 가능 |

---

## 3. Rendering, Visual Systems & Audio (`Layer 2 — SHARED CREATIVE LIBRARY`)

| 역량 | 파일 | 주요 인터페이스 / Export | 현재 사용처 | 검증 테스트 | 알려진 공백 / 개선 과제 |
|---|---|---|---|---|---|
| **Unified Pen (2D Canvas & SVG)** | `src/render/pen.js`, `src/render/motifs.js`, `src/render/motion.js` | `CanvasPen`, `SvgPen`, `hash`, `ease` | `posters.js`, `art.js`, `poster-stage.js`, `tools/build-art.mjs` | `tests/result-poster.test.mjs` | 이미지 자산(`p.photo`) 크롭/블렌드 지원 |
| **NP GRID Display Type** | `src/render/lettering.js`, `src/app/lettering-dom.js` | `letter`, SVG/Canvas 서체 렌더 | 타이틀, 라이브러리 곡명 슬라이스, 포스터 | `tools/type-specimen.html` | 영문/숫자/기호 중심(한글 UI는 시스템 산세리프) |
| **Theme Contrast & Distinctness Guard** | `src/render/theme.js` | `validateTheme`, `distinctThemes`, `themeOf` | 전곡(01–13 매니페스트) | `tests/theme.test.mjs`, `tests/registry.test.mjs` | TR01–03 테마가 아직 공용 `THEMES`에 내장됨 |
| **Per-Track Art Plugin Slot** | `src/render/track-art.js` | `loadTrackArt`, `installTrackArt`, `artProblems`, `ART_SLOTS` | TR04, TR05 (`art: 'module'`) | `tests/track-gate.test.mjs`, `tests/phantom-art.test.mjs` | TR01–03(`art: 'builtin'`)도 동일 슬롯으로 통합 가능 |
| **4-Layer Arena & Note Renderers** | `src/render/{arena-renderer,resync-notes,pulse-notes,poster-hud,stage-entry,shapes}.js` | `ArenaRenderer`, `drawResyncNotes`, `drawEntry` | `game.js`, `preview.html`, `tools/frames.html` | `tests/resync-stage.test.mjs`, browser smoke | 프레임별 가독성·타격 이펙트 고도화 여지 |
| **Musical Input SFX & Bus Limiter** | `src/app/audio.js`, `src/app/musical-sfx.js`, `src/app/audio-cache.js` | `GameAudio` (+ `sfxLimiter`), `playMusicalHit`, `TRACK_SFX_PALETTES`, `AudioCache` | `game.js` V2 스테이지 | `tests/audio-cache.test.mjs`, `tests/experiments-isolation.test.mjs` | 클래식 트랙(02/04/05)과 `preview.html`에는 미연결; 순수 오실레이터+노이즈 합성(실제 샘플/스템 미지원) |
| **Experiment & Pilot Isolation** | `src/app/experiments.js` *(RF-02 starter 신규)* | `getShowcase`, `createAudioCandidatePilot`, `visualPilotView`, `runRecordPolicy` | `game.js` (쇼케이스·TR02 A/B·TR05 PHANTOM) | `tests/experiments-isolation.test.mjs` | 모든 실험 토글을 코어 밖 단일 경계에 유지 |

---

## 4. Production Pipelines & QA Tools (`tools/`)

| 역량 | 파일 | 기능 | 현재 사용처 | 한계 / 과제 |
|---|---|---|---|---|
| **Offline Deterministic DSP Synth** | `tools/dsp/{core,filters,effects,instruments,dnb,output}.mjs`, `tools/measure-audio.mjs` | 시드 기반 스테레오 합성, BS.1770 LUFS 측정, MP3 인코딩 + `audio-meta.js` 생성 | TR01–04 | TR01/TR02 간 `instruments.mjs` 공유가 음향 유사성의 주원인 |
| **External Audio Intelligence (E8)** | `tools/audio-intel/{analyze.py,build-track-data.mjs,mp3-gain.mjs}` | 스템 분리·비트 3종 합의·다운비트·온셋·화성·보컬·섹션 10종 JSON 추출 | TR05 `false-memory` | 자동 추출 = 신뢰도 부착 추정치(사람 검수 `corrections.json` 필요) |
| **Production Gate & Status Board** | `tools/track-gate.mjs` (`npm run tracks:status`) | 13곡 P0–P4 스키마/음원/채보/테스트 게이트 자동 검증 | CI fast & full-regression | `MAX_AUDIO_BYTES = 3.5e6` 고정값 → RE:FOUNDATION 예산 정책과 정합 필요 |
| **Playwright & Canvas Diagnostic Suites** | `tools/resync-{browser,gestures}-smoke.mjs`, `tools/{frames,luminance,posters}.html` | 실제 Chromium 터치/오디오 스모크, 광과민(3회/초) 검사, 프레임 시트 | GitHub Actions `resync-browser.yml` | 로컬 Playwright 미설치 시 CI 의존; 실기기 iPhone Safari 대체 불가 |
