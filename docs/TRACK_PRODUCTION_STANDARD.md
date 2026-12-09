# NULL//PULSE — 트랙 제작 표준 (RE:FOUNDATION 12단계 + P0–P4 자동 게이트)

> 이 문서는 TRACK 01–05 리마스터 및 향후 06–13 제작을 누가 수행하든(사람·에이전트 무관) 동일한 품질 기준과 제작 계약을 따르기 위한 표준이다.
> 자동 검사 부분은 `tools/track-gate.mjs`(`npm run track:gate -- <id>`)가 실행한다. **자동 게이트 통과(`PLAYABLE`)는 `ARTISTIC_PASS`, `HUMAN_QA_PASSED`, `RELEASE_READY`를 대신하지 않는다** — 상세 기준은 [QUALITY_STANDARD](QUALITY_STANDARD.md)를 따른다.
> 함께 볼 문서: [DESIGN_BIBLE](DESIGN_BIBLE.md) · [ARCHITECTURE](ARCHITECTURE.md) · [QUALITY_STANDARD](QUALITY_STANDARD.md) · [ALBUM_MASTER_PLAN](ALBUM_MASTER_PLAN.md) · [PARALLEL_DEVELOPMENT](PARALLEL_DEVELOPMENT.md) · [ENGINE_EXTENSIONS](ENGINE_EXTENSIONS.md) · 곡별 명세 `docs/tracks/NN-<id>.md`.

## 0. 공통 원칙

1. **음악이 먼저다.** 공격·노트는 실제로 들리는 음에 묶인다(`cue` + `checkSync`). 음악과 무관한 공격은 만들 수 없다.
2. **세 채보는 독립 작품이다.** NORMAL은 HARD에서 노트를 지운 것이 아니다. 각 난이도는 다른 질문을 던진다(곡별 명세 §3 표).
3. **판정·점수는 건드리지 않는다.** `WINDOWS`, `WEIGHT`, `SCORING`, `RANKS`와 오디오 클록 기준은 코어 영역(`ARCHITECTURE.md`)이며 곡 작업에서 임의 변경하지 않는다.
4. **미완성은 미완성으로 보인다.** 매니페스트 `status`는 P4 게이트를 통과하기 전까지 `playable`이 될 수 없으며, 성숙도는 `TECHNICAL_IMPL` · `PLAYABLE` · `ARTISTIC_PASS` · `HUMAN_QA_PASSED` · `RELEASE_READY` 5단계로 분리해 기록한다.
5. **기존 곡을 깨지 않는다.** 어떤 단계든 `npm test`와 `npm run validate:all`이 그대로 통과해야 병합한다.
6. **공정성·안전·권리는 모든 단계의 조건이다.** 예고 없는 공격·피할 수 없는 공격 없음, 색만으로 위험 구분 금지(위험 = 핫핑크 면 + 45° 사선 + 이중 외곽선), 과도한 점멸 금지(초당 3회 미만), 외부 음원/생성 에셋 상업 권리 투명화.
7. **음원·에셋 예산 정책(RE:FOUNDATION 최종):** `tools/track-gate.mjs`는 인위적 `3.5 MB` 고정 상한을 폐지하고 실측 모바일 안정성 기준(`AUDIO_WARN_BYTES = 4.5 MB` 권고, `AUDIO_HARD_CEILING_BYTES = 12 MB` OOM/로딩 안전 상한 + `AssetLifecycleManager` 메모리 LRU)으로 관리한다.

## 0-1. RE:FOUNDATION 12단계 트랙 제작 규격 (12-Stage Production Spec)

아래 12단계는 한 곡이 **예술성(ART)·음악성(MUSIC)·게임성(GAME)** 을 갖추어 출시(`RELEASE_READY`)되기까지의 전체 제작 사양이며, 우측 열은 현행 자동 게이트(`P0–P4`)와의 대응이다.

