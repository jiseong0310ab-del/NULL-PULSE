# NULL//PULSE — 트랙 제작 표준 (P0–P4)

> TRACK 04–13을 누가 만들든(사람, Claude, Gemini, Codex …) 같은 순서와 같은 완료 기준으로 만든다. 이 문서는 **단계별 산출물, 완료 기준, 테스트, 인계 형식**을 정한다.
> 자동 검사 부분은 `tools/track-gate.mjs`(`npm run track:gate -- <id>`)가 실행한다. 자동 검사를 통과해도 "사람이 듣고 보고 플레이한 확인"은 따로 필요하며, 수행하지 않은 확인은 **수행하지 않았다고 기록**한다.
> 함께 볼 문서: [ALBUM_MASTER_PLAN](ALBUM_MASTER_PLAN.md) · [PARALLEL_DEVELOPMENT](PARALLEL_DEVELOPMENT.md) · [ENGINE_EXTENSIONS](ENGINE_EXTENSIONS.md) · 곡별 명세 `docs/tracks/NN-<id>.md`.

## 0. 공통 원칙

1. **음악이 먼저다.** 공격·노트는 실제로 들리는 음에 묶인다(`cue` + `checkSync`). 음악과 무관한 공격은 만들 수 없다.
2. **세 채보는 독립 작품이다.** NORMAL은 HARD에서 노트를 지운 것이 아니다. 각 난이도는 다른 질문을 던진다(곡별 명세 §3 표).
3. **판정·점수는 건드리지 않는다.** `WINDOWS`(45/85/130 ms), `WEIGHT`, `HOLD_BONUS`, `SCORING`, `RANKS`는 곡 작업의 범위 밖이다.
4. **미완성은 미완성으로 보인다.** 매니페스트 `status`는 P4 게이트를 통과하기 전까지 `playable`이 될 수 없다. 레지스트리는 스키마가 깨진 `playable`을 `production`으로 강등하고, 게이트는 그것을 실패로 보고한다. 임시 음원·임시 채보·플레이스홀더 그림을 커밋하지 않는다(필요하면 브랜치에만 두고 매니페스트는 `production`).
5. **기존 곡을 깨지 않는다.** 어떤 단계든 `npm test`와 `npm run validate:all`이 그대로 통과해야 병합한다.
6. **공정성·안전은 모든 단계의 조건이다.** 예고 없는 공격·피할 수 없는 공격 없음, 색만으로 위험 구분 금지(위험 = 핫핑크 면 + 45° 사선 + 이중 외곽선), 불필요한 흔들림·과도한 점멸 금지(초당 3회 미만).

## 1. 곡 디렉터리 규약

```
src/tracks/<id>/
  manifest.js        P- 메타데이터 (이미 13곡 모두 존재). status/stage만 단계에 따라 바뀜
  score.js           P0 작곡 데이터: BPM, BARS, SECTIONS, 선율·화성·드럼, buildScore()
  audio-meta.js      P0 렌더러가 생성 (손으로 고치지 않음)
  stage-source.js    P1/P3 템포맵(tempo), clearAt, endAt, 난이도별 공격 채보 sources()
  presentation.js    P2 섹션 연출(판정 무관)
  art.js             P2 ART = { album, backdrop?, result? } (src/render/track-art.js)
  chart.js           P3 공격 채보 원본(곡에 따라 stage-source에 포함)
  rhythm.js          P3 리듬 노트 선택 규칙
  rhythm-data.js     P3 build-rhythm이 생성
  challenges.js      P3 연습·도전 과제(선택)
  track.js           P1–P3 TRACK 번들 (기존 3곡과 같은 형태)
tools/dsp/<id>.mjs   P0 곡 전용 음색(공용 dsp 모듈은 수정하지 않음 — 필요하면 RFC)
tools/render-<id>.mjs P0 렌더러 (render-track.mjs가 이름으로 찾음)
assets/audio/<id>.mp3 P0 192 kbps 스테레오, ≤ 3.5 MB
tests/<id>-*.test.mjs P0–P3 곡별 테스트
docs/tracks/NN-<id>.md 명세 + 제작 기록
```

`TRACK` 번들의 필드는 `src/tracks/afterlight/track.js`가 기준 예다: `id, no, title, bpm, bars, key, genre, difficulty, mood, space, audio, tempo, presentation, theme(= MANIFEST.theme), sfxRoot, sections, chart, rhythm, difficulties[3], sample{at, duration}, clearAt, endAt`.

## 2. 단계별 기준

### P0 — 작곡·음원

| 항목 | 내용 |
|---|---|
| 산출물 | `score.js`, `tools/dsp/<id>.mjs`, `tools/render-<id>.mjs`, `assets/audio/<id>.mp3`, `audio-meta.js`, 명세의 "제작 기록" 절(실제 화성·구조·측정값), `tests/<id>-score.test.mjs` |
| 완료 기준 (자동) | 게이트 P0: 음원 바이트·해시 = audio-meta, ≤ 3.5 MB, `songSec` = 박 수 × 60 / BPM(±0.01 s), `fileSec ≥ leadIn + song`, 섹션이 1–마지막 마디를 빈틈없이 덮음, 매니페스트 BPM·마디와 일치 |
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
