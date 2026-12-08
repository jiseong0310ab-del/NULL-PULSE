> **[HISTORICAL / SUPERSEDED FOR LIVE STATUS]** 이 문서는 Phase I–VIII 시점의 작업 기록으로 보존됩니다. 현재 기준선(`origin/main` `a366064` 이후)의 실시간 현황, 검증 상태, 로드맵은 [CURRENT_STATUS.md](CURRENT_STATUS.md)를 참조하세요.

# NULL//PULSE — DEVELOPMENT PROGRESS

> 이 문서는 작업이 중단되어도 다른 개발자/AI가 즉시 이어받을 수 있도록 유지되는 인계 문서다.
> 작업 단위가 끝날 때마다 갱신·커밋·푸시한다.

## PHASE VIII — TRACK 05: FALSE MEMORY (PR 검토 대기)

- 브랜치 `claude/null-pulse-phase-3-rhythm-tracks-6rrigm` (main `c1ca7ad` 기준), main에 직접 병합하지 않고 별도 PR.
- 음원: 사용자가 제공한 외부 MP3(원본 보존, 바이트 동일). **사용 권한(라이선스)은 확인되지 않았다** — 출처 기록은 권한이 아니다. 공개 저장소에 들어 있으므로 정식 공개 전 소유자 확인이 필요하다.
- 작곡 코드로 음원을 만들지 않았다. 악보 대신 `analysis.js`(검출된 사건만)가 채보·연출의 근거다.

| 단계 | 상태 | 비고 |
|---|---|---|
| P0 외부 음원 분석 | 완료 | 136 BPM 상수 모델(앵커 최대 편차 0.005 ms), 80마디 318박(36마디 2/4), F minor, 8구간, 신뢰도·수동 보정 구조, `analysis/*.json` |
| P1 외부 음원 엔진(E8)·분석 어댑터 | 완료 | `AnchorTempoMap`, 재생 이득 −1.5 dB(파일 불변), 채보/음원/템포 버전 스탬프와 기록 호환, validator·gate 폴백 |
| P2 아트 FALSE MEMORY | 완료 | 앨범·배경·8구간 장면·결과 포스터(S…F), 사진 인화지 팔레트. 브라우저 프레임 시트 확인 |
| P3 RECALL 세 채보 | 완료 | NORMAL 125 · HARD 183 · EXPERT 251 노트, 휴식 공격 2 / 4 / 11 |
| P4 검수·활성화 | 완료 (사람 검수 제외) | 매니페스트 `playable`/`done`, 게이트 P0–P4 ✓. 브라우저 검수 결과는 `docs/tracks/05-false-memory.md` §7 |

```
TRACK 05 FALSE MEMORY — P4 인계
- 상태: manifest status=playable stage=done · 게이트: P0 ✓ P1 ✓ P2 ✓ P3 ✓ P4 ✓
- 한 일: 외부 음원 분석(tools/audio-intel), E8 엔진(AnchorTempoMap·재생 이득·디코더 보정·채보 버전 기록),
  E3 매크로, analysis.js 어댑터, 세 채보(RECALL), 연출·아트·포스터, 테스트 3개 파일(21 + 9 + 7)
- 측정: 136 BPM(상수, 앵커 편차 0.005 ms) · 80마디(36 = 2/4) · 318박 · 140.3 s · F minor ·
  재생 −13.2 LUFS / −0.65 dBTP(이득 −1.5 dB, 파일 바이트 동일) · 노트 125/183/251 · 광과민 최악 초당 1.5회
- 테스트: npm test 297개 중 296 통과 · 0 실패 · 1 건너뜀(기존). validate-chart false-memory exit 0.
  npm run validate:all — PR 생성 시점에 실행 중(01·02 진행, 실패 0) → **전체 결과 미확인**
- 브라우저(Chromium headless): 디코더 오프셋 0.00 ms, 실제 앱 ?autopilot 세 난이도 + 가로 EXPERT S 1,000,000,
  저사양 모드 완주, 일시정지·연습 탐색(0.0 ms)·기록 스탬프·회전 PASS, 화면 매트릭스 4 뷰포트 PASS, TR04 세 난이도 앱 완주 S
- 사람 확인: 수행 안 함 — 청취, 사람 플레이(재미·공정성), iOS Safari·안드로이드 실기기
- 공용 파일 변경: ENGINE_EXTENSIONS E8 변경 범위 표(arena-renderer impact 훅, build-rhythm FIELDS, validate 폴백, QA 도구)
- 다음 단계: (1) 소유자: 음원 사용 권한 확인 (2) 사람 청취·플레이·실기기 검수 (3) GAME DESIGN OVERHAUL — TRACK 06은 시작하지 않음
- 열린 문제: 라이선스 미확인 · 큰 화면 필드에서 TR02·TR04 기준 플레이어 실패(기존) · TR04 EXPERT 304×390 점멸 초당 3회(기준선)
```

QA 중 고친 것 (이번 단계):
- EXPERT 체인이 16분(0.11 s) 간격 → 기존 곡 최소(0.167 s)보다 빠르고 가장 작은 화면에서 걸을 수 없음 → 8분 격자로 제한(최소 0.221 s).
- RECALL이 펄스(위치 없는 사건)까지 "옮겨진 기억"으로 표시 → 공격만 오기억.
- 기억 C의 벽이 사라지는 순간에 노트가 그 선 위에 놓임(프레임 단위 판정) → 벽이 닫힌 뒤 0.2 s 안에는 노트 없음.
- 실제 게임의 큰 화면 필드(Chromium 측정: 데스크톱 562×720, iPad 599×768 · 669×1024 · 669×1180)에서 클라이맥스 조리개(72:6)를 빠져나갈 수 없음 → 출구를 다음 노래 방향(위)으로, HARD 반경 0.26→0.2·출구 폭 45°, HARD 72:6 노트 제외. TR05는 이 큰 필드까지 테스트한다.
- 광과민: EXPERT 304×390(가로 폰)에서 4분면 점멸 초당 4회(기준 3회 초과) — 원인은 공용 렌더러가 PERFECT마다 60 px 사각형을 반전하는 것(인화지 위에서는 잉크 사각형). 프레젠테이션 선택 훅 `impact()`를 추가해 TR05는 외곽선만 그린다(공격 피격은 공용 반전 유지) → 초당 1.5회.

발견했지만 이번 범위에서 고치지 않은 것(기존 곡, 열린 문제로 기록):
- 공용 `TEST_FIELDS`는 폭 480 px까지만 검사한다. 위 큰 필드에서 기준 플레이어가 TR02 세 난이도, TR04 세 난이도에서 피격/MISS(TR01·TR03 통과, 이동 속도가 px/s 고정이라 큰 화면일수록 이동이 김). 기존 채보는 바꾸지 않았다 — GAME DESIGN OVERHAUL 과제.
- TR04 EXPERT 304×390 광과민 초당 3회(기준선, 통과). 공용 PERFECT 반전 사각형이 원인 — 기존 곡 연출이라 바꾸지 않음.

## PHASE VII — TRACK 04: ZERO DIVISION (진행 중)

### Owner playtest activation (2026-12-08)

- PR #11 (E1/E2) and PR #12 (TRACK 04 through P3) merged into main. Owner requested activation: manifest `status: 'playable'`, `stage: 'done'` so the track is selectable.
- This is a test activation, not formal P4 approval. P0–P3 files exist; the manifest before activation reported chart gates passing. Full test suite, full reachability matrix, browser autopilot, flash/performance QA, listening and real-device tests were not rerun during activation. GitHub checkout was unavailable in the activation environment.
- Next: finish P3/P4 validation; fix any issues without changing track ID or losing existing records; update the stale stage tables below with measured results.

