# NULL//PULSE v3 기술 명세

## 실행과 콘텐츠

`index.html`은 타이틀 → 곡 선택·난이도·미리 듣기 → 3박 카운트다운 → 플레이 → 결과를 연결한다. 섹션 연습은 그 섹션 3박 전에 재생을 시작하고 해당 섹션에서만 판정한다. `preview.html`은 같은 Conductor, StageRun, Canvas 렌더러, 터치 입력을 사용한다. 프리뷰에는 파형 탐색과 메트로놈, 타이밍 및 디코드 진단을 제공한다.

`src/tracks/registry.js`의 `playable` 항목만 곡 선택에 노출된다(13곡 체계는 아래 "13곡 제작 인프라"). 곡을 추가하는 절차는 [TRACK_PRODUCTION_STANDARD](TRACK_PRODUCTION_STANDARD.md)를 따른다. 트랙 번들은 `tempo`, `audio`(URL, 파일 리드인, 기준 어택), `sample`(시간, 길이), `sections`, `difficulties`(ID, 레벨, 설명, 컴파일된 채보), `clearAt`, `endAt`을 제공한다. `presentation.draw`는 곡별 포스터 구성(MID 레이어)을 그리는 선택 훅이며 장면 상태 `st`와 그릴 섹션 `sec`를 받는다. `scheme`, `transitions`, `furniture`, `ownsText`로 바탕 전환과 섹션 마스크 전환을 선언한다. 채보 좌표와 충돌 판정은 이 훅의 Canvas 변환과 독립적이다. 레이어, 색 문법, 모티프는 [비주얼 시스템](VISUAL_SYSTEM.md)을 따른다. HUD는 캔버스에 그리고 같은 값을 화면 밖 DOM에도 갱신한다. 곡마다 세 채보는 같은 악보와 음원을 공유한다. `sfxRoot(t)`는 판정 효과음의 근음 MIDI를 시각별로 돌려준다(SYNAPTIC ERROR는 49마디 전조에서 61 → 62). 결과 포스터는 `RESULT_ART[trackId]`가 있으면 곡 전용 구성을 그리고, 없으면 공통 랭크 도형을 쓴다. `preview.html?track=<id>&difficulty=<id>`는 레지스트리의 아무 `playable` 곡이나 연다.

## 시간 모델

`Conductor`는 Web Audio의 샘플 클록을 사용한다. 첫 어택을 배포 음원 메타데이터와 비교해 디코더 오프셋을 구한다. `getOutputTimestamp()`가 유효하면 출력 시간으로 보간하고, 지원되지 않으면 브라우저가 보고하는 출력 지연 또는 처리 지연을 사용한다. 설정에서 ±200 ms를 5 ms 단위로 조절할 수 있다. 양의 보정은 화면 판정을 앞당긴다. 실시간 주파수 데이터는 배경 드로잉에만 사용한다.

판정은 240 Hz 고정 스텝으로 진행한다. 프레임 또는 오디오 시간이 120 ms 이상 앞으로 벌어지거나 이미 진행한 게임 시간보다 오디오가 뚜렷하게 뒤로 이동하면 마지막으로 확정한 스텝에서 멈춘다. 백그라운드, 출력 경로 변경 알림, AudioContext 중단에도 같은 체크포인트에 멈춘다. 사용자 동작으로 재개하면 짧은 음악 구간을 먼저 재생한 뒤 체크포인트에 도달할 때 다시 판정한다. 화면 크기가 바뀌면 입력을 해제하고 정규화한 플레이어 위치를 유지한 상태로 멈춘다.

재시작과 곡 전환에서 이전 소스와 예약된 효과음을 연결 해제한다. 오디오 컨텍스트와 분석 노드는 페이지 수명 동안 재사용하며 디코드된 버퍼는 한 곡만 캐시한다. 비동기 로드·재생은 리비전으로 취소한다. 웹에서 보고되지 않는 출력 장치 전환과 실제 Bluetooth 지연은 기기에서 확인해야 한다.

## 채보와 공격

`compileChart`가 `at: [bar, step]`과 박 단위의 `warn`, `dur`을 초 단위의 `tWarn`, `tHit`, `tEnd`로 변환한다. `cue`는 작곡 데이터의 실제 음표나 임팩트, 필과 연결된다. `group`은 하나의 복합 공격을 구성하는 이벤트에 같은 값을 지정한다.

