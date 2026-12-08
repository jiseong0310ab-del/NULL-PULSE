# NULL//PULSE — ARCHITECTURE (3-LAYER CUMULATIVE MODEL)

> 상태: **AUTHORITATIVE (`origin/main` `a366064` + `RF-02 starter` 기준)**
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
  [ LAYER 1: UNIVERSAL CORE ]           (src/engine/*, src/chart/{timeline,geometry,schema,validate,macros,rhythm-v2-schema,record-identity}.js, src/app/{audio,game,library,preview,...})
```

### 절대 경계 규칙
1. **LAYER 1 (`UNIVERSAL CORE`)은 특정 트랙 ID(`lost-signal`, `false-memory` 등)나 `src/tracks/<id>/` 내부 모듈을 직접 import하지 않는다.**
2. **트랙 메타데이터 등록은 `src/tracks/registry.js` 경계에서만 이뤄지며, 런타임 실행 데이터는 `TRACK` 번들 계약 또는 명시적 플러그인 슬롯(`track-art.js`, `experiments.js`)을 통해서만 전달된다.**
3. **실험용 파일럿(A/B 음원 비교, 비주얼 파일럿, 연습용 쇼케이스)은 코어 실행 루프에서 격리해 어떤 경로로도 정식 플레이어 기록(`localStorage`)에 섞이지 않게 한다.**

---

## 2. 계층별 모듈 매핑 (`SOURCE` 기준)

### Layer 1: `UNIVERSAL CORE` (게임의 불변 뼈대)
| 하위 영역 | 주요 모듈 | 책임 |
|---|---|---|
| **Audio Clock & Loader** | `src/engine/{conductor,audio-loader,sync-onset,tempo-map,anchor-tempo-map,extensions}.js`, `src/app/{audio,audio-cache,preview}.js` | Web Audio 샘플 클록 동기화, 디코더 오프셋 측정, LRU 캐시, E1 변박 / E8 앵커 템포맵, SFX 버스 리미터 |
| **Simulation & Combat** | `src/engine/{stage,pulse-sync,controls,scoring,autopilot}.js` | 240Hz 고정 스텝 시뮬레이션, 스톨/재개 복구, 클래식 판정 및 생존·v3 기록 |
| **RE:SYNC V2 Engine** | `src/engine/rhythm/{engine,input,contact-router,timing,pulse,flow,trace,sweep,world,score,records,record-integrity,reference-player}.js` | 멀티터치 `ContactRouter`, 오디오 스냅샷 입력, 정규화 월드 거리/속도, PULSE/FLOW/TRACE 채보 판정 및 무결성 검증 기록 |
| **Chart & Validation Core** | `src/chart/{timeline,schema,geometry,macros,validate,rhythm-v2-schema,record-identity}.js` | 타임라인 컴파일, 공용 기하/충돌, E3 RECALL 매크로, 도달성·동기·예고 검증 |
| **App Shell & Flow** | `src/app/{game,library,library-model,training,judgement,poster-stage,share,lettering-dom}.js`, `index.html`, `src/app/game.css` | 타이틀/라이브러리/스테이지/일시정지/결과/캘리브레이션 흐름, 실험 격리 경계 `src/app/experiments.js` |

### Layer 2: `SHARED CREATIVE LIBRARY` (누적형 창작 도구·표현 라이브러리)
| 하위 영역 | 주요 모듈 | 책임 |
|---|---|---|
| **Visual Grammar & Pen** | `src/render/{pen,motifs,motion,lettering,theme,shapes,track-art,poster-hud,stage-entry}.js` | `Pen` 2D/SVG 추상화, NP GRID 서체, 테마 hue/contrast 검증, 플러그인 슬롯(`album`, `backdrop`, `result`), 포스터 HUD |
| **Stage & Note Renderers** | `src/render/{arena-renderer,resync-notes,pulse-notes}.js` | 4층 레이어 아레나(BG/MID/NOTE/HAZARD), 위험 사선 패턴, V2 노트 및 워프 궤적, 포스터 렌더 |
| **Dynamic Music Feedback** | `src/app/musical-sfx.js` | 트랙별 음색 팔레트, MIDI 기반 타격음·트랜지언트·콤보 밝기 진화, 보컬 대역 회피(`vocalCarve`) |
| **RE:SYNC Authoring & Profiles** | `src/chart/{resync-authoring,resync-adapter,resync-profiles,rhythm-data,rhythm-key,rhythm-voicing}.js` | 분석/악보 기반 반자동·수작업 RE:SYNC 변환기, 섹션 규칙 프로필 |
| **Synthesis & Analysis Tooling** | `tools/dsp/{core,filters,effects,instruments,dnb,output}.mjs`, `tools/audio-intel/*`, `tools/chart/*`, `tools/{track-gate,validate-chart,measure-audio}.mjs`, `tools/{frames,luminance,posters,type-specimen}.html` | 오프라인 DSP 합성기, 외부 음원 10종 지도 추출(`audio-intel`), 채보 CLI, 품질/광과민 검사 도구 |

### Layer 3: `TRACK-SPECIFIC CONTENT` (트랙 독립 콘텐츠)
| 영역 | 구성 | 비고 |
|---|---|---|
| **Playable Tracks (01–05)** | `src/tracks/{lost-signal,synaptic-error,afterlight,zero-division,false-memory}/*` | 매니페스트, 악보/분석 어댑터, 채보, `presentation.js`, `art.js`(04–05), `track.js`, 실험 파일럿 모듈 |
| **Concept Manifests (06–13)** | `src/tracks/{gravity-well,...,after-the-end}/manifest.js` | 메타데이터 전용(구현 착수 전) |
| **Track-Specific DSP / Assets** | `tools/dsp/{afterlight,zero-division,synaptic-remaster}.mjs`, `tools/render-*.mjs`, `assets/audio/*`, `assets/art/phantom-*`, `assets/art/afterlight*` | 트랙별 고유 음원·렌더 스크립트·아트워크 |

---

## 3. 현재 경계 위반과 단계적 정리 현황 (`SOURCE`)

| 현상 (`origin/main` `a366064`) | 분류 | 조치 계획 |
|---|---|---|
| **`src/app/game.js`가 TR01/03/04 쇼케이스·TR02 음원 후보·TR05 PHANTOM을 직접 import** | Core→Track 침범 | **이번 PR (`RF-02 starter`)에서 `src/app/experiments.js`로 완전 분리 완료** |
| **`src/chart/resync-release.js`가 `lost-signal/resync.js`·`afterlight/audio-meta.js`를 직접 import** | Release Router 경계 혼합 | `RF-02` 후속에서 각 트랙 `track.js` / 번들 옵트인 선언으로 이관 예정 |
| **TR01–03 비주얼(`posters.js`, `library-backdrop.js`, `afterlight-plates.js`, `theme.js`)이 공용 `src/render/`에 내장(`art: 'builtin'`)** | 레거시 내장 결합 | `RF-02`~`RF-04`에서 TR04–05의 `art: 'module'`(`track-art.js`) 계약으로 점진 이관(기존 SVG/포스터 도구 회귀 0 유지) |
| **이중 엔진 공존 + `preview.html` V2 미지원** | 전환기 부채 | `TR01`·`TR03` = `resync-1` V2, `TR02`·`TR04`·`TR05`·`preview.html` = 클래식 `pulse-sync.js`. `RF-02`에서 `preview.html`에 V2 + `musical-sfx.js` 연결 |
| **`tools/render-synaptic-error.mjs`가 TR01 공용 `instruments.mjs` 직접 사용** | 음악 재료 중복 | `RF-04`에서 TR02 고유 편곡/음색 또는 승인된 후보로 독립 |
| **`RhythmV2.settle()`의 매 타격 전체 노트 재순회 & `visible(t)` 프레임 할당** | 엔진 핫패스 비효율 | `RF-02` 후속에서 증분 콤보/캐시로 정리(판정 불변) |

---

## 4. 트랙 확장 / 파일럿 플러그인 계약

새 트랙이나 실험 기능이 코어를 더럽히지 않도록 아래 접점만 사용한다.

1. **트랙 번들(`TRACK`)**: `id, no, title, bpm, bars, key, genre, difficulty, mood, space, audio, tempo, presentation, theme, sfxRoot, sections, chart, rhythm, difficulties[3], sample, clearAt, endAt` (+ 선택 `chartVersion`).
2. **아트 플러그인(`src/tracks/<id>/art.js`)**: `ART = { album(p, S, t, o), backdrop?(p, W, H, t, o), result?(p, W, H, t, o, scheme, rank, k, settle) }` → `src/render/track-art.js`가 검증·등록.
3. **인게임 연출(`presentation.js`)**: `{ scheme(t, sec), draw?(ctx, rect, t, sec, st, m), impact?(...), mask?, transitions? }` — 반드시 BG/MID 계층과 `st.calm` 예산 준수.
4. **실험 파일럿(`src/app/experiments.js`)**: 쇼케이스·음원 A/B·시각 파일럿은 이 모듈에만 등록하며 `runRecordPolicy()`를 통해 정식 기록 저장 여부를 단일 지점에서 통제한다.

---

## 5. 기록 호환성 및 무결성 규칙

- **기존 V3 기록 (`nullpulse.stage.v3.best.<id>.<diff>`)**: 클래식 엔진 트랙(`02`, `04`, `05` 현 시점) 및 기존 최고 기록 보존. `nullpulse.stage.best.<id>.<diff>`(구 v2)는 읽기 전용 유지.
- **RE:SYNC V2 기록 (`nullpulse.resync.v1.best.<id>.<diff>.<chartIdentity>`)**: `recordIdentity`(`ruleRevision`, `chartVersion`, `unitCount`, 해시)와 `medals`(`fc`, `ap`, `noHit`, `nullSync`) 기반으로 엄격 분리. 채보 규칙/판정이 바뀌면 버전 토큰을 올려 구 기록과 비교하지 않는다.
- **비저장 실행**: `?autopilot`, Practice 구간/쇼케이스(`overrideDifficulty`), 실험 음원(`experimental: true`)은 `runRecordPolicy()`에 의해 절대 정식 기록을 덮어쓰지 않는다.