- 기준: main `b906ca6` (PR #10 Phase VI 병합). main에 직접 병합하지 않는다.
- 엔진 확장 E1·E2는 별도 브랜치 `claude/engine-e1-e2-6rrigm`, Draft PR [#11](https://github.com/jiseong0310ab-del/NULL-PULSE/pull/11). 곡 작업 브랜치 `claude/null-pulse-phase-3-rhythm-tracks-6rrigm`은 그 위에 쌓았다(PR #11이 먼저 병합되어야 함).
- 기준선(main `b906ca6`): `npm test` 208개 중 207 통과 · 1 건너뜀, `npm run validate:all` 198/198 OK.

| 단계 | 상태 | 비고 |
|---|---|---|
| E1 METER MAP · E2 ZONE (엔진, PR #11) | 완료 | 기존 3곡 compiled chart·리듬 노트 지문과 기준 플레이어 결과 불변(`tests/meter-map.test.mjs`). `npm test` 228/229 통과·1 건너뜀, `validate:all` 198/198 OK |
| P0 작곡·음원 | 완료 (사람 청취 제외) | 디코드 MP3 −10.52 LUFS · −1.40 dBTP · 클리핑 0 · 재렌더 바이트 동일. **청취 승인 미수행** |
| P1 곡 번들(템포맵) | 대기 | |
| P2 아트 RECURSIVE FRACTURE | 대기 | |
| P3 세 채보 · 리마스터 버전 관리 | 대기 | |
| P4 검수·테스트 활성화 | 대기 | |

### TRACK 04 — ZERO DIVISION

```
TRACK 04 ZERO DIVISION — P0 인계
- 상태: manifest status=production stage=P1 · 게이트: P0 ✓ P1 ✗(track.js 없음) · ·
- 한 일: score.js(분할 S를 마디마다 변형, 88마디 세 성부 유니즌 재조립), tools/dsp/zero-division.mjs(음색 전부 +
  곡 전용 트루 피크 리미터), tools/render-zero-division.mjs, tools/measure-audio.mjs(신규 측정 도구),
  assets/audio/zero-division.mp3 + audio-meta.js, tests/zero-division-score.test.mjs, 명세 §6 제작 기록
- 측정(디코드 MP3): −10.52 LUFS / 샘플 −1.56 dBFS · 트루 피크 −1.40 dBTP / 클리핑 0 / 3.03 MB /
  섹션 INIT −15.9 · QUOTIENT −11.5 · REMAINDER −10.8 · DIVIDE −9.5 · DIVISION −10.4 · NULL −19.3 · ZERO −9.2 · OUTRO −20.4 LUFS /
  킥 처음 25 ms 동안 서브 −20 dB / 길이·온셋 = audio-meta / 두 번 렌더 WAV·MP3 바이트 동일
- 테스트: npm test 239개 중 238 통과 · 0 실패 · 1 건너뜀. 추가: tests/zero-division-score.test.mjs (10)
- 사람 확인: 수행 안 함 — 직접 청취 승인, S·이음·7/8·5/8 그루브 청감, 재생 장치별 고역 피로(이 환경에서 소리를 들을 수 없음)
- 명세와 달라진 점: ① 리드 훅이 S를 온전히 부르고, 재조립은 피아노의 분할 S가 85–88마디에 수렴해 88마디에서
  피아노·리드·벨 유니즌(이유: 강한 메인 멜로디) ② 열린 질문 결정 — DIVISION은 진짜 7/8·5/8 유지. 명세 §2·§5 함께 고침
- 공용 파일 변경: 곡 브랜치는 package.json 스크립트 2줄만. 공용 DSP(effects.mjs)는 고치지 않음(트루 피크 리미터는
  곡 전용 파일). 엔진 PR #11에 공용 테스트 2개를 매니페스트 기반으로 바꿈(e9b742a) — "오늘은 01–03만"이라는
  스냅샷 단언 때문에 어떤 곡도 concept를 벗어날 수 없었음
- 다음 단계: P1 stage-source.js·track.js, P2 art.js·presentation.js, P3 세 채보
- 열린 문제: 청취 승인. (관찰) 기존 LOST SIGNAL MP3의 디코드 트루 피크 +0.11 dBTP — 기존 음원은 바꾸지 않음
```

## PHASE VI — 13 TRACK MASTER PLAN & PRODUCTION SYSTEM (완료 — Draft PR #10 검토 대기)

- 기준: main `543394e` (PR #9 AFTERLIGHT 병합 + 활성화). 작업 브랜치 `claude/null-pulse-phase-3-rhythm-tracks-6rrigm`(PR #8 병합 후 main에서 다시 시작), Draft PR [#10](https://github.com/jiseong0310ab-del/NULL-PULSE/pull/10). main에 직접 병합하지 않았다.
- 목표: 5곡 로드맵 → 13곡 콘셉트 앨범. 이번 단계는 **계획·제작 표준·병렬 개발 체계·13곡 인프라·자동 테스트·AFTERLIGHT 최종 검수**까지다. TRACK 04–13의 음원·채보는 만들지 않는다(곡마다 별도 작업).
- 기준선(main `543394e`): `npm test` 185개 중 184 통과 · 0 실패 · 1 건너뜀(`build/afterlight.wav` 미생성 시 렌더 다이내믹스 검사).

| 단계 | 상태 | 비고 |
|---|---|---|
| VI-0 저장소 분석·Draft PR | 완료 | Draft PR #10 |
| VI-1 AFTERLIGHT 최종 검수·수정 | 완료 (실기기 제외) | 아래 VI-1 결과. 실기기(iPhone·Android) 검수는 **미수행** |
| VI-2 13곡 인프라·자동 테스트 | 완료 | 매니페스트 13개, 게이트형 레지스트리, 제작 게이트 도구, 아트 플러그인, 메모리 예산 오디오 캐시, 정렬·필터 모델, 테스트 4파일 |
| VI-3 앨범 마스터 플랜·TRACK 04–13 콘셉트 명세 | 완료 | `ALBUM_MASTER_PLAN`, `docs/tracks/04…13`, `ENGINE_EXTENSIONS`(E1–E7 RFC), `TRACK_ROADMAP` 13곡 |
| VI-4 제작 표준·병렬 개발 체계 | 완료 | `TRACK_PRODUCTION_STANDARD`, `PARALLEL_DEVELOPMENT`, `TECH_SPEC` 갱신 |
| VI-5 종합 검증·인계 | 완료 | 아래 "종합 검증"과 "다음 단계" |

### VI-1 AFTERLIGHT 최종 검수 결과 (헤드리스 Chromium · Playwright, 2026-12-07)

실제로 수행한 것만 적는다. 실기기(iPhone Safari, Android Chrome) 검수는 이 환경에서 할 수 없어 **수행하지 않았다**.

| 항목 | 방법 | 결과 |
|---|---|---|
| 세 난이도 끝까지 플레이 | 실제 앱을 `index.html?autopilot`(신규 QA 플래그)으로 열고 라이브러리 → AFTERLIGHT → 난이도 선택 → PLAY. 기준 플레이어(`src/engine/autopilot.js`)가 실제 스테이지를 조작 | NORMAL·HARD·EXPERT 모두 64/64마디 완주, 스테이지 클리어 S, SYNC 99%, 콘솔 오류 0, 일시정지 0 |
| HOLD NODE / ECHO LINK | 같은 실행의 결과 화면 | NORMAL HOLD NODE 20/20, PERFECT 113 / MISS 0, INTEGRITY 4/4, PHASE BREAK 4/4 |
| 음원 동기 | 같은 실행 + HUD 판정 오프셋 | EARLY 0 · LATE 109(기준 플레이어가 60 Hz 프레임 경계에서 입력 → 0–17 ms 늦음, HUD `LATE 4ms`). 판정 창 밖으로 벗어난 노트 0 |
| 기록 | `localStorage`의 `nullpulse.stage.v3.best.*` 키 | QA 실행은 기록하지 않음(키 0개), 결과 화면에 `AUTOPILOT (QA) — 기록하지 않음` 표시 |
| 결과 포스터 | 결과 화면 캡처 | 금색 S 포스터, `MEMORY RESTORED 18/18`, NO HIT 도장, 점수 1000000 |
| 프리뷰·오디오 정리 | 라이브러리 진입 시 / 결과 후 재생 중인 버퍼 수 | 프리뷰 1개 재생, 스테이지 최대 2개(프리뷰 페이드 + 본곡), 결과 후 0개 |
| 밝은 바탕 가독성 | 라이브러리 390×844 · 844×390 · 1280×800 · 360×640 캡처 | **수정**: 배경의 프리뷰 좌표 표기(`AFTERIMAGE // BAR n.n`)가 지평선 높이에서 트랙 정보 줄과 겹쳤다 → 오른쪽 여백에 세로로 옮김(`library-backdrop.js`). 네 크기에서 겹침 없음 |
| 모바일·가로 | `matrix.cjs` 390×844 · 844×390 · 1280×800 | PASS (가로 PLAY 노출, 44 px 터치 영역, 가로 넘침 0) |
| 저사양·성능 | `perf` CPU×1 / ×4 / ×4 + 저사양 모드, 390×844 | AFTERLIGHT 라이브러리·스테이지 p95 16.8 ms, 50 ms 초과 프레임 0(×4에서 라이브러리 최대 33 ms) |
| 광과민 | `tools/luminance.html` 세 난이도 + EXPERT 844×390 | 최악 1.5회/초 (기준 < 3) PASS |
| TRACK 01/02 회귀 | `npm test` · `validate-chart` · matrix | 185개 중 184 통과 · 0 실패 · 1 건너뜀(기준선과 동일), LOST SIGNAL 66/66 · SYNAPTIC ERROR 66/66 · AFTERLIGHT 66/66 OK |

**QA 플래그 `?autopilot`**: 개발·검수 전용. 기준 플레이어가 스테이지·연습을 조작하고, 그 결과는 기록 저장소에 쓰지 않으며 결과 화면에 그 사실을 표시한다. 플래그가 없으면 모듈을 불러오지도 않는다(일반 플레이 경로 변화 없음).

### VI-2 · VI-3 · VI-4 결과 요약

- **앨범 설계** ([ALBUM_MASTER_PLAN](ALBUM_MASTER_PLAN.md)): 4막 + 코다, 모티프 S의 13가지 연산, 곡 사이 이음(앞 곡의 끝음 → 다음 곡의 시작), 5축 호흡 곡선(BPM ≠ 난이도), 13곡 팔레트, 권장 제작 순서. 합계 ≈ 27분 3초.
- **곡별 명세** (`docs/tracks/04…13`): 음악(조성·화성·BPM·마디·길이·모티프·음색·섹션·감정·이음·클라이맥스·믹스 목표), 게임 디자인(핵심 기믹, **기존 엔진 / 확장 구분**, 난이도별 독립 설계, 모바일, 공정성), 아트(팔레트·커버·타이포·심볼·공간·음악 반응·전환·라이브러리·진입·랭크별 포스터), 체크리스트·열린 질문.
- **엔진 확장 RFC** ([ENGINE_EXTENSIONS](ENGINE_EXTENSIONS.md)): E1 박자표, E2 직사각 구역, E3 컴파일 매크로, E4 힘의 장, E5 아레나 프레임, E6 노트별 반경·STILL, E7 런타임 기억(연출 전용). 전부 옵트인, 판정·점수 불변. **구현하지 않았다**(곡별 P1에서 구현).
- **AFTER THE END 이동**: 05 → 13. ID `after-the-end` 유지(기록 키 호환), 버밀리언 강조색(위험색과 27°) 폐기 → 종이 바탕 핫핑크.
- **인프라**: 곡별 `manifest.js` 13개, 매니페스트에서 만드는 레지스트리(스키마가 깨진 `playable` 자동 강등), 테마의 무채색 예외·곡 간 구별 검사, 제작 게이트 `tools/track-gate.mjs`(P0–P4), 구현된 확장 목록 `src/engine/extensions.js`, 곡별 아트 플러그인 `src/render/track-art.js`, 렌더러 이름 규약, 메모리 예산 디코드 캐시(160 MB / 저사양 72 MB), `previewWindow` 수정(초를 박으로 넘기던 버그 — 템포 변화가 있는 곡에서만 영향, 기존 3곡은 결과 동일), 정렬·필터·막 묶음 모델, 레지스트리 기반 타이틀 곡 목록. 곡을 추가할 때 공용 파일을 고칠 필요가 없게 했다([PARALLEL_DEVELOPMENT](PARALLEL_DEVELOPMENT.md) §1).
- **제작 표준·병렬 개발**: [TRACK_PRODUCTION_STANDARD](TRACK_PRODUCTION_STANDARD.md)(디렉터리 규약, P0–P4 산출물·자동/사람 완료 기준·테스트·상태 변경, 인계 블록), [PARALLEL_DEVELOPMENT](PARALLEL_DEVELOPMENT.md)(소유권, 브랜치·병합, RFC, 충돌 규칙, 작업자 분담 예시).
- TRACK 04–13의 음원·채보는 만들지 않았다. 10곡 모두 `concept` / `P0`이며 곡 선택에 나오지 않는다(라이브러리 IN PRODUCTION `+10`, 색인에 "계획" 수치로만 표시).

### 종합 검증 (VI-5, 최종 코드 기준)

| 항목 | 결과 |
|---|---|
| `npm test` | 208개 중 207 통과 · 0 실패 · 1 건너뜀(`build/afterlight.wav` 미생성 — 기준선과 같은 항목). 신규: `registry` 10 · `track-gate` 5 · `audio-cache` 4 · 라이브러리 3 · 테마 2(버밀리언 검사 1개 대체) |
| `npm run tracks:status` | 01–03 P0–P4 모두 ✓ · 04–13 P0에서 정지(작곡 전) · 앨범 13곡 27:03 · 종료 코드 0 |
| `npm run validate:all` | 종료 코드 0 · 3곡 × 3난이도 × 아레나 11종 × 속도 2종 = 198개 모두 OK, 9개 채보의 큐–악보 동기·예고 문제 0 |
| 실제 앱 완주 (최종 코드) | `index.html?autopilot` AFTERLIGHT EXPERT: 64/64마디, 스테이지 클리어 S, SYNC 99%, 기록 키 0개, 결과 후 재생 버퍼 0, 콘솔 오류 0 |
| 브라우저 스모크 | 타이틀 곡 목록 "TR.04–13 · 10 TRACKS — IN PRODUCTION", 라이브러리 `03 PLAYABLE / 13`, 문 `+10 IN PRODUCTION`, 색인 13행(곡별 팔레트 견본, 스크롤), SYNAPTIC ERROR 스테이지 시작, 콘솔 오류·경고 0 |
| 화면 매트릭스 | 390×844 · 844×390 · 1280×800 · 360×640 PASS |
| 실기기 | **미수행** (iPhone Safari · Android Chrome 모두) |

### 열린 문제

- 실기기 검수 미수행: AFTERLIGHT 전체, 시작 시 top-level await(코드가 이미 Safari 15.4+ 기능을 쓰므로 지원 범위는 그대로라고 판단, 실기기 확인 필요), 저사양 오디오 예산의 실제 메모리.
- 정렬·필터는 모델과 테스트만 있고 화면 UI는 없다(현재 3곡). 플레이 가능 곡이 6곡 이상이 되면 라이브러리에 추가 권장.
- 라이브러리 진입 스타일은 `fall`·`snap`·`drift` 세 가지뿐이다. 명세의 새 진입(04 `split` 등)은 `stage-entry.js` 변경이라 RFC가 필요하다.
- 마스터 플랜의 "앨범 모드(곡 사이 2 s 연속 재생)"는 설계만 있다.
- `?autopilot` 기준 플레이어는 60 Hz 프레임 경계에서 입력해 판정이 0–17 ms 늦게 기록된다(EARLY 0 / LATE 다수). 게임 판정 문제가 아니라 기준 플레이어의 입력 양자화다.
- 결과 포스터의 AFTERLIGHT 전용 색 구성은 `posters.js` 안의 특수 분기로 남아 있다(내장 그림 곡이라 유지). 새 곡은 `art.js`의 `result`로 처리한다.

### 다음 단계

1. 사람이 Draft PR #10을 검토·병합.
2. [PARALLEL_DEVELOPMENT](PARALLEL_DEVELOPMENT.md) §6에 따라 곡·확장 담당을 정하고 [TRACK_ROADMAP](TRACK_ROADMAP.md)에 적는다.
3. 첫 착수 권장: E3 CHART MACROS RFC 확정 → 05 FALSE MEMORY P0(작곡·음원). 동시에 09 SILENT BLUE P0 가능(E6는 P1에서).
4. 실기기에서 AFTERLIGHT와 Phase VI 변경을 확인하고 이 문서에 결과를 기록.

---

## PHASE V — TRACK 03: AFTERLIGHT — RADIANT NOSTALGIA (진행 중)

- 기준: main `7d7ba9b` (PR #8 병합). 작업 브랜치: `gemini/phase-5-afterlight`.
- 원격 푸시 권한 상태: 현재 VM 환경의 GitHub 토큰은 `jiseong0310ab-del/NULL-PULSE` 쓰기 권한이 스코프 외(`HTTP 403`)로 차단되어 원격 푸시 및 Draft PR 생성이 불가하다. 모든 작업 단위는 로컬 `gemini/phase-5-afterlight` 브랜치에 깔끔하게 커밋·보존하며, 완료 시 푸시 및 Draft PR 생성 절차를 명확히 안내한다.
- 목표: TRACK 03 `AFTERLIGHT` (146 BPM, B♭ Major, 64마디 / 105.2 s, 찬란한 노스텔지어)를 실제 플레이 가능한 완성 작품으로 제작. 기존 TRACK 01/02의 음원·채보·기록과 Phase IV 인터페이스는 보존한다.

| 단계 | 상태 | 비고 |
|---|---|---|
| 00 브랜치·문서 | 완료(로컬) | 브랜치 `gemini/phase-5-afterlight` 생성 (원격 푸시 `HTTP 403` — 로컬 브랜치 보존) |
| P0 오리지널 작곡·DSP·음원 제작 | 완료 | `score.js`, `tools/dsp/afterlight.mjs`, `render-afterlight.mjs`, `assets/audio/afterlight.mp3` (−12.69 LUFS, −2.00 dBFS), `audio-meta.js`, `AFTERLIGHT_COMPOSITION.md`, `afterlight-score.test.mjs` + `audio.test.mjs` 16/16 통과 |
| P1 리듬 엔진 확장 & 밝은 바탕 가독성 | 완료 | `HOLD NODE`, `ECHO LINK`, `AFTERIMAGE HAZARD`, `HORIZON BEAM`, `paper` 바탕 WCAG `<3:1` 대비 대체, 튜토리얼 7단계, 단위 테스트 82/82 통과 |
| P2 AFTERLIGHT 아트 디렉션·UI·연출 | 완료 | 35mm 아날로그 콜라주 플레이트 3종(`build-afterlight-plates.py`), `afterlightArt`·`afterlightResult`·`afterlightBackdrop`·`drift` 진입·주간 종이 UI(`data-ground="paper"`)·7구간 독립 연출(`presentation.js`) |
| P3 독립 채보 3종 & 리듬 빌드 | 완료 | NORMAL Lv.05(113) / HARD Lv.08(169) / EXPERT Lv.11(212), `build-rhythm.mjs` 양보 0, `validate-chart.mjs` 66/66 통과, `afterlight-stage.test.mjs` 27/27 통과 |
| P4 통합 승격 & 종합 QA | 플레이 활성화 완료 / QA 진행 중 | `registry.js` `playable` 및 동적 로드 등록, 라이브러리 3곡 / 9개 난이도. 등록·라이브러리 테스트 11/11 통과(복구 ZIP에 동일 변경 적용). 전체 회귀·브라우저·광과민·성능·실기기 검수는 별도 확인 필요 |

### 복구 및 활성화 (2026-12-08)

- Gemini P0–P3 원본 트리 복구 후 PR #9로 main에 병합 (`5c874071`). 사용자 요청으로 AFTERLIGHT를 제한 없이 선택 가능한 세 번째 곡으로 등록했다. 기존 음원, 채보, 기록 키, 엔진은 이 활성화 작업에서 수정하지 않았다. P4 최종 검수를 완료했다고 간주하지 않는다.

### P0 완료 요약 (상세: [AFTERLIGHT_COMPOSITION](AFTERLIGHT_COMPOSITION.md))

- **작곡 (`src/tracks/afterlight/score.js`)**: 146 BPM, 64마디(105.205 s), B♭ Major + 차용 B♭ 단조(`E♭m6`, `E♭m9`, `G♭maj7`, `A♭add9`), 7섹션(`DAWN`, `GLOW`, `LIGHT A`, `AFTERIMAGE`, `ASCENT`, `LIGHT B`, `FADE`). TRACK 02 마지막 음 `D5`가 4마디 `B♭maj9`의 장3도로 재해석되고, 장조화 S(`B♭–D–F–E♭`), 2분음표 확대, 3스텝(+12반음) 유리 벨 카논(`score.bell` 179음), 역행(`2+3+3`, 33·35마디), 48.12–49.0 1박 완전 정적, LIGHT B 독립 카운터 멜로디(`score.counter` 36음), 64.0 미해결 `E♭5` + 64.3 먼 `D6` 잔상을 구현했다.
- **기획서 대비 개선 기록**: AFTERIMAGE 33마디를 `G♭maj7` 대신 `E♭maj9`로 열어 원형 역행(`E♭–F–D–B♭`)의 강박 `D5` 반음 충돌을 제거하고 34마디 `E♭m9`로 음영을 이어받았으며, LIGHT B 57–60마디에 `G♭maj7–A♭add9–Fsus4–F` 상승 정점을 추가했다.
- **전용 DSP & 렌더 (`tools/dsp/afterlight.mjs`, `tools/render-afterlight.mjs`)**: 펠트 피아노, 유리 벨, 보잉 패드, 포먼트 합창, 유리 플럭, 루미너스 리드, 웜 서브, 54% 스윙 브레이크비트, 시머 리버브, 레이즈드-코사인 무음 창. 실측 −12.69 LUFS, 피크 −2.00 dBFS, DC `< 1e-5`, 섹션 RMS −19.2~−13.7 dBFS, 스테레오 상관 0.71~0.88, 48.12 무음 `< −60 dBFS`.
- **미검증**: 사람의 직접 청취 검수는 수행하지 않았다(자동 음향 분석 및 모델 수준 오디오 점검만 완료).

### P1 완료 요약

- **HOLD NODE (`pulse-sync.js`, `scoring.js`, `stage.js`, `autopilot.js`, `rhythm-voicing.js`, `pulse-notes.js`, `training.js`)**: 진입 타이밍 판정(±45/85/130 ms) + 지속 반경 `HOLD_RADIUS = 22 px` 추적 + 완료 시 `HOLD`(+0.25 노트 가중치, `totalWeight` 정규화로 정확도 ≤ 100%·만점 1,000,000점 유지) + 조기 이탈 시 `RELEASE`(진입 판정·콤보 유지, 보너스 없음). 줄어드는 지속 호·완료 골드 블룸·전용 효과음(`hold`/`release`)·튜토리얼 7단계(`HOLD NODE`, 홀드 노트가 있는 곡 최초 실행 시 자동 안내) 구현.
- **ECHO LINK (`rhythm-voicing.js`, `rhythm-data.js`, `pulse-notes.js`)**: `type: 'chain', echo: true` 벨 메아리 체인 지원 및 반사 고리·`E01/NN` 라벨 시각화.
- **AFTERIMAGE HAZARD (`schema.js`, `validate.js`, `arena-renderer.js`)**: `echo: { count, beats, decay, dx?, dy? }`를 `compileChart`에서 순차 위험 이벤트로 확장하고 원본 기준 `checkSync`·예고 시간을 검증, 첫 발사 예고에 `ECHO ×N` 배지 및 발사 이후 잔상 재점화 예고 표시(실제 발사는 공통 핫핑크 위험 패턴 유지).
- **HORIZON BEAM (`schema.js`, `geometry.js`, `validate.js`, `arena-renderer.js`)**: 이동 레이저 `slide: { dx, dy }` 기하·거리·비정적 검증·목적지 화살표 예고 지원.
- **밝은 종이 바탕 가독성 (`shapes.js`, `arena-renderer.js`, `poster-hud.js`, `pulse-notes.js`)**: 트랙 테마 `paper`/`ink` 토큰 반영(`schemeFor`), 바탕 대비 `< 3:1` 액센트 글자 잉크 자동 대체(종이 위 금색 글자 금지), 플레이어 노치·오브 예고 헤일로 보강. 기존 TRACK 01/02 회귀 포함 단위 테스트 82/82 통과.

### P2 완료 요약

- **결정적 35mm 아날로그 콜라주 플레이트 (`tools/build-afterlight-plates.py`, `src/render/afterlight-plates.js`)**: 외부 이미지 없이 AFTERLIGHT 팔레트(`#F7F8F6`, `#BCD3E6`, `#C2A15E`, `#101418`)에 맞춰 과다 노출 여름 하늘(`afterlight-sky.jpg`, 36 KB), 백라이트 유리 굴절·프리즘(`afterlight-prism.jpg`, 41 KB), 안개 낀 수평선(`afterlight-horizon.jpg`, 41 KB)을 결정적으로 합성. Node/SvgPen 환경에서는 벡터 폴백으로 오류 없이 동작.
- **앨범 아트 & 기억 복원 결과 포스터 (`src/render/posters.js`, `assets/art/afterlight.svg`, `tools/posters.html`)**: `afterlightArt`(하늘·프리즘 콜라주 창, 상단이 비어 있는 9분절 금빛 태양 + 베이스 연동 옅은 파랑 잔상 2개, Vectorheart 유리 호, `B♭ D F E♭` 세로 규칙선, 솔리드 `AFTER` + 와이어 `LIGHT`/`03`), `afterlightResult`(SYNC RATE 비례 `MEMORY nn/18` 복원, S랭크 `MEMORY RESTORED 18/18` 황금 인쇄, A/B/C/F 주간·박명 종이 바탕, 종이 위 금색 글자 0건 테스트 고정).
- **주간 라이브러리 UI & 진입 (`src/render/library-backdrop.js`, `src/render/stage-entry.js`, `src/app/game.css`, `src/app/game.js`)**: `afterlightBackdrop`(주간 하늘 콜라주·상승 지평선·옅은 파랑 잔상 띠·와이어 `03`), `drift` 진입(어두운 플래시 없이 종이 바탕에서 9개 수평 광선 띠가 잔상을 남기며 상승 해체), `:root[data-ground="paper"]` 스코프 주간 갤러리 테마(타이틀·다크 트랙 무영향).
- **7구간 독립 무대 연출 (`src/tracks/afterlight/presentation.js`)**: 전곡 `paper` 스킴·`invertAt` 미사용(광과민 안전). DAWN(여백·피아노 규칙선·4마디 `B♭maj9` 하늘 창) → GLOW(비대칭 사진 창 연결·잔상 띠·Vectorheart 리본) → LIGHT A(하늘 콜라주·9분절 태양·벨 잔상·아르페지오 별자리) → AFTERIMAGE(수평 반전 역행 포토그램·림샷 필름 틱) → ASCENT(파편 수렴·합창 여백 빛기둥·48.12 완전 정지) → LIGHT B(완성된 Vectorheart-솔라 만다라·이중 콜라주·독립 카운터 멜로디 유리 리본 레이어) → FADE(단 하나의 액자 기억 포스터 + `E♭5`/`D6` 별빛).

### P3 완료 요약

- **독립 공격 채보 3종 (`src/tracks/afterlight/chart.js`, `src/tracks/afterlight/challenges.js`)**: NORMAL Lv.05(`warn ≥ 2.5박 = 1.03 s`, 1회 `AFTERIMAGE HAZARD`, `HORIZON BEAM`, 4 PHASE BREAK), HARD Lv.08(`warn ≥ 2.0박 = 0.82 s`, 2회 `AFTERIMAGE HAZARD`, 슬라이딩 게이트, 6 PHASE BREAK), EXPERT Lv.11(`warn ≥ 1.5박 = 0.62 s`, 3회 `AFTERIMAGE HAZARD` 잔상 회랑, 고스트 오브, 8 PHASE BREAK). 세 채보 간 위치 중복률 < 3% (`H/N 2.6%`, `E/N 2.8%`, `E/H 2.1%`), 48.12–49.0 완전 비움, 64.0 클리어.
- **PULSE SYNC 리듬 선택 및 보이싱 (`src/tracks/afterlight/rhythm.js`, `stage-source.js`, `track.js`, `rhythm-data.js`)**:
  - **NORMAL**: 113노트 (`SYNC NODE 74` + `HOLD NODE 20`[1.5–2.0박 단독] + `SIGNAL CHAIN 15` + `PHASE BREAK 4`), 공격 112/114 유지(98.2%), 음높이 윤곽 일치 100.0%(43/43), 180 ms·360 px/s 휴먼 엄지 예산 전 필드 통과.
  - **HARD**: 169노트 (`SYNC NODE 72` + `HOLD NODE 18`[1.25–2.25박] + `ECHO LINK 33` + `SIGNAL CHAIN 40` + `PHASE BREAK 6`), 공격 112/117 유지(95.7%), 윤곽 일치 97.4%(38/39).
  - **EXPERT**: 212노트 (`SYNC NODE 78` + `HOLD NODE 16`[1.5–2.5박] + `ECHO LINK 44` + `SIGNAL CHAIN 54` + `GHOST CHAIN 12` + `PHASE BREAK 8`), 공격 148/155 유지(95.5%), 윤곽 일치 94.4%(34/36).
  - 전 난이도 양보 0, 7개 테스트 필드 노히트 전 PERFECT + 전 HOLD 완료(1,000,000 S) 경로 존재, +70 ms 늦은 플레이어 MISS 0 및 전 HOLD 완료, `sfxRoot: () => 58` (B♭3 장조 판정음).
- **자동 검증**: `tests/afterlight-stage.test.mjs` **27/27 통과**, `node tools/validate-chart.mjs afterlight` **66/66 통과**.

---

## PHASE IV — INTERFACE AS ART (구현 완료 — 실기기 확인 대기)

- 기준: main `33b9a75`(PR #7 병합). 작업 브랜치 `claude/null-pulse-phase-3-rhythm-tracks-6rrigm`(PR #6 병합 후 main에서 다시 시작), Draft PR #8.
- 목표: 타이틀 → 라이브러리 → 난이도 → 스테이지 진입 → 플레이 → 결과까지 하나의 앨범처럼. 음악·리듬 엔진·채보·판정·점수·저장 기록은 바꾸지 않는다.
- 우선순위: P0 라이브러리 구조·앨범 아트 잘림 → P1 곡별 테마·미리 듣기·난이도/기록 → P2 타이틀·진입·결과 → P3 HUD·설정·연습 → P4 검증·스크린샷·문서.

| 단계 | 상태 | 비고 |
|---|---|---|
| 00 사전 분석·브랜치·Draft PR | 완료 | PR #8 (Draft), 레지스트리 AFTERLIGHT 정리(아래) |
| P0 MUSIC LIBRARY 구조, 앨범 아트 잘림 | 완료 | `src/app/library.js`, 아래 "P0/P1 구현" |
| P1 곡별 테마, 미리 듣기, 난이도·기록 | 완료 | `library-backdrop.js`, `preview.js`, `library-model.js`, `TrackVisualTheme.ui` |
| P2 타이틀, 스테이지 진입, 결과 포스터 | 완료 | `titlePoster`(첫 방문/재방문/퇴장), `stage-entry.js`, `lostSignalResult`, 아래 "P2 구현" |
| P3 인게임 HUD, 설정, 연습 타임라인 | 완료 | 아래 "P3 구현" |
| P4 모바일 검증, 회귀, 스크린샷, 문서 | 완료(헤드리스) | 아래 "P4 검증", 스크린샷 `docs/screens/phase-4/`. 실기기 항목은 "실기기 미검증" |

### 사전 분석 (현재 메뉴의 문제)

- 곡 선택은 `←`/`→` 버튼(`#track-nav`)으로만 바뀐다. 몇 곡이 플레이 가능한지, 무엇이 제작 중인지 곡 선택 화면에서 알 수 없다(타이틀 포스터의 작은 글자에만 있음).
- 앨범 아트 캔버스는 정사각 아트를 상자 가운데에 맞춰 그린다(`translate: [0, (H − W) / 2]`). 320·375 폭에서는 상자가 가로로 길어(`aspect-ratio: 1.25` 미디어 쿼리) 위아래가 잘리고, SYNAPTIC ERROR의 `SYNAPTIC` 글자가 반쯤 사라진다.
- 미리 듣기는 버튼을 눌러야만 재생되고, 곡을 바꾸면 끊긴다(교차 페이드 없음). 디코드 버퍼는 한 곡만 캐시해 곡을 오가면 매번 다시 디코드한다.
- 난이도는 같은 모양의 버튼 세 개, 기록은 최고 랭크·점수만. 정확도·노히트·플레이 여부를 알 수 없다.
- 구간 연습은 섹션 이름 버튼 목록뿐이라 곡 구조(위치·길이)가 보이지 않는다.
- 레지스트리의 AFTERLIGHT가 기획서와 달랐다: `E major`, 112 s → **B♭ major, 146 BPM × 64마디 = 105.2 s**로 정리. AFTER THE END도 90마디 @145 = 149.0 s(150 → 149.0). 모든 항목에 `bars`를 넣고, 길이 = 마디 × 4 × 60 / BPM을 테스트로 고정(`tests/theme.test.mjs`).

### P0/P1 구현

- **앨범 선반** (`src/app/library.js`): 가로 scroll-snap 선반. 스와이프, 옆 앨범 탭, ←/→ 키, 번호 줄(01 02), INDEX 대화상자 — 모든 경로가 같은 스크롤 위치로 끝나므로 선택의 기준은 "선반 가운데 앨범" 하나다. 움직이는 동안은 focus(텍스트·테마만), 멈추면 commit(번들 로드·미리 듣기) → 빠른 스와이프는 멈춘 곡 하나만 불러온다. 키·탭·INDEX로 움직일 때는 목표 앨범으로 "조향"하고 지나치는 앨범은 선택하지 않는다(손가락·휠이 닿으면 조향 해제).
- **곡 수**: 머리에 `02 PLAYABLE / 05`. 제작 중인 곡은 선반에 없다. 번호 줄 끝의 취소선 `03 04 05 IN PRODUCTION`과 INDEX 대화상자(PLAYABLE / IN PRODUCTION 두 구역, 점선·윤곽 번호, 계획 BPM·키, "아직 플레이할 수 없습니다")에만 있다. 번호 줄은 플레이 가능한 곡만 담고 자체 가로 스크롤(선택 번호를 가운데로)이라 20곡 이상에서도 페이지가 넓어지지 않는다. 제작 중이 4곡 이상이면 `+NN`으로 줄인다.
- **앨범 아트 잘림 수정**: 선반이 size container. 앨범 = `min(82cqw, 100cqh − 14px)` 정사각이라 높이와 폭 어느 쪽이 모자라도 전체가 보인다. 기존 `aspect-ratio: 1.25` 규칙과 가운데 맞춤 변환 제거. 320×568 191 px, 375×667 251 px 행, 390×844 320 px, 844×390(가로) 254 px — 모두 화면 안, PLAY 화면 안, 문서 가로 넘침 없음.
- **선택/비선택**: 선택 = 원래 크기, 바깥 모서리 틱, 아래 강조색 막대, 아트 애니메이션. 이웃 = 0.8배·불투명도 .36·정지 프레임(선택 쪽을 향해 줄어들어 가장자리가 보인다). 두 칸 넘게 떨어진 앨범은 캔버스 메모리를 해제한다.
- **높이 고정**: 곡을 바꿔도 선반 크기가 변하지 않도록 제목(폭에 맞춰 줄어든 만큼 위 여백 보정), 기록 칸(최소 높이), 설명(2줄), 상태 줄(절대 위치)을 고정했다(곡 전환 시 앨범 크기 흔들림 방지).
- **곡별 UI 테마** (`TrackVisualTheme.ui`): 제목 NP GRID 모드·비율, 제목을 세 조각으로 자르는 높이(`cut`)와 가운데 조각의 미끄러짐(`slip`), 등장 모션(`entrance`). LOST SIGNAL = fill, 55–73 % 절단, 왼쪽으로 −7 px, `fall`(계단식 낙하). SYNAPTIC ERROR = stencil·0.66 압축, 27–43 % 절단, +12 px, `snap`(튀어 들어오는 슬램 + 가운데 조각 글리치). AFTERLIGHT(미제작) = wire, `drift`. CSS 변수 `--cut-a/--cut-b/--slip`.
- **곡별 배경** (`src/render/library-backdrop.js`): LOST SIGNAL — 왼쪽 아래로 찢어지며 떨어지는 좌표 격자, 화면을 가로지르는 얇은 신호 호, 유일한 핑크인 잃어버린 조각이 미리 듣기 마디마다 한 칸씩 멀어지고 `PREVIEW // BAR 17.3` 위치를 표시, 반쯤 화면 밖의 깨진 `01`. SYNAPTIC ERROR — 전면 신경망, 매 박마다 한 노드에서 퍼지는 활성 파동(산성 녹색), 8분음표마다 한 마디씩 켜지는 벡터하트, 저음을 따르는 양옆 과부하 막대, 스텐실 `02`. 곡 전환 시 0.45 s 교차 페이드. 저사양 = 1× 밀도·30 fps, 모션 감소 = 정지 프레임.
- **미리 듣기** (`src/app/preview.js`): 하이라이트(17마디부터)를 온마디 단위로 반복 — 이음매가 다운비트. 앨범 교차 페이드 0.42 s. 첫 소리는 타이틀의 플레이 탭(제스처) 이후에만(iOS Safari). 미리 듣기 버튼/선택된 앨범 탭 = 켜기·끄기, 설정 "곡 선택 시 미리 듣기"로 저장. 라이브러리를 떠나면(스테이지·타이틀·백그라운드) 즉시 정지. 디코드 버퍼 LRU 2곡 — 미리 듣기와 스테이지가 같은 버퍼를 쓴다. 버튼의 4칸이 들리는 박을 따라 켜진다.
- **난이도·기록**: 난이도 카드 = 레벨 숫자 + 14칸 미터 + 그 차트의 최고 랭크(없으면 —). 아래 기록 줄 = BEST·RANK·ACC·COMBO + CLEAR/NO HIT 표시. Phase IV 이전 기록에는 정확도·최대 콤보·노히트가 없으므로 "—"로 두고 "이전 기록에 없는 항목"이라고 적는다(만들어 내지 않음, S 랭크만 노히트 클리어가 규칙상 확정). `records.put`은 스테이지 결과에서만 각 항목의 최고값을 더한다(연습은 기록 없음, 기존 키·형식 유지). v2 기록은 `v2 A · 48,210` 칩으로 따로. 방금 최고 기록을 세운 난이도에는 NEW.
- **검증(헤드리스 Chromium)**: 320/375/390/430 세로, 844×390 가로 — 앨범 정사각·화면 안, PLAY 화면 안, 넘침 없음. 터치(원시 CDP 터치): 좌우 스와이프로 곡 전환, 세로 드래그는 페이지·선택 변화 없음, 이웃 탭, 난이도 탭, INDEX 이동. 빠른 왕복 10회·키 6회: 디코드 곡당 1회, 동시 음성 최대 2(교차 페이드 중), 떠나면 0. 스테이지 → 결과 → 라이브러리: 미리 듣기 정지 후 스테이지 음성 1개, 실패 기록 저장(정확도·콤보·노히트 포함), 돌아오면 F·NEW 표시와 미리 듣기 재개. **실제 iPhone Safari에서는 확인하지 못했다.**

### P2 구현

- **타이틀** (`posters.titlePoster`): 첫 방문은 글자가 흩어진 데서 조립되고 `//`가 떨어지는 전체 등장(강도 1), 재방문(`nullpulse.v4.visited`)은 강도 0.4·1.8배속으로 짧게. 포스터 탭이나 아무 키로 즉시 건너뜀(강제 인트로 없음). PLAY → 0.42 s 퇴장: 글자는 회전하며 흩어지고, 핑크 원판은 앨범 자리(0.5W, 0.3H)로 수축, 아크는 떨어지고, 재단 표시가 안쪽으로 닫혀 앨범 틀이 된다 → 라이브러리가 단계적으로 조립(`data-arrive`). 첫 소리는 이 탭 안에서 오디오를 깨운 뒤에만.
- **스테이지 진입** (`src/render/stage-entry.js`): 앨범 아트(0.8·min(W, H))를 카운트인 동안 무대로 분해한다. LOST SIGNAL `fall` = 10개 열이 계단식으로 떨어지며 좌표 격자선과 강조색 모서리 사각형이 남는다. SYNAPTIC ERROR `snap` = 8×8 타일이 바깥으로 무너지며 노드와 벡터가 된다. AFTERLIGHT `drift`는 예약만. 곡 시계(박) 기준이라 오디오 타임라인은 그대로이며, 아레나 위·HUD 아래에 그린다. 모션 감소면 생략.
- **결과 포스터**: LOST SIGNAL 전용 구성 `lostSignalResult` — 18조각 신호 호 중 `round(18 × SYNC RATE)`가 이어지고, S는 18/18 `SIGNAL RESTORED`, 잃어버린 조각과의 간격은 놓친 정확도만큼 벌어진다(S 실선 연결, A 점선, B 절반, F 흩어짐). SYNAPTIC ERROR는 기존 신경망·하트 정제 구성. 하단에 NP GRID 곡명과 NULL//PULSE 워드마크. 랭크·점수·정확도·최대 콤보·판정 분포·EARLY/LATE·최고 기록·클리어/실패 표시. 1080×1350 PNG 저장/공유 파일명에 점수 포함(`nullpulse-01-lost-signal-hard-A-0902150-20261207.png`) — 기록마다 다르고 개인 정보 없음.

### P3 구현

- **HUD**: 플레이어 옆 좌표 숫자 제거(렌더러, LOST SIGNAL 멜로디 끝점은 음 이름만). SYNAPTIC ERROR 판독 `CHARGE` → `OVERLOAD`. 점수 옆 `ACC`는 지금까지 판정된 노트 기준(첫 판정 전 `—`), 소수 한 자리 — 엔진과 결과의 정확도(전체 노트 기준)는 바꾸지 않았고 모든 노트가 판정되면 같은 값이 된다.
- **대시 충전**: 아래 PHASE 막대는 엄지 아래라 잘 안 보인다 → 플레이어 둘레 반지름 21 px의 얇은 호가 쿨다운만큼 차오르고, 다 차면 강조색 고리가 0.25 s 퍼진다(모션 감소 시 고리 생략). 판정·채보·점수·쿨다운 값은 그대로.
- **가이드**: 조작 안내는 플레이 영역 위쪽(21 %)으로 옮기고 처음 세 번의 스테이지에만(`nullpulse.v4.guideRuns`).
- **싱크 보정 설명**: −200…+200 눈금 위 현재값 표시, "판정이 자꾸 LATE로 나오거나 블루투스 이어폰을 쓰면 값을 낮추고(−), 자꾸 EARLY로 나오면 높이세요(+). 처음에는 0으로 두세요." 설정에서 바로 "탭으로 측정하기 / 16 BEAT"(라이브러리에서 곡이 로드된 상태에서만, 그 외에는 안내 문구).
- **연습 타임라인**: 곡 전체 띠(구간별 실제 길이) + 행마다 이름, `BAR 01–08 · 00:00–00:14`, 곡 안의 위치·길이 막대. 튜토리얼·보정 버튼은 한 줄 두 칸. "연습은 기록과 랭크에 남지 않습니다."

### P4 검증 (헤드리스 Chromium, 실기기 아님)

- **화면 행렬** 320×568, 375×667, 390×844, 430×932, 667×375, 844×390, 932×430, 390×844 모션 감소 — 전부 통과: 타이틀 PLAY 화면 안, 두 곡 모두 앨범 정사각·화면 안, PLAY 화면 안, 문서 가로/세로 넘침 없음, 라이브러리 버튼 터치 영역 44 px 이상(작은 컨트롤은 그려진 상자보다 큰 터치 상자), 설정 대화상자 화면 안, 스테이지 일시정지 버튼 44 px·화면 안, 스테이지 음성 1개.
- **뒤로 가기**: 히스토리 가드 하나 — 플레이 중 뒤로 = 일시정지, 일시정지/결과에서 뒤로 = 라이브러리, 라이브러리에서 뒤로 = 타이틀, 타이틀에서 뒤로 = 페이지를 떠남. 열린 대화상자는 먼저 닫는다.
- **백그라운드**: 플레이 중 숨김 → 일시정지·음성 0, 돌아오면 일시정지 대화상자. **회전/크기 변경**: 플레이 중 → "화면 크기가 변경되었습니다." 일시정지, 이어하기 정상.
- **24곡 선반**(레지스트리에 복제 22곡을 넣어 시험): 페이지 넘침 0(수정 전 419 px), 백킹 스토어를 가진 앨범 캔버스 최대 5개(수정 전 진입 직후 24개 — ResizeObserver가 해제된 캔버스를 다시 측정했다), 빠른 키 23회 후 음성 1·오류 0, 선택 번호 항상 보임.
- **터치**(원시 CDP 터치, iPhone SE·14 Pro Max·Pixel 7 에뮬레이션): 좌우 스와이프, 세로 드래그 무시, 이웃 탭, 난이도 탭, INDEX 이동 + 난이도 유지.
- **성능**(390×844, DPR 3, rAF 간격 4 s): CPU 1× — 라이브러리·스테이지 60 fps(p95 16.8 ms). CPU 4× 제한 — 수정 전 라이브러리 171–177 프레임/4 s(p95 33 ms) → 적응형 품질(라이브러리 프레임 EMA > 22 ms면 그 세션 동안 배경 30 fps·1×, 저사양 설정은 건드리지 않음) 후 218–239, 스테이지 236–240. 저사양 켜면 모두 240. JS 힙 35–77 MB(곡 2개 디코드 LRU).
- **광과민**: `tools/luminance.html` 두 곡 EXPERT 30/60 fps, LOST SIGNAL NORMAL 60 fps — 최악 초당 2회(기준 3) 통과.
- **회귀**: `npm test` 141 통과, `npm run validate` 두 곡 실패 0. 리듬 엔진·채보·판정·점수·음원·기록 키 변경 없음.
- **스크린샷**: `docs/screens/phase-4/` — `library-portrait.jpg`, `title-and-stage-portrait.jpg`, `landscape.jpg`, `play-flow-390.jpg`, `settings-practice.jpg`, `result-ranks.jpg`, `title-sequence-first-visit.jpg`, `title-sequence-return.jpg`, `entry-sequence-tr01.jpg`, `entry-sequence-tr02.jpg`.

### 실기기 미검증 (Phase IV)

헤드리스 Chromium과 기기 에뮬레이션으로만 확인했다. 아래는 실제 기기에서 확인해야 하며 **검증 완료로 보지 않는다**.

- iPhone Safari: 첫 탭 뒤 미리 듣기 시작(오디오 잠금 해제), 무음 스위치, 잠금/복귀 후 재개, 가장자리 스와이프 뒤로 가기와 히스토리 가드의 상호작용.
- 실제 스크롤 관성에서의 scroll-snap 감각, 스와이프와 세로 스크롤 구분.
- 노치/다이내믹 아일랜드 기기의 safe-area 여백(뷰포트 크기로만 시험).
- 네이티브 공유 시트(`navigator.share` 파일 공유)와 사진 저장 — iOS·Android.
- 실제 출력 지연(특히 Bluetooth)에서 미리 듣기 박과 아트의 일치, 보정 측정값.
- 저사양 실기기의 프레임 시간·발열·메모리 압박(CPU 제한 에뮬레이션은 근사), Android 하드웨어 뒤로 가기.

---

# PHASE III 기록

- 작업 브랜치: `claude/null-pulse-phase-3-rhythm-tracks-6rrigm` (Draft PR #6)
- 기준 커밋: `a2cf62bf6628156d22d69874446a09b65ff8432c` (PR #5 병합)
- 작업 순서: A 엔진 완성 → B 그래픽 정밀화 → C 곡별 디자인 시스템 → D TRACK 02 → E TRACK 03 기획 → F 종합 검수

## 현재 상태

| 단계 | 상태 | 비고 |
|---|---|---|
| 00 브랜치/문서/Draft PR | 완료 | PR #6 (Draft) |
| A RHYTHM ACTION CORE 완성 | 완료 | 명세: [TECH_SPEC](TECH_SPEC.md) 입력·PULSE SYNC·채보 생성·기록·튜토리얼 절 |
| B ART DIRECTION III | 완료 | [VISUAL_SYSTEM §8-1](VISUAL_SYSTEM.md) |
| C TRACK IDENTITY SYSTEM | 완료 | `src/render/theme.js`, [VISUAL_SYSTEM §9-1](VISUAL_SYSTEM.md), [TRACK_ROADMAP](TRACK_ROADMAP.md) |
| D SYNAPTIC ERROR | 완료 | playable · [SYNAPTIC_ERROR_COMPOSITION](SYNAPTIC_ERROR_COMPOSITION.md) |
| E AFTERLIGHT 기획 | 완료 | [AFTERLIGHT_CONCEPT](AFTERLIGHT_CONCEPT.md) — 음악·스테이지 미제작(concept 유지) |
| F 종합 검수 | 진행 중 | |

## 테스트 상태

- 기준 커밋 `npm test`: 55개 중 54 통과, 1 건너뜀(`build/lost-signal.wav` 미렌더 — 다이내믹스 테스트는 WAV 렌더 후에만 실행).
- 현재 `npm test`: **130개 중 130 통과, 0 실패, 0 건너뜀**(`build/lost-signal.wav`, `build/synaptic-error.wav`가 렌더된 상태. 새로 클론하면 WAV 조건부 다이내믹스 테스트 2개가 건너뜀 — `npm run render`, `npm run render:synaptic-error` 후 실행).
  - `tests/synaptic-error-score.test.mjs` 8개: 형식·조성·DROP B = 훅 +1반음·모티프 변형(복사 아님)·음역·드럼·피벗 화음·아르페지오 구간.
  - `tests/synaptic-error-stage.test.mjs`: 독립 채보 3종·NORMAL 5개 아레나 탈출·밀도·마지막 음 클리어·링 방향 전환·리듬 데이터 최신성·매핑·난이도별 비겹침/윤곽/전 PERFECT 경로(7개 필드)/+70 ms 늦은 플레이어·난이도 사다리·런타임 플레이스루·등록.
  - `tests/audio.test.mjs`: SE 자산·메타, 타임라인, 디코드 온셋·클립 없음, 섹션 다이내믹스.
  - `tests/result-poster.test.mjs`: TR.02 전용 결과 구성(SYNC RATE → 하트 분절 수).
  - `tests/pulse-sync.test.mjs` 12개: 판정 창 경계, 진입 PERFECT vs HELD GOOD, CHAIN 독립 판정·LINK, −80 ms 이른 PHASE 대시 = GREAT, 반대 방향 대시 = CROSS BEAM MISS, 충전 중 대시 `denied` 1회, 더블탭 좌표·타임스탬프, 느리거나 먼 두 탭 거부, 드래그 중 두 번째 손가락 더블탭, 플릭 vs 느린 드래그, 튜토리얼 통과 조건, 보정 부호·편차.
  - `tests/rhythm-chart.test.mjs`: 생성 데이터 최신성, 모든 액션 = 악보의 실제 음(MIDI 일치), 7개 필드 간격·도달성, 음높이 윤곽 ≥ 75 %, **7개 필드 전부에서 노히트 전 PERFECT 경로**(점수 1,000,000·S), +70 ms 늦은 플레이어 MISS 0·LATE 집계, 난이도 사다리.
  - `tests/stage.test.mjs`: v2 기록 읽기 전용 보존 테스트 추가.

## 완료한 작업

### A. RHYTHM ACTION CORE

감사에서 찾은 오류와 수정(기준 커밋 대비):

| 영역 | 기존 문제 | 수정 |
|---|---|---|
| 더블탭 대시 | 첫 손가락이 조금만 움직여도 탭 기록이 지워져 드래그 중 더블탭이 불가능. 두 번째 손가락 무시 | 보조 포인터를 별도로 추적, 두 번째 탭 위치를 향해 대시 (`controls.js`) |
| 입력 시각 | 콜백 처리 시점의 오디오 시간으로 판정 → 프레임 지연만큼 LATE 편향 | 이벤트 `timeStamp` 기반 `inputTime()` (게임·프리뷰 공통) |
| 대시 거부 | 쿨다운 중 대시가 아무 피드백 없이 무시됨 | `denied` 이벤트 → HUD `CHARGING nn%` + 낮은 효과음, 걷기 유지 |
| HELD | 노트 위에 서 있으면 MISS('ENTER ON BEAT') | 음표 시각에 원 안이면 창 끝에 GOOD(EARLY, `HELD`) |
| CHAIN | 앞 링크 MISS가 뒤 링크 전부를 `BROKEN CHAIN` MISS로 만듦 | 링크별 독립 판정, 연속 성공 시 `LINK` |
| PHASE BREAK | 빔이 켜진 뒤에만 횡단 인정 → ±130 ms 창 안의 EARLY 대시가 MISS | 창 안의 대시는 빔 발사 전 횡단도 인정, 반대편 경계 통과 필수 |
| 채보 위치 | 노트 위치가 멜로디와 무관, 수작업 휴식 목록(`rhythm-rests.js`)이 화면비에 따라 깨짐 | 음높이 → 높이, 마디 → 진행 방향 보이싱 + 7개 필드 시뮬레이션 빌드(`tools/build-rhythm.mjs`) |
| 가로 화면 | 667×300에서 45° 공격 위치가 달라져 경로가 깨짐 | 아레나 폭 ≤ 높이 × 0.78 |
| 튜토리얼 | 시간이 지나면 성공 여부와 무관하게 진행 | 실제 성공 확인 후 진행, 실패 시 같은 단계 재시도, 목표 영역/방향 오차 표시 |
| 보정 | 결과 적용 조건·편차 표시 없음 | 현재값 − 중앙값(이중 적용 없음), 편차 표시, 같으면 적용 버튼 숨김 |
| 효과음 | 고정 음높이 | 곡의 키(`sfxRoot`) 기준 음정, LINK·PHASE·denied 전용음 |
| 기록 | v3 키 전환으로 v2 기록이 화면에서 사라짐 | v2 기록을 읽기 전용으로 곡 선택에 표시 |

난이도별 LOST SIGNAL 결과: NORMAL Lv4 99노트(정박, 2.5박 예고), HARD Lv7 135노트(3+3+2 당김음, 2박), EXPERT Lv10 170노트(2스텝 간격·6링크 체인, 1.75박). 공격 유지 193/204 · 105/113 · 152/171.

### B. ART DIRECTION III

- PULSE NOTE 재디자인: SYNC NODE 분절 수축 프레임(박마다 회전 홀드, 음이름·남은 박), PHASE BREAK 빔 균열 + 플레이어 쪽에서 그려지는 절단 벡터·셰브론·대기 위치, SIGNAL CHAIN 모듈 조립 경로(끝이 박에 링크 도달)·링크 번호.
- 판정 해소 그래픽(잠금·링·흩어짐·절단)과 NP GRID 키네틱 판정 타이포(PERFECT 조립+오정합, GREAT 스텐실, GOOD 와이어, MISS 낙하, BREAK 슬릿) + EARLY/LATE 눈금.
- 플레이어 = 브랜드 마크(`//` 코어, 8칸 충전 링, 방향 노치, 대시 늘어남, 성공 스냅, 거부 흔들림). 콤보 마일스톤 스탬프.
- 튜토리얼 목표 영역 렌더링, 노트 설명 문구 갱신.
- 결과 포스터: 판정 분포 막대, EARLY/LATE 저울, 콤보·BREAK·HIT, 곡 액센트. `포스터 저장`(PNG 1080×1350, 헤드리스 Chromium 다운로드 확인), `공유`(파일 공유 지원 브라우저).

### C. TRACK IDENTITY SYSTEM

- `TrackVisualTheme`(`src/render/theme.js`): accent / accentInk / hazard 분리, `validateTheme` 대비·색상 차 검사, 5곡 팔레트.
- 렌더러·HUD·메뉴 CSS(`--accent`)가 테마를 따른다. 위험면은 모든 곡 핫핑크 공통. LOST SIGNAL은 화면 변화 없음(액센트 = 핫핑크).
- 로드맵 01–05로 갱신(AFTERLIGHT 03 신설, ZERO DIVISION 04, AFTER THE END 05). ID 유지, `concept`은 곡 선택 비노출.
- AFTER THE END 버밀리언은 위험면과 색상 차 27° → 테스트가 "출시 불가"로 표시(제작 시 해결 필요).

### D. SYNAPTIC ERROR (완료 — 상세: [SYNAPTIC_ERROR_COMPOSITION](SYNAPTIC_ERROR_COMPOSITION.md))

- **D-1 작곡·렌더 완료.** `src/tracks/synaptic-error/score.js`(155 BPM, 68마디, C#m → 49마디 Dm), `tools/dsp/dnb.mjs`(리스 베이스, 브레이크 킥/스네어, 라이드, 테이프 스톱), `tools/render-synaptic-error.mjs`(`node tools/render-track.mjs synaptic-error`).
  - 모티프: 1마디 S = C#–E–G#–F#(TRACK 01과 같은 3+3+2 음정), 훅은 16분 3음 압축 + 옥타브 도약, BREAK는 2분음표 확대, DROP B는 훅 +1반음 + 카운터 멜로디, 아웃트로는 D단조 S 후 D 한 음.
  - 측정(자동): 통합 −12.0 LUFS, 섹션 RMS INTRO −18.7 / BUILD −15.0 / DROP A −13.9 / SWITCH −14.2 / BREAK −17.9 / DROP B −13.8 / OUTRO −17.0 dBFS. 리미터 최대 5.4 dB, 1 dB 초과 9.7 %. 천장 −2 dBFS(−1이면 MP3 디코드 피크 1.09로 클립).
  - 렌더는 결정적(재렌더 PCM 해시 동일). TRACK 01 PCM 해시 `45fdceb054694cab` 그대로(렌더러 분리).
  - 화성 검사: 강박 반음 충돌 7곳 중 의도한 maj7/9th 6곳 유지, G#sus4 위 B#(24·56마디) 1곳 수정.
  - 사람의 청취 검수는 하지 않았다.
- **D-2 채보.** NORMAL Lv5(`chart.js`, 위험 268, 대시 없이 5개 아레나 탈출), HARD Lv8·EXPERT Lv11(`challenges.js`, 243·304) — 서로 독립. 킥 → 교차 빔/임팩트, 스네어 → 틈이 회전하는 수축 링(연속 링 같은 틈 금지), 아르페지오 → 레이저 런, SWITCH 큰 블록, BREAK 게이트, 66마디 비움.
- **D-3 PULSE SYNC.** `rhythm.js` + `node tools/build-rhythm.mjs synaptic-error` → `rhythm-data.js`. 노트 127/191/246(NODE 102/138/133, CHAIN 20/46/104, PHASE 5/7/9). 피아노 → NODE(MIDI 일치), 킥 → PHASE BREAK, 아르페지오 → CHAIN, 브레이크비트 → SWITCH의 킥–스네어–킥 BREAK CHAIN(HARD·EXPERT). 임팩트 아래 노트 금지(`underImpact`), 드럼 체인 보이싱 전용 `pitch`. 양보 0·강제 휴식 0.
- **D-4 연출.** NEURAL OVERLOAD(`presentation.js`): 섹션마다 구조가 다른 장면(INTRO 점등 / BUILD 조립·정지 / DROP 킥 파동·맥박 하트 / SWITCH 종이 반전·슬래브 / BREAK 잔상 / DROP B 두 번째 메시 / OUTRO 테이프 스톱). 반전 플래시 57.0 한 번.
- **D-5 아트.** 앨범 아트 `synapticArt`, 전용 결과 포스터 `synapticResult`(SYNC RATE만큼 완성되는 하트). 결과 포스터의 액센트 글자는 바탕 대비 3:1 미만이면 잉크로 대체(액시드/종이 1.21:1).
- **D-6 통합.** 레지스트리 `playable`, 곡 선택(액센트 `#B6FF2E`, 미리듣기 17마디부터 12 s), 난이도 3종, 연습(섹션 7개, 기록 미저장 — 헤드리스에서 `연습 종료`·저장 키 없음 확인), 프리뷰(`preview.html?track=synaptic-error&difficulty=expert`), 판정음 키 추종(C# → 49마디부터 D), 첫 실행 튜토리얼.

### F. 종합 검수 (진행 중 — 중단 지점 기록)

완료한 검사:
- `npm test` 130/130 통과. `npm run validate`(LOST SIGNAL), `node tools/validate-chart.mjs synaptic-error`: 각 66개 검사 전부 통과.
- 광과민: `tools/luminance.html`(신규) — 60 fps 전 프레임, 화면 전체 + 4분면 평균 휘도, WCAG 2.3.1 방식 플래시 계수. 두 곡 × (기본 / 플래시 켬 / 동작 줄이기 / 저사양 / EXPERT) 8회 전부 통과, 최악 1초당 2회(기준 3회 이하). 반전 플래시는 설정에서 켠 경우만, 동작 줄이기에서는 꺼짐. 빨간색 플래시 기준은 측정하지 않음.
- 실제 앱(헤드리스 Chromium, DSF 2) 320×568 / 375×667 / 390×844 / 430×932: 타이틀·곡 선택(두 곡)·플레이·결과 화면, 곡 전환 시 `--accent` 변경(#FF1E56 ↔ #B6FF2E), 레벨 표시 4/7/10 · 5/8/11, 기록 저장(`nullpulse.stage.v3.best.<id>.normal`)과 곡 선택의 기록 표시, 가로 넘침 없음, 콘솔 오류 없음.
- 연습 모드(SE DROP B): 진행·HUD `PRACTICE / DROP B`, 결과 `연습 종료`, 기록 키 미작성.

**발견한 문제(미수정):**
- 곡 선택 앨범 아트가 320·375 폭에서 위아래로 잘린다(정사각 아트를 가로가 더 긴 상자에 가운데 맞춤 → 위쪽 잘림). SYNAPTIC ERROR는 위쪽 `SYNAPTIC` 글자가 반쯤 잘리고, LOST SIGNAL도 `LOST` 윗변이 약간 잘린다. 수정 방향: `src/app/game.js` `posters.library`에서 `S = min(W, H)`로 정사각을 안에 맞추기(contain).
- 실패한 판의 최종 점수가 플레이 중 HUD 점수보다 크게 낮아질 수 있다(실패 시 생존 30 % 몫이 0, 남은 노트 MISS — 기존 설계). UX 관찰로만 기록.

남은 F 항목: 위 앨범 아트 수정, 일시정지/백그라운드·보정·튜토리얼의 두 곡 재확인, 성능 측정, 스크린샷 저장소 보관, PR 본문 갱신.

### E. AFTERLIGHT 기획 (완료)

`docs/AFTERLIGHT_CONCEPT.md`: 02의 마지막 D가 B♭ 장조의 3음으로 다시 들리는 연결, 146 BPM·64마디(105.2 s)·B♭ major(빌린 단조 화음), 7섹션 형식과 화성, 장조화 S(+4 +3 −2)·확대·3스텝 메아리 카논·역행, 훅 스케치, 게임 매핑(HOLD NODE·ECHO LINK·잔상 공격·지평선 빔), 난이도 Lv5/8/11과 예고·밀도 목표, 실측 대비가 붙은 팔레트(종이 위 금색 글자 금지), 긴 지평선 모션·광과민 규칙, 엔진 확장 P0–P2와 제작 순서, 앨범 아트 스케치. 음악·채보·스테이지는 만들지 않았고 레지스트리는 `concept` 그대로.

## 발견한 오류 (미해결)

- (해결) 우상단 판정 상세가 BAR 라벨과 겹침 → 판정 상세는 노트 옆 키네틱 타이포로 이동.
- (해결) 튜토리얼 목표·판정 해소 미표시.

## 다음 작업

1. F: 두 곡 종합 검수 — 320/375/390/430 스크린샷, 저사양·동작 줄이기·광과민 검사, 성능, 곡 전환·기록, 일시정지/백그라운드, PR 본문 갱신.

## 실기기 미검증 항목

- iPhone Safari 실기기 터치/오디오 지연은 이 환경(헤드리스 Chromium)에서 확인할 수 없다.
- 사람이 직접 음악을 청취한 품질 검증은 수행하지 않았다(자동 분석만 가능).
- SYNAPTIC ERROR의 음색·믹스·테이프 스톱 인상과 NORMAL Lv5 체감 난이도는 사람의 확인이 필요하다.
- 기준 플레이어가 전 PERFECT로 통과할 수 있다는 것은 경로의 존재 증명이며, 사람에게 편안한 채보라는 증명이 아니다. NORMAL의 체감 난이도는 실제 플레이 테스트가 필요하다.

## CORE ENGINE FINALIZATION · PR #6 이후

기준 main `121a4f0`, 작업 브랜치 `feat/core-engine-finalization`. 브라우저가 마지막 이동을 pointerup에만 전달해도 플릭 각도와 길이를 복구한다. 드래그 축 반전 시 이전 가상 목표의 잔여 이동을 취소한다. 늦게 전달된 대시는 이벤트 시각으로 박자를 판정하고 현재 시뮬레이션 위치에서 전체 거리만큼 진행한다. 입력 회귀 테스트에 세 경우를 추가했다.

NORMAL 보이싱에 반응 여유 180ms와 초당 360 CSS px 이동 예산을 넣고 다음 PHASE 빔까지의 준비 거리도 반영했다. 390×844에서 예산 초과 전환은 LOST SIGNAL 9→0, SYNAPTIC ERROR 20→0이다. 조정 후 가장 짧은 추가 여유는 각각 54ms, 39ms다. 01의 임팩트와 마지막 고음구에 휴식을 주어 99→92노트, 02는 127노트를 유지했다. 이 기준은 사람의 반응 측정치가 아닌 설계 모델이다.