| 유형 | 공간과 움직임 |
|---|---|
| `laser` | CSS px 폭, 각도 목록, 선택적 `sweep` 회전량 |
| `block` | 아레나 폭 기준 사각형, 선택적 속도. `w`·`h`가 있으면 구역(ZONE, E2) — 아레나 폭·높이 비율의 직사각 칸 |
| `ring` | 수축하는 원호와 탈출 틈 |
| `gate` | 축을 가로지르는 벽, `gap`과 선택적 `gapEnd` 사이를 이동하는 틈 |
| `orb` | 원형 탄환, 시작·종료 반지름과 회전량으로 정의한 궤적 |

반 초 단위로 인덱싱하여 현재 판정·예고 구간의 이벤트만 조회한다. 공격 판정과 렌더링은 동일한 위치·폭·궤적을 사용한다. 화이트 예고가 붉은 판정으로 바뀐다. 큰 빔과 복합 공격은 판정 시각에 대시로 가로지를 수 있으며, 걸어서 우회하는 경로도 유지한다.

## 입력 (src/engine/controls.js)

| 동작 | 조건 | 결과 |
|---|---|---|
| 상대 드래그 | 첫 손가락 이동 | 손가락 이동량 × 1.25 만큼 목표가 이동, 걷기 속도 580 px/s 상한 |
| 더블탭 대시 | 두 탭 모두 200 ms 이하·10 px 이하 이동, 간격 285 ms 이하, 두 탭 거리 36 px 이하 | **두 번째 탭의 위치**를 향해 대시. 두 번째 손가락(드래그 중)의 더블탭도 허용 |
| 플릭 대시 | 82 ms 창에서 8–95 ms, 36 px 이상, 1.35 px/ms 이상, 직진도 0.9 이상 | 플릭 방향으로 대시. 느린 드래그는 플릭이 아니다 |
| 충전 중 대시 | 쿨다운 1박 이내 | `denied` 이벤트(0.12 s 간격 1회): HUD `CHARGING nn%`, 낮은 삼각파 효과음. 위치는 변하지 않고 드래그 걷기가 계속된다 |

대시 거리는 아레나 폭에 비례한 속도 `clamp(w × 2.05, 570, 880)` px/s로 0.38박(최대 0.16 s) 이동한다. 대시가 끝나면 손가락이 아직 눌려 있으면 그 자리에서 상대 드래그가 이어지고, 떼어져 있으면 멈춘다. 모든 입력 콜백은 이벤트의 `timeStamp`를 받고 `inputTime(stamp) = audibleTime − clamp(now − stamp, 0, 100 ms)`로 오디오 시계 위의 실제 입력 시각에 판정한다(게임·프리뷰 공통).

## PULSE SYNC (src/engine/pulse-sync.js)

| 노트 | 연결 | 판정 |
|---|---|---|
| SYNC NODE | 피아노 멜로디 음 | 반지름 14 px 원의 **경계로 들어가는 순간**(시뮬레이션 스텝 내부 보간)과 음표 시각의 차 |
| SIGNAL CHAIN | 아르페지오 연속음 | NODE와 같은 진입 판정. 직전 링크를 맞힌 뒤 맞히면 `LINK`(독립 판정, 앞 링크 MISS가 뒤 링크를 막지 않음) |
| PHASE BREAK | 강한 킥/스네어 빔 | 대시 시작 시각과 강세의 차. 대시가 빔의 반대편 경계를 실제로 넘어야 성립(`CROSS BEAM`) |

창은 PERFECT ±45 ms, GREAT ±85 ms, GOOD ±130 ms. 음수 오차는 EARLY, 양수는 LATE로 집계한다. 각 노트는 한 번만 판정한다. 음표 시각에 이미 원 안에 있던 플레이어는 MISS가 아니라 창 끝에서 `HELD` GOOD(EARLY)로 판정한다 — 박자에 맞춰 들어가는 것이 항상 더 좋지만 멜로디 위에 서 있는 것도 신호를 유지한다. 판정된 노트는 0.42 s 동안 `resolved(t)`로 렌더러에 남는다.

## 채보 생성 파이프라인

