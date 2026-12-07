# NULL//PULSE — 병렬 개발 체계

> 여러 작업자(사람, Claude, Gemini, Codex …)가 TRACK 04–13을 **동시에** 만들 때의 소유권, 브랜치, 공용 파일 규칙, 엔진 변경 절차, 인계 방식을 정한다. 단계별 완료 기준은 [TRACK_PRODUCTION_STANDARD](TRACK_PRODUCTION_STANDARD.md).

## 1. 핵심 아이디어: 곡은 자기 디렉터리만 고친다

Phase VI에서 곡이 공용 파일을 고치지 않아도 되도록 구조를 바꿨다.

| 예전에 곡마다 고쳐야 했던 공용 파일 | 지금 |
|---|---|
| `src/tracks/registry.js` (항목 추가·상태) | 13곡이 이미 등록됨. 상태는 각 곡의 `manifest.js`에서 바꿈 |
| `src/render/theme.js` `THEMES` | 04–13의 테마는 `manifest.js` 안에 있음 |
| `src/render/posters.js` `ALBUM_ART`·`RESULT_ART` | 곡의 `art.js` 플러그인(`src/render/track-art.js`가 설치) |
| `src/render/library-backdrop.js` `LIBRARY_BACKDROP` | `art.js`의 `backdrop` |
| `tools/render-track.mjs` `RENDERERS` | `tools/render-<id>.mjs`를 이름으로 찾음 |
| 타이틀 포스터의 곡 이름 | 레지스트리에서 자동(`rosterLines`) |
| 라이브러리 곡 수·IN PRODUCTION 표시 | 레지스트리에서 자동 |

따라서 한 곡의 작업은 원칙적으로 아래 경로만 바꾼다.

```
src/tracks/<id>/**        tools/dsp/<id>.mjs        tools/render-<id>.mjs
assets/audio/<id>.mp3     assets/art/<id>*          tests/<id>-*.test.mjs
docs/tracks/NN-<id>.md    docs/screens/<id>/**
```

`package.json`에 `render:<id>` 한 줄을 더하는 것은 허용한다(줄 단위 추가라 충돌이 쉽게 풀린다). DEVELOPMENT_PROGRESS는 곡별 절만 고친다(아래 §5).

## 2. 소유권

| 영역 | 소유 | 다른 사람이 고칠 때 |
|---|---|---|
| `src/tracks/<id>/**`, 곡 전용 도구·자산·테스트·명세 | 그 곡의 담당 작업자(브랜치) | 담당자와 합의 |
| 공용 엔진 `src/engine/**`, `src/chart/**` | 엔진 소유자 | RFC 필수(§4) |
| 공용 렌더 `src/render/**`, 앱 `src/app/**`, `index.html`, CSS | UI 소유자 | RFC 필수 |
| 공용 DSP `tools/dsp/{core,filters,effects,instruments,output}.mjs` | 음악 감독 | RFC 필수(곡 전용 음색은 `tools/dsp/<id>.mjs`) |
| `src/tracks/registry.js`, `manifest-schema.js`, `tools/track-gate.mjs` | 제작 시스템 소유자 | RFC 필수 |
| `docs/ALBUM_MASTER_PLAN.md` | 게임·음악 감독 | 곡 순서·제목·ID 변경 불가, 수치 변경은 PR에 근거 |

곡 담당은 [TRACK_ROADMAP](TRACK_ROADMAP.md) 표에 적는다(예: `07 CHROMATIC VEIL — 담당: <작업자>, 브랜치: <이름>`). 한 곡에 한 담당이 원칙이고, 같은 곡의 단계를 나눠 맡을 때는 인계 블록(제작 표준 §3)으로 넘긴다.

## 3. 브랜치와 병합

- 곡 브랜치: `<agent>/track-NN-<id>` (예: `gemini/track-05-false-memory`). 엔진 확장 브랜치: `<agent>/engine-E#-<name>`.
- 항상 최신 main에서 시작하고, 단계가 끝날 때마다 커밋·푸시한다. 사용 한도나 세션 종료로 작업을 잃지 않도록 작은 단위로 자주 푸시한다.
- 시작하자마자 Draft PR을 연다. PR 제목: `TRACK NN <TITLE> — P#`. 본문은 인계 블록.
- **main에 직접 병합하지 않는다.** 사람(저장소 소유자)이 검토·병합한다.
- 병합 조건: `npm test` 통과, `npm run validate:all` 통과, `npm run tracks:status`에서 `playable`인 곡이 모두 ✓, 공용 파일 변경이 있으면 승인된 RFC 링크.
- 곡 브랜치가 엔진 확장을 기다리는 동안 그 확장을 곡 브랜치에서 몰래 구현하지 않는다. 확장 PR이 먼저 병합되고 곡 브랜치가 main을 병합한다.

