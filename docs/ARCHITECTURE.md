# NULL//PULSE — ARCHITECTURE (3-LAYER CUMULATIVE MODEL)

> 상태: **AUTHORITATIVE (`re-foundation/rf-02-04-integrated` 기준)**
> 목적: 공용 엔진/앱(`UNIVERSAL CORE`), 재사용 창작 자산(`SHARED CREATIVE LIBRARY`), 곡 전용 콘텐츠(`TRACK-SPECIFIC CONTENT`) 사이의 경계와 의존 규칙을 정의한다.

---

## 1. 의존성 원칙 (단방향 계층)

```text
  [ LAYER 3: TRACK-SPECIFIC CONTENT ]   (src/tracks/<id>/*, tools/dsp/<id>.mjs, assets/{art,audio}/<id>*)
                   │  imports / uses
                   ▼
  [ LAYER 2: SHARED CREATIVE LIBRARY ]  (src/render/*, src/app/musical-sfx.js, src/chart/resync-*.js, tools/{dsp,audio-intel,chart}/*)
                   │  imports / runs on
                   ▼
  [ LAYER 1: UNIVERSAL CORE ]           (src/core/*, src/engine/*, src/chart/{timeline,geometry,schema,validate,macros,rhythm-v2-schema,record-identity}.js, src/app/{audio,session-controller,game,library,preview,...})
```

### 절대 경계 규칙
1. **LAYER 1 (`UNIVERSAL CORE`)은 특정 트랙 ID(`lost-signal`, `false-memory` 등)나 `src/tracks/<id>/` 내부 모듈을 직접 import하지 않는다.**
2. **트랙 메타데이터 등록은 `src/tracks/registry.js` 경계에서만 이뤄지며, 런타임 실행 데이터는 `TRACK` 번들 계약(`src/core/contracts.js`) 또는 명시적 플러그인 슬롯(`track-art.js`, `experiments.js`, `TrackCapability.resync`)을 통해서만 전달된다.**
3. **실험용 파일럿(A/B 음원 비교, 비주얼 파일럿, 연습용 쇼케이스)은 코어 실행 루프에서 격리해 어떤 경로로도 정식 플레이어 기록(`localStorage`)에 섞이지 않게 한다.**

---

## 2. 계층별 모듈 매핑 (`[SOURCE]` 기준)

### Layer 1: `UNIVERSAL CORE` (게임의 불변 뼈대)
| 하위 영역 | 주요 모듈 | 책임 |
|---|---|---|
| **Core Contracts & Asset Lifecycle** | `src/core/{contracts,asset-lifecycle}.js` | 9대 공용 계약(`createPlayerFeedbackEvent`, `validateTrackCapability` 등), 모바일 LRU 예산(`48 MB` 경고 / `128 MB` 상한) |
| **Audio Clock & Loader** | `src/engine/{conductor,audio-loader,sync-onset,tempo-map,anchor-tempo-map,extensions}.js`, `src/app/{audio,audio-cache}.js` | Web Audio 샘플 클록 동기화, 디코더 오프셋 측정, LRU 캐시, E1 변박 / E8 앵커 템포맵, SFX 버스 리미터 |
| **Simulation & Combat** | `src/engine/{stage,pulse-sync,controls,scoring,autopilot}.js` | 240Hz 고정 스텝 시뮬레이션, 스톨/재개 복구, 클래식 판정(`?engine=classic`) 및 생존·v3 기록 보존 |
| **RE:SYNC V2 Engine** | `src/engine/rhythm/{engine,input,contact-router,timing,pulse,flow,trace,sweep,world,score,records,record-integrity,reference-player}.js` | `ContactRouter`(지터 필터·세대 토큰), iOS Safari 캔슬/블러 복구, `indexById`/`groups`, O(1) 순차 `settle()`, 풀링 `visible()`, V2 판정·무결성 검증 |
| **Chart & Release Core** | `src/chart/{timeline,schema,geometry,macros,rhythm-v2-schema,record-identity,resync-release}.js` | 타임라인 컴파일, 공용 기하/충돌, E3 RECALL 매크로, `TrackCapability.resync` 0-결합 릴리스 라우팅 |
| **App Shell & Session** | `src/app/{session-controller,game,library,library-model,training,judgement,poster-stage,share,lettering-dom}.js`, `preview.html`, `index.html`, `src/app/game.css` | `SessionController` 기반 런 수명주기·자산 retain/release·feedback→`ResonanceField`+`musical-sfx` 배선, `preview.html` V2+클래식 지원, `experiments.js` 격리 |

### Layer 2: `SHARED CREATIVE LIBRARY` (누적형 창작 도구·표현 라이브러리)
| 하위 영역 | 주요 모듈 | 책임 |
|---|---|---|
| **Visual Grammar, Creative Lib & Pen** | `src/render/{creative-lib,pen,motifs,motion,lettering,theme,shapes,track-art,poster-hud,stage-entry}.js` | `creative-lib.js` 공용 배경/파편/텔레메트리 프리미티브 & `ResonanceField`, `Pen` 2D/SVG, NP GRID 서체, 테마 검증, `ART` 플러그인 슬롯 |
| **Stage & Note Renderers** | `src/render/{arena-renderer,resync-notes,pulse-notes}.js` | 4층 레이어 아레나 + `resonate()` + `presentation.onResonance`, FLOW 셰브론·HOLD 록 헤일로·테이퍼드 워프 티어 |
| **Dynamic Music Feedback** | `src/app/musical-sfx.js` | 5종 재질 트랜지언트 버퍼, x-좌표 스테레오 패닝, `sustains` Map 수명주기, TR05 보컬 커브, 14성부 보이스 스틸링, 클래식/V2 공통 매핑 |
| **RE:SYNC Authoring & Profiles** | `src/chart/{resync-authoring,resync-adapter,resync-profiles,rhythm-data,rhythm-key,rhythm-voicing}.js` | 분석/악보 기반 반자동·수작업 RE:SYNC 변환기 |
| **Synthesis & Analysis Tooling** | `tools/dsp/{core,filters,effects,instruments,dnb,output}.mjs`, `tools/audio-intel/*`, `tools/chart/*`, `tools/{track-gate,validate-chart,validate-resync-catalog,measure-audio}.mjs`, `tools/{frames,luminance,posters,type-specimen}.html` | DSP 합성기, 외부 음원 분석(`audio-intel`), 12 MB 모바일 예산 게이트, 5곡 RE:SYNC 120런 카탈로그 검증기 |