1. `src/tracks/<id>/stage-source.js` — 공격 채보(난이도별)와 PHASE BREAK 빔(단일 각도, sweep 0)을 컴파일한다.
2. `rhythm.js#selectNotes` — **악보에서** 어떤 음이 액션이 될지 고른다(음악적 선택). NORMAL은 정박 멜로디, HARD는 모티프의 3+3+2 당김음, EXPERT는 2스텝 간격까지. 아르페지오 마디는 CHAIN, 강세 빔은 PHASE BREAK.
3. `src/chart/rhythm-voicing.js#voiceRhythm` — 위치를 정한다. 음높이 → 높이(`pitchScale`), 마디(phrase)마다 좌우 진행 방향 전환, 음정 방향과 화면 이동 방향의 일치 비용, 7개 시험 필드(320×418 … 480×850, 가로 폰 304×390 포함)에서 최소 간격 44 px·걷기 도달 가능, 4개 기준 필드에서 공격 회피 경로.
4. `tools/build-rhythm.mjs <id>` — 7개 필드에서 기준 플레이어(`src/engine/autopilot.js`)로 실제 시뮬레이션한다. 노트를 가로막는 공격은 휴식시키고(`restBlockers`, PHASE BREAK 빔이 든 그룹은 보호), 보호 공격(임팩트·피크)과 충돌하면 노트가 비켜서며, 비켜서도 같은 충돌이 반복되면 그 공격을 강제 휴식한다. 결과는 `rhythm-data.js`(지문 `stageKey`)로 기록되고, 테스트가 지문이 최신인지 확인한다.

LOST SIGNAL 결과: NORMAL 99노트·공격 193/204 유지, HARD 135노트·105/113, EXPERT 170노트·152/171. 음높이 윤곽 일치(3도 이상 음정) 88% / 90% / 84%.

### TRACK 02에서 추가한 규칙

- **곡별 렌더러:** `tools/render-track.mjs <id>`가 `RENDERERS[id]`(SYNAPTIC ERROR → `tools/render-synaptic-error.mjs`)로 분기한다. LOST SIGNAL 렌더러는 그대로라 PCM 해시가 바뀌지 않는다. 공용 출력은 `tools/dsp/output.mjs#writeTrackOutputs`(WAV → MP3 → `audio-meta.js`), D&B 음원은 `tools/dsp/dnb.mjs`.
- **보이싱 힌트:** 음높이가 없는 드럼 체인 노트는 보이싱 전용 `pitch`(킥 66, 스네어 82)로 높이를 정한다. `midi`가 있으면 `midi`가 우선한다. 곡은 `VOICING = { center, pitchScale, keep }`로 높이 중심·배율·보호할 공격을 정한다.
- **임팩트 아래 노트 금지:** 임팩트 위험의 반 박 전부터 끝 + 0.1 s까지는 리듬 노트를 고르지 않는다(SYNAPTIC ERROR `rhythm.js`). 보호된 임팩트와 노트가 충돌하지 않게 하는 선택 단계의 규칙이다.
- **링 방향 전환:** 연속한 드롭 스네어 링은 같은 틈 각도를 쓰지 않는다(테스트).

## 기록

SYNC RATE = 0.60 × 정확도 + 0.30 × 생존(남은 체력 비율 × 진행률) + 0.10 × 고급 동작(PHASE BREAK 성공 + 그레이즈 0.25). 정확도는 노트별 가중치 PERFECT 1, GREAT 0.8, GOOD 0.5, MISS 0의 평균이다. 점수는 SYNC RATE × 1,000,000. 랭크는 S ≥ 95%·노히트, A ≥ 85%, B ≥ 70%, C 나머지 클리어, F 실패. 콤보는 노트 판정으로만 오르고 MISS 또는 피격에 끊긴다.

체력은 4개다. 정식 기록 키는 `nullpulse.stage.v3.best.<trackId>.<difficultyId>`이며 `mode: 'stage'` 결과만 기록한다(연습·튜토리얼·프리뷰 제외). v2 채점 기록 `nullpulse.stage.best.<trackId>.<difficultyId>`는 읽기 전용으로 보존해 곡 선택에 "v2 기록 보존"으로 표시하며 덮어쓰거나 v3 점수와 비교하지 않는다.

## 라이브러리, 미리 듣기, 탐색 (Phase IV)

