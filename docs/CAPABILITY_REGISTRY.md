# NULL//PULSE — CAPABILITY REGISTRY

> 상태: **AUTHORITATIVE SOURCE INVENTORY — B01 (2026-12-09)**. 검증 main `89cc1b7c37e20a8c8bc3e585c8a1bb5e7f65c689`, PR #23 최종 head `a561f4c7c3b5ac27e93dd820cc68877f3077973c`. 소스 존재 ≠ 런타임 연결 ≠ 사람 검수/출시 승인.
> 목적: 저장소에 이미 존재하는 재사용 가능한 기술/창작 역량과 그 인터페이스·사용처·테스트·개선 과제를 한눈에 파악해 중복 구현을 방지한다.

---

## 1. Engine & Timing (`Layer 1 — UNIVERSAL CORE`)

| 역량 | 파일 | 주요 인터페이스 / Export | 현재 사용처 | 검증 테스트 | 알려진 공백 / 개선 과제 |
|---|---|---|---|---|---|
| **Universal Contracts & Asset Lifecycle** | `src/core/{contracts,asset-lifecycle}.js` *(RF-02 신규)* | `ASSET_STATES`, `createAudioClockSnapshot`, `createPlayerFeedbackEvent`, `validateTrackCapability`, `AssetLifecycleManager` | `SessionController`, `resync-release.js`, `arena-renderer.js` | `tests/architecture-contracts.test.mjs` | 새 트랙·기능 확장은 본 9대 계약을 준수 |
| **Sample-accurate Audio Clock** | `src/engine/conductor.js`, `src/engine/sync-onset.js` | `Conductor`, `AudioScheduler`, `detectOnset` | `SessionController`, `game.js`, `preview.html`, `audio-loader` | `tests/engine.test.mjs`, `tests/audio.test.mjs` | 블루투스 등 OS 출력 지연은 실기기 보정 의존 `[HUMAN-ONLY]` |
| **Decoder Delay & Gain Loader** | `src/engine/audio-loader.js` | `createAudioContext`, `loadTrackAudio` | `src/app/audio.js` | `tests/external-audio.test.mjs` | `playbackGainDb` 후단 처리(외부 MP3 무변조) 지원 |
| **Tempo & Meter Maps (E1/E8)** | `src/engine/tempo-map.js`, `src/engine/anchor-tempo-map.js` | `TempoMap`, `AnchorTempoMap` | TR01–04(`TempoMap`), TR05(`AnchorTempoMap`) | `tests/meter-map.test.mjs`, `tests/external-audio.test.mjs` | TR04(7/8+5/8)·TR05(2/4 pickup+비트앵커) 실전 검증 |
| **Multi-touch Contact Router** | `src/engine/rhythm/contact-router.js`, `src/engine/rhythm/input.js` | `ContactRouter`, `bindResync`, `eventAudioTime`, `contactToken`, `.destroy()` | `game.js`, `SessionController`, `preview.html` | `tests/engine-perf-input.test.mjs`, `tests/resync-migration.test.mjs` | 물리 iPhone Safari 멀티터치·지터 손맛 검증 대기 `[HUMAN-ONLY]` |
| **RE:SYNC V2 Rhythm Engine** | `src/engine/rhythm/{engine,timing,pulse,flow,trace,sweep,world,score}.js` | `RhythmV2` (`indexById`, `groups`, 증분 `settle()`, 풀링 `visible()`), `pickPulse`, `TraceCoverage` | `StageRun` (`v2` 모드: **전 5곡 TR01–05 + 3종 쇼케이스**) | `tests/engine-perf-input.test.mjs`, `tests/resync-*.test.mjs` | 판정 `swept-motion-6` 보존; 실기기 난이도 밸런스 확인 대기 |
| **Classic Stage & Collision Engine** | `src/engine/{stage,pulse-sync,controls,scoring,autopilot}.js` | `StageRun`, `PulseSync`, `bindControls`, `ScoreKeeper`, `Autopilot` | `?engine=classic` 레거시 호환 & `preview.html` | `tests/stage.test.mjs`, `tests/pulse-sync.test.mjs`, `tests/playthrough.test.mjs` | 기존 v3 기록 및 클래식 폴백 보존 |
| **Versioned Record Persistence** | `src/engine/rhythm/{records,record-integrity}.js`, `src/engine/scoring.js` | `resyncRecords`, `validRecord`, `records` (v3/v2) | `game.js`, `library-model.js` | `tests/resync-records.test.mjs`, `tests/resync-record-identity.test.mjs` | 전 5곡 15난이도 `recordIdentity` 백업/복원 검증 완료 |