| 단계 | 영역 | 핵심 질문 및 필수 산출물 | 대응 게이트 / 성숙도 |
|---|---|---|---|
| **01 IDENTITY** | 정체성 | `manifest.js` (id·no·BPM·마디·키·장르·테마·모티프), 앨범 내 유일한 위치 | `P-` / `TECHNICAL_IMPL` |
| **02 CONCEPT & NARRATIVE** | 서사·주제 | 곡별 명세서(`docs/tracks/NN-<id>.md`), 세계관 내 역할, 감정 곡선과 절정 | `P4 doc` / `ARTISTIC_PASS` |
| **03 MUSIC & AUDIO** | 작곡·음원 | `score.js`+DSP 또는 외부 음원, 타 트랙과 구별되는 음색/편곡, LUFS/트루피크·권리 확인 | `P0` / `ARTISTIC_PASS`·`RELEASE_READY` |
| **04 AUDIO ANALYSIS** | 음원 분석 | `audio-meta.js` (`syncOnsetSec`, `leadInSec`), 섹션·박자 맵, 외부 음원 `analysis/*.json`+보정 기록 | `P0` / `TECHNICAL_IMPL` |
| **05 VISUAL DIRECTION** | 시각 방향 | `SIGNAL + ECHO (+ HUMAN)` 전략, Ground/Accent WCAG 대비, 곡 한 화면 식별성 | `P2` / `ARTISTIC_PASS` |
| **06 KEY VISUAL / ASSETS** | 키 비주얼·자산 | `art.js` (`album`·`backdrop`·`result`), 필요 시 고품질 일러스트/플레이트(임시 크롭 금지) | `P2` / `ARTISTIC_PASS` |
| **07 STAGE PRESENTATION** | 인게임 연출 | `presentation.js` (BG/MID 레이어, `st.calm` 후퇴, 구간 전환, `low`/`reduced` 호환) | `P2` / `PLAYABLE`·`ARTISTIC_PASS` |
| **08 GAMEPLAY & MECHANICS** | 기믹·엔진 연동 | `stage-source.js`, `track.js`, 필요한 E1–E8 확장 및 곡 고유 공간 상호작용 | `P1` / `PLAYABLE` |
| **09 CHART DESIGN** | 채보 설계 | NORMAL / HARD / EXPERT 독립 채보(`PULSE`/`FLOW`/`TRACE`/`HOLD` + 공격), 큰 화면 도달성 | `P3` / `PLAYABLE`·`ARTISTIC_PASS` |
| **10 FEEDBACK & SFX** | 타격감·공명 | `sfxRoot(t)`, `musical-sfx.js` 트랙 팔레트·악기 역할·음정 연동, 클리핑/보컬 보호 | `RF-02/03` / `ARTISTIC_PASS` |
| **11 UI & COLLECTIBLES** | UI·포스터 | 라이브러리 슬라이스 타이틀, 결과 포스터(S/A/B/C/F/P), 파일럿 격리(필요 시) | `P2/P4` / `ARTISTIC_PASS` |
| **12 QA & POLISH** | 종합 검수 | 자동 게이트(`track-gate`, `npm test`, 브라우저 스모크), **실제 청취·iPhone 실기기 플레이**, 광과민, 권리 확정 | `P4` → `HUMAN_QA_PASSED` → `RELEASE_READY` |

## 1. 곡 디렉터리 규약

```
src/tracks/<id>/
  manifest.js        P- 메타데이터 (이미 13곡 모두 존재). status/stage/resyncVersion만 단계에 따라 바뀜
  score.js           P0 작곡 데이터: BPM, BARS, SECTIONS, 선율·화성·드럼, buildScore()
  audio-meta.js      P0 렌더러가 생성 (손으로 고치지 않음)
  stage-source.js    P1/P3 템포맵(tempo), clearAt, endAt, 난이도별 공격 채보 sources()
  presentation.js    P2 섹션 연출(판정 무관) + 선택적 onResonance()
  art.js             P2 ART = { album, backdrop?, result? } (src/render/track-art.js)
  chart.js           P3 공격 채보 원본(곡에 따라 stage-source에 포함)
  rhythm.js          P3 클래식 리듬 노트 선택 규칙
  rhythm-data.js     P3 build-rhythm이 생성
  resync.js          P3 RE:SYNC V2 전용 안무 채보 (TrackCapability.resync)
  challenges.js      P3 연습·도전 과제(선택)
  track.js           P1–P3 TRACK 번들 (resync 능력 선언 포함)
tools/dsp/<id>.mjs   P0 곡 전용 음색(공용 dsp 모듈은 수정하지 않음 — 필요하면 RFC)
tools/render-<id>.mjs P0 렌더러 (render-track.mjs가 이름으로 찾음)
assets/audio/<id>.mp3 P0 고품질 스테레오 MP3 (권고 ≤ 4.5 MB, 하드 상한 12 MB)
tests/<id>-*.test.mjs P0–P3 곡별 테스트
docs/tracks/NN-<id>.md 명세 + 제작 기록
```

`TRACK` 번들의 필드는 `src/tracks/afterlight/track.js`가 기준 예다: `id, no, title, bpm, bars, key, genre, difficulty, mood, space, audio, tempo, presentation, theme(= MANIFEST.theme), sfxRoot, sections, chart, rhythm, difficulties[3], resync?, sample{at, duration}, clearAt, endAt`.