- **선반** (`src/app/library.js`): 선택의 기준은 scroll-snap 선반 가운데 앨범 하나. 스크롤 중에는 `onFocus`(텍스트·테마), 멈추면(`scrollend` 또는 160 ms) `onCommit`(번들 로드·미리 듣기). 키·탭·INDEX 이동은 목표로 조향하며 지나치는 앨범을 선택하지 않는다. 선택 ±2 밖의 앨범은 캔버스 백킹 스토어를 해제하고, `PosterStage`의 ResizeObserver는 해제된 캔버스를 다시 측정하지 않는다. 번호 줄은 자체 가로 스크롤.
- **곡 목록** (`library-model.js`): 레지스트리의 `status: 'playable'`만 선반에, 나머지는 IN PRODUCTION(로드 불가). 길이 = 마디 × 4 × 60 / BPM을 테스트로 고정.
- **미리 듣기** (`src/app/preview.js`): 17마디부터 온마디 창을 반복, 앨범 교차 페이드 0.42 s, 음성은 예약된 시각에 정지·연결 해제. `GameAudio`의 디코드 캐시(최근 사용 순, 추정 PCM 메모리 예산 160 MB · 저사양 72 MB · 최대 3곡, 가장 최근 곡은 항상 유지)를 스테이지와 공유. 사용자 제스처에서 `unlock()` 뒤에만 시작하고, 라이브러리를 떠나거나 숨겨지면 정지.
- **저장 키**: `nullpulse.v4.library` {track, difficulty}(마지막 선택), `nullpulse.v4.visited`(타이틀 강도), `nullpulse.v4.guideRuns`(조작 안내 3회). 설정에 `preview`. 기록 `nullpulse.stage.v3.best.*`에는 스테이지 결과일 때만 `accuracy`·`maxCombo`·`noHit`를 항목별 최고값으로 더한다(없던 항목은 만들지 않음).
- **뒤로 가기**: 타이틀 밖에서는 `history` 가드 항목 하나(`{np: 'guard'}`)를 유지한다. `popstate` = 열린 대화상자 닫기 → 플레이 중이면 일시정지 → 일시정지·결과면 라이브러리 → 라이브러리면 타이틀. 타이틀로 갈 때 가드를 스스로 되돌린다(`trimming`).
- **HUD 정확도**: 플레이 중 `ACC`는 판정된 노트 기준 `earned / judged`(첫 판정 전 —). 결과·기록의 정확도는 위 "기록"의 정의 그대로.

### 박자표와 구역 (Phase VII — E1·E2)

- **박자표(E1)**: `new TempoMap({ bpm, meters: [{ bar, beats }] })`. 박은 항상 4분음표이고 7/8 = 3.5박(14스텝), 5/8 = 2.5박(10스텝). `barStartBeat`·`beatsInBar`·`stepsInBar`·`posToStep`·`beatToPos`·`totalBeats`. 컴파일된 이벤트는 절대 스텝 `pos`를 가지며 검증기는 이것으로 악보와 맞춘다. 마디 안의 스텝 범위는 그 마디의 길이로 검사한다. HUD는 홀수 박자 마디에 `7/8`·`5/8`을 표시하고 박 칸을 실제 길이로 그린다. 메트로놈은 4분음표마다 치고 마디 시작에 강박을 둔다. `meters`가 없으면 모든 값이 예전과 같다(기존 3곡 지문 테스트).
- **구역(E2)**: `block`의 `w`·`h`. 충돌은 축 정렬 사각 거리. `openCells`가 구역이 남기는 칸을 계산하고, 렌더러는 분할이 예고되는 동안 그 칸에 `OPEN` 표지를 그린다. 검증기는 치명 면적 75% 초과(`checkCoverage`)와 열린 칸이 44 px보다 좁은 분할(`checkZones`)을 거부한다. 큰 구역은 `checkEscape` 때문에 예고가 4–8박 필요하다. 기준 플레이어는 예고된 구역을 읽고 열린 칸으로 간다.

## 13곡 제작 인프라 (Phase VI)