## 4. 공용 엔진 변경 절차 (RFC)

공용 파일을 고쳐야 할 때는 **구현 전에** 인터페이스와 변경 범위를 명세한다.

1. [ENGINE_EXTENSIONS](ENGINE_EXTENSIONS.md)에 해당 항목이 있으면 그 명세를 따른다. 없거나 바꿔야 하면 그 문서에 새 절(또는 수정안)을 PR로 올린다.
2. RFC에 반드시 적을 것: 필요한 곡, 인터페이스(데이터 필드·함수 시그니처), 바뀌는 파일 목록, 기존 곡에 영향이 없다는 근거(옵트인), 검증기·기준 플레이어 변경, 테스트 계획, 성능 영향, 모바일 영향.
3. 금지: 판정 창·가중치·점수·랭크 변경, 기존 데이터 형식의 비호환 변경, "기믹 하나를 위해 엔진 전체를 다시 쓰기".
4. 승인 후 엔진 브랜치에서 구현 → 회귀 테스트(기존 3곡 compiled chart·기준 플레이어 결과 불변) → `src/engine/extensions.js`에 등록 → 병합.
5. 두 곡이 같은 확장을 쓰면(E3: 05·08·10·12·13, E5: 07·11·12) 처음 쓰는 곡의 담당이 구현하되, 다음 곡의 요구를 RFC에 함께 적는다.

## 5. 충돌을 피하는 규칙

- **공용 문서**: DEVELOPMENT_PROGRESS는 곡마다 `### TRACK NN — <TITLE>` 절을 따로 두고 그 절만 고친다. 맨 위 요약 표는 제작 시스템 소유자가 갱신한다.
- **테스트 이름**: 곡 테스트 파일은 `tests/<id>-` 접두사. 공용 테스트(`registry.test.mjs` 등)는 곡 작업에서 고치지 않는다 — 곡의 수치를 바꾸면 매니페스트만 고치면 된다(테스트는 매니페스트를 읽는다). 예외: 앨범 합계가 25–30분을 벗어나는 변경은 마스터 플랜과 함께 논의.
- **자산 이름**: 모든 파일 이름에 곡 ID를 넣는다(`assets/audio/<id>.mp3`, `assets/art/<id>-*.svg`).
- **localStorage 키**: 곡 전용 키가 필요하면 `nullpulse.<id>.*`. 공용 키(`nullpulse.stage.v3.best.*`, `nullpulse.v4.library` 등)의 형식은 바꾸지 않는다.
- **공용 파일 수정이 정말 필요하면** 별도 RFC PR로 분리한다. 곡 PR에 섞지 않는다.

## 6. 작업자별 인계

각 에이전트는 세션을 시작할 때 다음을 읽는다: DEVELOPMENT_PROGRESS 맨 위 → 맡은 곡의 `docs/tracks/NN-<id>.md` → TRACK_PRODUCTION_STANDARD → 필요하면 ENGINE_EXTENSIONS. 세션이 끝나기 전에(또는 사용 한도가 가까우면 즉시) 인계 블록을 남기고 푸시한다.

| 작업자 | 권장 분담 (예시, 사람이 확정) |
|---|---|
| 작업자 A | 엔진 확장 E3 → 05 FALSE MEMORY → 08 PARADOX |
| 작업자 B | E6 → 09 SILENT BLUE |
| 작업자 C | E1·E2 → 04 ZERO DIVISION |
| 작업자 D | E4 → 06 GRAVITY WELL (실기기 검수가 가능한 사람 필요) |
| 작업자 E | E5 → 07 CHROMATIC VEIL, 11 EVENT HORIZON |
| 이후 | 10 GOD COMPLEX → 13 AFTER THE END → 12 NULL//PULSE (앞 곡과 확장이 필요) |

에이전트 환경에 따라 원격 푸시가 막힐 수 있다(Phase V에서 실제로 있었음). 그 경우 로컬 브랜치에 커밋을 보존하고, 인계 블록에 브랜치 이름과 마지막 커밋 해시를 적어 사람이 옮길 수 있게 한다.

## 7. 언제든 확인할 수 있는 상태

```
npm run tracks:status          # 13곡 보드: 상태, P0–P4 게이트, 다음 단계, 앨범 길이
npm run track:gate -- <id>     # 한 곡의 게이트 상세 (실패 이유 포함)
npm test                       # 전체 테스트 (레지스트리·게이트·곡별)
npm run validate:all           # playable 곡의 채보 도달성·탈출 검사
```