---

## 2. Chart, Validation & Route Diagnostics (`Layer 1 & Layer 2`)

| 역량 | 파일 | 주요 인터페이스 / Export | 현재 사용처 | 검증 테스트 | 알려진 공백 / 개선 과제 |
|---|---|---|---|---|---|
| **Attack & Zone Geometry (E2)** | `src/chart/timeline.js`, `src/chart/geometry.js`, `src/chart/schema.js` | `compileChart`, `Timeline`, `arenaRect`, `toPx`, `hazardDistance`, `openCells` | 전곡(01–05) | `tests/chart.test.mjs`, `tests/zone.test.mjs` | 4종 필드(`320×418`~`669×1180`) 전수 검증 체계 유지 |
| **Recall Macro System (E3)** | `src/chart/macros.js` | `compileMacros` / RECALL 변환기 | TR05 `false-memory/charts.js` | `tests/chart-macros.test.mjs` | 기억 변형/오차 패턴을 타 트랙에도 재활용 가능 |
| **RE:SYNC Capability Release & Validation** | `src/chart/{resync-release,resync-adapter,resync-authoring,resync-profiles,rhythm-v2-schema,record-identity}.js` | `releaseResync` (`TrackCapability.resync`), `resyncVersion`, `validateRhythmV2`, `chartIdentity` | **TR01–05 전곡 전용 `resync.js` + `TRACK.resync`** | `tests/architecture-contracts.test.mjs`, `tests/resync-*.test.mjs` | `resync-release.js` 트랙 직접 import 0 달성 |
| **Reference Route Diagnostics** | `src/engine/rhythm/reference-player.js`, `tools/validate-resync-*.mjs`, `tools/validate-chart.mjs` | `performResync`, `checkChart` | 전 5곡 120런(`validate-resync-catalog`) & CI | `tests/resync-catalog.test.mjs`, `tests/resync-reference.test.mjs` | 기계 경로 0 hits ≠ 사람 재미/플레이 가능성 `[HUMAN-ONLY]` |
| **Chart CLI** | `tools/chart/{cli,events,report}.mjs` | `npm run chart:{inspect,events,compile,validate}` | 채보 분석/검증 CLI | `chart` npm scripts | RE:SYNC V2 리듬 단위 diff/inspect 확대 가능 |

---

## 3. Rendering, Visual Systems & Audio (`Layer 2 — SHARED CREATIVE LIBRARY`)