### Layer 3: `TRACK-SPECIFIC CONTENT` (트랙 독립 콘텐츠)
| 영역 | 구성 | 비고 |
|---|---|---|
| **Playable Tracks (01–05)** | `src/tracks/{lost-signal,synaptic-error,afterlight,zero-division,false-memory}/*` | 5곡 모두 `art.js`(`art: 'module'`), 전용 `resync.js` + `TRACK.resync`, `presentation.onResonance` 완비 |
| **Concept Manifests (06–13)** | `src/tracks/{gravity-well,...,after-the-end}/manifest.js` | 메타데이터 전용(RF-05에서 누적 병렬 제작 진행 예정) |
| **Track-Specific DSP / Assets** | `tools/dsp/{afterlight,zero-division,synaptic-remaster}.mjs`, `tools/render-*.mjs`, `assets/audio/*`, `assets/art/phantom-*`, `assets/art/afterlight*` | 트랙별 고유 음원·렌더 스크립트·아트워크 |

---

## 3. 경계 위반 해소 및 남은 부채 현황 (`[SOURCE]`)

| 항목 | 상태 (`RF-02`~`RF-04`) | 상세 근거 |
|---|---|---|
| **`src/app/game.js` 실험 코드 결합 & 런 세션 혼합** | **해소 완료** | `src/app/experiments.js` 분리 + `src/app/session-controller.js` 추출 완료 |
| **`src/chart/resync-release.js` 트랙 직접 import** | **해소 완료** | 트랙 직접 import **0건**(`../tracks/registry.js` 경계만 유지); `TRACK.resync` 선언 기반 컴파일 (`architecture-contracts.test.mjs` 검증) |
| **TR01–03 `art: 'builtin'` 레거시 결합** | **해소 완료** | TR01/02/03 전용 `art.js` 작성 및 `manifest.art = 'module'` 전환(기존 `posters.js` 테스트 호환 유지) |
| **이중 엔진 분열 & `preview.html` V2 미지원** | **해소 완료** | **TR01–05 전곡 RE:SYNC V2(`resync-1`) 활성화** + `preview.html` V2/`musical-sfx` 지원 + `?engine=classic` 폴백 유지 |
| **`RhythmV2` `settle()` / `visible(t)` 핫패스 & iOS 터치** | **해소 완료** | O(1) 순차 `settle()`, 풀링 `visible(t)`, `pickPulse` `startIndex`, `TraceCoverage.indexById`, Safari 지터/캔슬/블러 복구 |
| **`tools/render-synaptic-error.mjs` TR01 `instruments.mjs` 공유** | **잔여 과제** | `synaptic-error-neuro-v2.mp3` 후보 격리 유지; 소유자 청취 후 음원 선택 예정 `[HUMAN-ONLY]` |

---

## 4. 트랙 확장 / 파일럿 플러그인 계약

1. **트랙 번들(`TRACK`)**: `id, no, title, bpm, bars, key, genre, difficulty, mood, space, audio, tempo, presentation, theme, sfxRoot, sections, chart, rhythm, difficulties[3], sample, clearAt, endAt` (+ **`resync: { version, compile }`**).
2. **아트 플러그인(`src/tracks/<id>/art.js`)**: `ART = { album(p, S, t, o), backdrop?(p, W, H, t, o), result?(p, W, H, t, o, scheme, rank, k, settle) }` → `src/render/track-art.js`가 검증·등록.
3. **인게임 연출(`presentation.js`)**: `{ scheme(t, sec), draw?(ctx, rect, t, sec, st, m), onResonance?(ctx, rect, t, st, events, resonance), impact?(...), mask?, transitions? }` — BG/MID 계층과 `st.calm` / `reducedMotion` 준수.
4. **실험 파일럿(`src/app/experiments.js`)**: 쇼케이스·음원 A/B·시각 파일럿은 이 모듈에만 등록하며 `runRecordPolicy()`를 통해 정식 기록 저장 여부를 단일 지점에서 통제한다.

---

## 5. 기록 호환성 및 무결성 규칙

- **기존 V3 기록 (`nullpulse.stage.v3.best.<id>.<diff>`)**: 클래식 엔진 실행(`?engine=classic`) 및 기존 최고 기록 전면 보존. `nullpulse.stage.best.<id>.<diff>`(구 v2)는 읽기 전용 유지.
- **RE:SYNC V2 기록 (`nullpulse.resync.v1.best.<id>.<diff>.<chartIdentity>`)**: `recordIdentity`(`ruleRevision`, `chartVersion`, `unitCount`, 해시) 기반으로 TR01–05 전 15개 난이도 엄격 분리(음향/메타 확장 필드 `midi`/`role`/`intensity`/`cadence`는 기존 TR01·TR03 `recordIdentity`를 보존).
- **비저장 실행**: `?autopilot`, Practice 구간/쇼케이스(`overrideDifficulty`), 실험 음원(`experimental: true`)은 `runRecordPolicy()`에 의해 절대 정식 기록을 덮어쓰지 않는다.