- **매니페스트**: 곡마다 `src/tracks/<id>/manifest.js`의 `MANIFEST`(메타데이터만 — 음원·채보·렌더러를 import하지 않음). 필드와 검사는 `src/tracks/manifest-schema.js`(`manifestProblems`): id·번호·제목·막·상태(`concept`·`production`·`playable`)·단계(`P0`–`P4`·`done`)·BPM·마디·박(박자표 변화 시)·길이·레벨 3개·장르·조성·필요 엔진 확장·아트 방식·명세 문서·테마.
- **레지스트리**: 13개 매니페스트를 앨범 순서로 import. `playable`이면서 스키마를 통과한 곡만 `load()`(동적 `import('./<id>/track.js')`)를 받는다. 스키마가 깨진 `playable`은 `production`으로 강등(경고 출력) — 미완성 곡이 곡 선택에 나올 수 없다.
- **테마**: 01–03은 `THEMES`, 04–13은 매니페스트 안. `themeOf()`는 ID·테마 객체·레지스트리 항목을 모두 받는다. `validateTheme`은 무채색 강조색(채도 < 0.1)을 위험색 색상 검사에서 제외하고, `distinctThemes()`가 같은 바탕의 두 곡 강조색이 20° 이상 떨어졌는지 본다.
- **아트 플러그인**: 매니페스트 `art: 'module'`인 곡은 `src/tracks/<id>/art.js`의 `ART = { album, backdrop?, result? }`를 내고, 시작 시 `loadTrackArt()`가 공용 그림 표(`ALBUM_ART`·`LIBRARY_BACKDROP`·`RESULT_ART`)에 설치한다. 실패한 곡은 공용 기본 그림으로 남고 메뉴를 막지 않는다.
- **제작 게이트**: `tools/track-gate.mjs` — P0 음원·메타, P1 엔진 확장(`src/engine/extensions.js`)·번들, P2 연출·테마·그림, P3 세 채보(레벨·동기·예고·독립성·노트 수), P4 상태·레지스트리·문서·테스트. `playable` 곡이 하나라도 실패하면 종료 코드 1. `npm run tracks:status`, `npm run track:gate -- <id>`, `npm run validate:all`.
- **라이브러리 모델**: `sortTracks`(앨범·BPM·길이·제목·레벨), `filterTracks`(상태·막·BPM·레벨·바탕·검색어), `byAct`, `rosterLines`(타이틀 포스터의 곡 목록 — 플레이 가능 3곡 이하는 이름, 그 이상과 제작 중 목록은 범위와 곡 수). 화면에는 아직 정렬·필터 UI가 없다(곡 수가 늘면 추가).
- **렌더러**: `tools/render-track.mjs <id>`는 `tools/render-<id>.mjs`가 있으면 그것을 실행한다.
- **QA 플래그**: `index.html?autopilot` — 기준 플레이어가 실제 앱의 스테이지·연습을 조작한다. 기록하지 않으며 결과 화면에 그 사실을 표시한다. 플래그가 없으면 모듈을 불러오지 않는다.

## 튜토리얼과 보정 (src/app/training.js)

여섯 단계(드래그 → 더블탭 조준 → 플릭 조준 → SYNC NODE → PHASE BREAK → SIGNAL CHAIN)는 각 단계의 **실제 성공**(목표 영역 도달, 표적 방향 ±30° 대시, 노트 1개 이상 GOOD 이상, LINK 1개 이상)을 확인한 뒤에만 다음으로 넘어간다. 실패하면 같은 단계를 다시 시작한다. 건너뛰기와 다시 보기를 유지한다.

보정은 메트로놈 16박에 맞춘 탭의 **오디오 기준 오차**(이벤트 타임스탬프 → audibleTime)를 측정한다. 측정값에는 이미 현재 오프셋이 반영되어 있으므로 권장값 = 현재값 − 중앙값(5 ms 단위, ±200 ms)이며, 두 번 적용되지 않는다. 탭 편차(표준편차)를 함께 보여 주고 값이 같으면 적용 버튼을 숨긴다. 보정·연습 결과는 기록에 쓰지 않는다. 설정의 "탭으로 측정하기"는 곡이 로드된 라이브러리에서 같은 보정을 시작한다. 부호: 판정이 LATE로 치우치면(늦게 들림, Bluetooth) 값을 낮추고, EARLY면 높인다.

## 검증

`npm test`로 음원 해시와 디코딩, 작곡 구조, 채보 큐, 고정 스텝 판정과 체크포인트 복구, 기록 분리·v2 보존, 재시작, PULSE SYNC 판정 창·HELD·LINK·PHASE BREAK 방향, 더블탭/플릭/느린 드래그 구분, 튜토리얼 통과 조건, 보정 부호를 검사한다. 리듬 채보는 생성 데이터 최신성, 모든 액션이 악보의 실제 음인지, 7개 필드의 간격·도달성, 윤곽 일치, 7개 필드 전부에서 노히트 전 PERFECT 경로, +70 ms 늦은 플레이어의 MISS 0, 난이도 사다리를 검사한다. `tools/frames.html`은 같은 기준 플레이어로 임의 시각의 실제 프레임을 그린다. `npm run validate [-- <trackId>] [NORMAL|HARD|EXPERT]`는 세 채보의 큐와 예고 시간, 11개 크기(가로 폰은 아레나 상한을 적용한 234×300) 및 2개 이동 속도에서 무대시 생존 경로를 근사하고 복합 공격의 위치별 탈출 예산을 확인한다. 두 곡 모두 66개 검사 통과. 그리드 탐색은 이동 경로의 근사 검사다. iPhone 실기기의 입력 감각, 잠금 복귀, Bluetooth 지연, 장시간 프레임은 별도로 측정한다.