| 역량 | 파일 | 주요 인터페이스 / Export | 현재 사용처 | 검증 테스트 | 알려진 공백 / 개선 과제 |
|---|---|---|---|---|---|
| **Unified Pen (2D Canvas & SVG)** | `src/render/pen.js`, `src/render/motifs.js`, `src/render/motion.js` | `CanvasPen`, `SvgPen`, `hash`, `ease` | 전 5곡 `art.js`, `posters.js`, `poster-stage.js` | `tests/result-poster.test.mjs` | 이미지 자산(`p.photo`) 크롭/블렌드 지원 |
| **Shared Creative Visual Library & Resonance** | `src/render/creative-lib.js` *(RF-03 신규)* | `ResonanceField`, `atmosphericWash`, `perspectiveGrid`, `harmonicOscilloscope`, `prismaticShards`, `telemetryTicks`, `phaseGate`, `safeBloomRing` | `ArenaRenderer`, **전 5곡 `presentation.onResonance` 및 `art.js`** | `tests/creative-lib.test.mjs` | `reducedMotion` 및 플래시 안전 상한 기본 내장 |
| **RE:MASTER Stage Primitives (source only)** | `src/render/creative-lib.js` | `synapticCascade`, `meterColumns`, `gravitationalField`; `composeEditorialStage` layer kinds `synaptic/meter/gravity` | Dispatcher + direct mock tests; TR02/TR04 presentation 및 GRAVITY lab에 실제 연결되지 않음 | `tests/creative-lib.test.mjs` | TR02 신경망, TR04 변박, GRAVITY 장면 연결 및 실제 렌더 비교 대기; 중복 구현 금지 |
| **Per-Track Art Plugin Slot** | `src/render/track-art.js` | `loadTrackArt`, `installTrackArt`, `artProblems`, `ART_SLOTS` | **TR01–05 전부 `art: 'module'` 이관 완료** | `tests/track-gate.test.mjs`, `tests/architecture-contracts.test.mjs`, `tests/phantom-art.test.mjs` | TR01–03 `posters.js` 레거시 export도 테스트 호환 보존 |
| **4-Layer Arena & Note Renderers** | `src/render/{arena-renderer,resync-notes,pulse-notes,poster-hud,stage-entry,shapes}.js` | `ArenaRenderer` (`resonate()`), `drawResyncNotes` (FLOW 셰브론·HOLD 록 헤일로·테이퍼드 워프 티어) | `game.js`, `SessionController`, `preview.html`, `tools/frames.html` | `tests/creative-lib.test.mjs`, `tests/resync-stage.test.mjs` | 실기기 가독성 확인 대기 `[HUMAN-ONLY]` |
| **Session Lifecycle & Musical Input SFX** | `src/app/session-controller.js`, `src/app/musical-sfx.js`, `src/app/audio.js` | `SessionController`, `playMusicalHit` (5종 트랜지언트·스테레오 패닝·`sustains` Map·TR05 `vocalCarve`·14성부 스틸링), `GameAudio` (+ `sfxLimiter`) | `game.js`, `preview.html` (V2 + 클래식 양쪽 지원) | `tests/musical-sfx.test.mjs`, `tests/architecture-contracts.test.mjs` | 실제 악기 샘플·스템 연동 여지; 사람 청취 밸런스 확인 대기 |
| **RE:MASTER Musical Feedback Extensions** | `src/app/musical-sfx.js`, `preview.html` | pitch lock, prewarm, repeat brightness/transient modulation, grade gain/filter, sustain contour; `sfxMode: minimal/musical`; `gravity-well` SODIUM GRAVITY palette | production musical SFX / preview A/B; dedicated lab palette 미연결 (`labs/gravity-well.html:75` uses `afterlight`, root 60) | `tests/musical-sfx.test.mjs` (pitch, repeat, minimal, palette mocks) | B02 실제 lab wiring/score metadata, B05/B06 A/B action scope·teardown·청취/타이밍 검증; 5 active tracks unchanged |
| **RE:MASTER Note Feedback & Cache** | `src/render/resync-notes.js` | `drawResyncNotes`, `getNoteIndex` WeakMap identity/length cache; finger-clearance arc and raised judgement text | V2 note renderer | existing renderer/creative-lib tests | B03 same-length mutation/order audit (not reproduced defect), B07 edge/readability; human finger clearance pending |
| **Experiment & Pilot Isolation** | `src/app/experiments.js` | `getShowcase`, `createAudioCandidatePilot`, `visualPilotView`, `runRecordPolicy` | `game.js`, `SessionController` (쇼케이스·TR02 A/B·TR05 PHANTOM) | `tests/experiments-isolation.test.mjs` | 모든 실험 토글을 코어 밖 단일 경계에 유지 |

---

## 4. Production Pipelines & QA Tools (`tools/`)