## 2. 단계별 기준

### P0 — 작곡·음원

| 항목 | 내용 |
|---|---|
| 산출물 | `score.js`, `tools/dsp/<id>.mjs`, `tools/render-<id>.mjs`, `assets/audio/<id>.mp3`, `audio-meta.js`, 명세의 "제작 기록" 절(실제 화성·구조·측정값), `tests/<id>-score.test.mjs` |
| 완료 기준 (자동) | 게이트 P0: 음원 바이트·해시 = audio-meta, `≤ AUDIO_HARD_CEILING_BYTES` (12 MB OOM 상한, 4.5 MB 초과 시 모바일 로딩 권고), `songSec` = 박 수 × 60 / BPM(±0.01 s), `fileSec ≥ leadIn + song`, 섹션이 1–마지막 마디를 빈틈없이 덮음, 매니페스트 BPM·마디와 일치 |
| 완료 기준 (사람) | ① 모티프 S가 들린다(마스터 플랜 §5의 연산) ② 앞뒤 곡과의 이음(§6)이 들린다 ③ 음악 감독(또는 사용자)의 청취 승인 |
| 측정 | 통합 LUFS, 피크, 섹션별 음량 곡선(명세 §2 믹스 목표), 온셋으로 1마디 기준점 복원(`detectOnset`, ±15 ms) |
| 테스트 | 악보 형식(마디 수·섹션·모티프 위치), 음원 메타 일치(기존 `audio.test.mjs` 패턴), ffmpeg가 있으면 디코드 온셋·클리핑 |
| 상태 변경 | 매니페스트 `status: 'production'`, `stage: 'P1'` |

### P1 — 기믹·엔진

| 항목 | 내용 |
|---|---|
| 산출물 | 필요한 확장의 구현(별도 PR, [ENGINE_EXTENSIONS](ENGINE_EXTENSIONS.md) 절차) + `src/engine/extensions.js` 등록, `stage-source.js`의 템포맵, 기믹 프로토타입 채보(브랜치에서만), `track.js` |
| 완료 기준 (자동) | 게이트 P1: 매니페스트 `engine`의 모든 확장이 구현 등록됨, `track.js`가 로드되고 id·no·title·bpm·bars가 매니페스트와 같음 |
| 완료 기준 (사람) | 기믹 프로토타입을 실제 앱(`index.html?autopilot`과 직접 플레이)에서 확인, 모바일 조작 감각 확인(실기기를 못 했으면 "미검증" 기록) |
| 테스트 | 확장 단위 테스트, 기존 3곡 compiled chart·기준 플레이어 결과 불변(회귀), 확장이 바꾸는 검증기·기준 플레이어 테스트 |
| 상태 변경 | `stage: 'P2'` |

### P2 — 아트·스테이지 연출

| 항목 | 내용 |
|---|---|
| 산출물 | `art.js`(album 필수, backdrop·result 권장), `presentation.js`, 결과 포스터 랭크별 구성(S/A/B/C/F), 라이브러리 화면·스테이지 진입 확인 캡처(`docs/screens/<id>/`) |
| 완료 기준 (자동) | 게이트 P2: `presentation.js` 존재, 번들 테마 = 매니페스트 테마, `art.js`의 `ART`가 `artProblems` 통과(또는 01–03처럼 내장 그림) |
| 완료 기준 (사람) | ① 한 화면만 보고 곡을 알아볼 수 있다(마스터 플랜 §9) ② 브랜드 규칙(실험적 에디토리얼·그래픽 포스터·기하학적 모션; 네온 사이버펑크·무의미한 파티클·과도한 글로우·일반적인 AI 게임 UI 금지) ③ 밝은 바탕이면 HUD·노트 대비 검사(AFTERLIGHT의 `paper` 대체 규칙) |
| 측정 | `tools/luminance.html?track=<id>` 세 난이도 + 가로 화면(초당 3회 미만), 저사양 모드 프레임 시간 |
| 상태 변경 | `stage: 'P3'` |

### P3 — 세 채보

| 항목 | 내용 |
|---|---|
| 산출물 | 난이도별 공격 채보와 리듬 규칙, `node tools/build-rhythm.mjs <id>` 결과 `rhythm-data.js`, `tests/<id>-stage.test.mjs` |
| 완료 기준 (자동) | 게이트 P3: 난이도 id = normal/hard/expert, 레벨 = 매니페스트 `levels`, 큐–악보 동기(`checkSync`)·예고 최소(`checkTelegraphs`) 문제 0, 클리어 후 남는 공격 0, 세 공격 채보가 서로 다름, 리듬 노트 수 N < H < E. 추가로 `npm run validate -- <id>`: 11개 아레나 × 2속도 도달성·탈출 OK |
| 완료 기준 (사람) | 기준 플레이어(`?autopilot`)로 세 난이도 완주 + 사람이 연습 모드로 섹션별 플레이, "음악에 맞는 인상" 확인 |
| 테스트 | 채보 형식, 밀도 곡선, 마지막 음과 클리어, 리듬 노트의 악보 일치·도달성(기존 `afterlight-stage.test.mjs` 패턴) |
| 상태 변경 | `stage: 'P4'` |

### P4 — 검수·활성화

| 항목 | 내용 |
|---|---|
| 검수 | 실제 앱에서: 세 난이도 끝까지(기준 플레이어 + 사람), 기록 저장·최고 기록·결과 포스터, 프리뷰 루프(마디 경계), 오디오 동기(판정 오프셋 분포), 모바일 세로·가로, 저사양 모드, 광과민, 이전 곡 회귀(`npm test`, `npm run validate:all`, 화면 매트릭스) |
| 활성화 | 매니페스트 `status: 'playable'`, `stage: 'done'` — 이 한 줄 외에 다른 곡이나 공용 파일을 바꿀 필요가 없어야 한다 |
| 완료 기준 (자동) | 게이트 P4: 상태 `playable`이고 레지스트리가 강등하지 않음, 명세 문서 존재, 곡을 불러오는 테스트 존재. `npm run tracks:status`에서 P0–P4 모두 ✓ |
| 기록 | DEVELOPMENT_PROGRESS에 수행한 검수와 **수행하지 못한 검수**(예: 실기기)를 구분해 기록 |

## 3. 인계 형식 (단계가 끝날 때마다)

PR 본문 또는 DEVELOPMENT_PROGRESS의 곡 절에 아래 형식을 그대로 쓴다. 다음 작업자가 이 블록만 읽고 이어받을 수 있어야 한다.

```
TRACK NN <TITLE> — <단계> 인계
- 상태: manifest status=<…> stage=<…> · 게이트 결과: P0 ✓ P1 ✓ P2 ✗(…) …  (npm run track:gate -- <id> 출력 붙임)
- 한 일: 파일 목록과 한 줄 요약
- 측정: LUFS / 피크 / 노트 수 / 밀도 / 성능 / 광과민 — 숫자 그대로
- 테스트: npm test 통과 수/전체, validate 결과, 추가한 테스트 이름
- 사람 확인: 수행한 것 / 수행하지 않은 것(이유)
- 명세와 달라진 점: 무엇을 왜 바꿨는지 (명세 문서도 같이 고침)
- 공용 파일 변경: 없음 | 있음 → RFC 링크
- 다음 단계: 구체적인 첫 작업 1–3개
- 열린 문제: 결정이 필요한 것
```

## 4. 단계와 자동 게이트 요약

| 단계 | 매니페스트 `stage` | 게이트 검사 | 사람 검사 |
|---|---|---|---|
| 시작 전 | `P0` (`concept`) | 스키마 | — |
| P0 음악 | → `P1` (`production`) | 음원·메타·길이·섹션 | 청취 승인, S·이음 |
| P1 엔진 | → `P2` | 확장 구현, 번들 로드 | 기믹 감각, 모바일 |
| P2 아트 | → `P3` | 연출·테마·그림 | 한 화면 식별, 브랜드, 광과민 |
| P3 채보 | → `P4` | 레벨·동기·예고·독립성 + validate | 완주, 연습 플레이 |
| P4 출시 | `done` (`playable`) | 레지스트리·문서·테스트 | 앱 전체 검수, 회귀 |

## 5. 외부 음원 트랙 (E8) — DSP 공정과 다른 점

저장소에서 작곡·렌더하지 않은 녹음(사용자 제공 MP3 등)으로 곡을 만들 때의 표준. 첫 사례는 TRACK 05 FALSE MEMORY
([명세](tracks/05-false-memory.md) · [E8](ENGINE_EXTENSIONS.md) · 도구 설명과 실패 사례 [`tools/audio-intel/README.md`](../tools/audio-intel/README.md)).

**권한.** 파일 안의 출처 정보(C2PA 등)는 **사용 권한이 아니다.** 매니페스트에 `source: 'external'`, `license: 'unverified'`(확인 전)를
적고, 권한은 저장소 소유자가 따로 확인한다. 확인되지 않은 라이선스를 문서·코드·PR 어디에서도 단정하지 않는다.