| 역량 | 파일 | 기능 | 현재 사용처 | 한계 / 과제 |
|---|---|---|---|---|
| **Offline Deterministic DSP Synth** | `tools/dsp/{core,filters,effects,instruments,dnb,output}.mjs`, `tools/measure-audio.mjs` | 시드 기반 스테레오 합성, BS.1770 LUFS 측정, MP3 인코딩 + `audio-meta.js` | TR01–04 | TR01/TR02 `instruments.mjs` 공유 해소 여지 |
| **External Audio Intelligence (E8)** | `tools/audio-intel/{analyze.py,build-track-data.mjs,mp3-gain.mjs}` | 스템 분리·비트 3종 합의·다운비트·온셋·화성·보컬·섹션 10종 JSON 추출 | TR05 `false-memory` | 자동 추출 = 신뢰도 부착 추정치(사람 검수 `corrections.json` 필요) |
| **Production Gate & Mobile Resource Budget** | `tools/track-gate.mjs` (`npm run tracks:status`) | 13곡 P0–P4 스키마/음원/채보/테스트 게이트 (`AUDIO_WARN_BYTES = 4.5 MB`, `AUDIO_HARD_CEILING_BYTES = 12 MB`) | CI fast & full-regression | 고정 `3.5 MB` 제약 폐기, 실측 모바일 OOM/LRU 정책 적용 |
| **Playwright & Canvas Diagnostic Suites** | `tools/resync-{browser,gestures}-smoke.mjs`, `tools/{frames,luminance,posters}.html` | Chromium 터치/오디오 스모크(전 5곡 V2 확인), 광과민(3회/초) 검사, 프레임 시트 | GitHub Actions & 로컬 정적 서버 QA | 실기기 iPhone Safari 대체 불가 `[HUMAN-ONLY]` |


## 5. B01 integration and evidence boundary

[SOURCE] PR #23 final commit already in main. TR01 bars 17–20 score-driven engraving candidate; title/library/preview polish present. TR02/TR04 named stage primitives not connected, GRAVITY dedicated palette not selected by lab. B02/B03/B04 next; B05–B07 follow per plan.

| Exact revision / event | Workflow | Conclusion |
| --- | --- | --- |
| `a561f4c7c3b5ac27e93dd820cc68877f3077973c` / PR #23 | [Fast CI](https://github.com/jiseong0310ab-del/NULL-PULSE/actions/runs/48214192151) | success |
| same PR head | [Full regression](https://github.com/jiseong0310ab-del/NULL-PULSE/actions/runs/48214192141) | success |
| same PR head | [RE:SYNC production page smoke](https://github.com/jiseong0310ab-del/NULL-PULSE/actions/runs/48214192241) | success |
| `89cc1b7c37e20a8c8bc3e585c8a1bb5e7f65c689` / push | [Fast CI](https://github.com/jiseong0310ab-del/NULL-PULSE/actions/runs/48215195276) | success |
| same main SHA | [Full regression](https://github.com/jiseong0310ab-del/NULL-PULSE/actions/runs/48215193987) | success |

[EXECUTED: remote CI; exact run and job metadata observed, not rerun here] Fast CI ran selected node tests, `node --test tests/resync-*.test.mjs`, `node tools/validate-resync-pilot.mjs`, `node tools/validate-resync-catalog.mjs`, and `npm run tracks:status`. Full regression ran `npm test`, manifest/matrix checks and `npm run validate -- "$TRACK_ID"` for each of the five playable tracks; corresponding jobs and aggregate succeeded. PR browser smoke ran `node tools/resync-browser-smoke.mjs` and `node tools/resync-gestures-smoke.mjs` successfully (Chromium). No browser-smoke run returned for merged main. These are prior remote executions, not B01 local tests. B01 is docs-only; no new npm test, validate, browser capture or playback was run.

[SOURCE] `docs/CURRENT_STATUS.md` records unresolved commercial rights for `assets/audio/false-memory.mp3` (Google GenAI C2PA) and `assets/art/phantom-*` AI assets. TR05 remains a release blocker; no legal clearance inferred. Preserve original media, records and five active tracks. TR06 is an isolated 16-bar PULSE experiment, not a production track. [HUMAN-ONLY] Actual listening, iPhone Safari, artistic quality, flash/accessibility and release approval remain unverified. [HYPOTHESIS] Musical/visual improvements may improve feel; no claim without human evidence.

See [RE:MASTER handoff](re-master/RE-MASTER-HANDOFF.md) and [B01 log](re-master/chat-log/B01.md).