| 항목 | DSP 곡 (01–04) | 외부 음원 곡 (05–) |
|---|---|---|
| 음의 출처 | `score.js` — 작곡한 음 전부를 안다 | `analysis.js` — **검출된 사건만**(`buildScore()` 같은 모양의 어댑터). 검출되지 않은 음을 만들어 넣지 않는다 |
| 템포 | 설계값(TempoMap / E1 MeterMap) | 측정값. 세 비트 트래커 + 드럼 스템 어택(물리 증거)으로 **모델을 증거가 고른다**(상수 / 국소 선형). 런타임은 항상 박 앵커(`AnchorTempoMap`)를 받는다 — 하나의 BPM을 곡 전체에 강제하지 않는다 |
| 박자 | 악보에 적은 박자 | 다운비트 위상 창 + 그루브 표로 불규칙 마디를 찾고, 사람이 `analysis/corrections.json`(`bars.meters`)에 근거와 함께 결정 |
| 음량 | 렌더·마스터링 단계에서 결정 | **원본 보존.** 필요한 최소 보정만(`playbackGainDb`, 디코드 후 적용). C2PA가 있으면 MP3 바이트 동일 — 무손실 이득도 서명 결합을 깬다 |
| 동기 기준 | 렌더한 첫 어택 | `audio-meta.syncOnsetSec`(분석 디코드의 첫 어택). 런타임이 브라우저 디코드에서 같은 어택을 다시 찾아 디코더 지연을 보정(`decodeTrackAudio`, ±150 ms 밖이면 의심으로 0) |
| 검증 | 악보 테스트, 렌더 재현성 | 신뢰도 지도(`analysis-confidence.json`: 트래커 간 F-measure, 증거 잔차, 저신뢰 박), 사람의 보정 기록, 버전 고정한 재현 환경 |
| 채보 근거 | 작곡한 성부 | 구간마다 **실제로 들리는 것**을 고른다: 노래하는 곳은 보컬 음, 보컬이 없는 곳은 키·하이햇·킥. `checkSync`는 같은 규칙 |
| 기록 | 리마스터 시 채보 버전 | `CHART_VERSION = { chart, audio: MP3 해시 16자, tempo }`가 기록에 찍힌다. 재분석·재동기화하면 올리고, 이전 기록은 `previous`로 보존·표시 |

**동기 모델** (`src/engine/conductor.js`). 노래 시간 0 = 1마디 1박. 파일 시간 = `leadInSec + decoderOffsetSec + 노래 시간`,
사용자 싱크 보정은 재생 시작 위치에서 뺀다(`play(from − userOffsetSec)`). 연습 구간은 시작 박 3박 전(카운트인)의 파일 시간에서
소스를 시작한다.

**절차와 명령** (TR05 기준, 자세한 환경은 README):

```
python tools/audio-intel/analyze.py <original.mp3> --out src/tracks/<id>/analysis --work <scratch> \
  --corrections src/tracks/<id>/analysis/corrections.json      # 10개 지도 + 신뢰도
node tools/audio-intel/build-track-data.mjs <id>                 # audio-meta.js, analysis-data.js
node tools/build-rhythm.mjs <id>                                 # 노트 배치·휴식 공격 (FIELDS 포함)
node tools/validate-chart.mjs <id>   ·   node tools/track-gate.mjs <id>   ·   npm test
```

**P4 추가 검수(외부 음원):** Chromium 디코드의 첫 어택이 `syncOnsetSec`과 일치하는지(44.1 / 48 kHz), 실제 앱 `?autopilot` 세 난이도 완주,
연습 구간 시작 오프셋, 사람 청취로 박·구간 판단 확인(수행하지 못하면 미검증으로 기록).

**큰 화면 필드.** 게임의 필드는 `.game-content`가 폭을 높이 × 0.78로 제한한다(데스크톱 1280×720 → 562×720, iPad 669×1024 등).
공용 `TEST_FIELDS`는 폭 480 px까지만이고 이동 속도는 px/s라 큰 필드일수록 이동이 길다. 새 곡은 `stage-source.js`의
`FIELDS`에 큰 필드를 더해 `build-rhythm`과 곡 테스트에서 검사한다(TR05가 첫 사례, 기존 곡은 기본값 유지).

**밝은 바탕의 점멸.** 공용 렌더러는 PERFECT마다 60 px 사각형을 반전한다. 인화지 같은 밝은 바탕에서는 잉크 사각형이 되어
작은 필드의 4분면 점멸 수를 올린다. 밝은 바탕 곡은 `presentation.impact()`로 자기 표시를 그리고 `tools/luminance.html`을
가장 작은 필드(304×390)에서도 돌린다.
