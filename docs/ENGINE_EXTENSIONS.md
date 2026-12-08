# NULL//PULSE — 공통 엔진 확장 명세 (E1–E8)

> TRACK 04–13의 신규 기믹이 필요로 하는 **공통 엔진** 변경을, 구현하기 전에 인터페이스와 변경 범위로 먼저 고정한다([PARALLEL_DEVELOPMENT](PARALLEL_DEVELOPMENT.md) §4 RFC 절차).
> 원칙: **기존 엔진을 다시 쓰지 않는다.** 모든 확장은 (1) 옵트인 필드라서 기존 곡의 데이터·결과를 바꾸지 않고, (2) 판정 창(`WINDOWS` PERFECT 45 / GREAT 85 / GOOD 130 ms), 가중치, HOLD 보너스, 점수·랭크 공식을 바꾸지 않으며, (3) 기존 3곡의 회귀 테스트(`npm test`, `npm run validate:all`)를 통과해야 병합한다.
> 상태: **E1·E2는 구현됨**(Phase VII, 엔진 브랜치 `claude/engine-e1-e2-6rrigm`). **E3·E8은 구현됨**(Phase VIII, TRACK 05 FALSE MEMORY — 아래 각 절의 "구현 기록"). E4–E7은 아직 **명세(RFC)** 이며, 각 항목은 그것을 처음 쓰는 곡의 P1 단계에서 구현한다.

## 0. 현재 엔진이 이미 제공하는 것 (확장 없이 쓸 수 있음)

| 영역 | 기능 | 위치 |
|---|---|---|
| 템포 | 여러 BPM 구간(`changes`), 박↔초 변환 | `src/engine/tempo-map.js` |
| 위험 | laser(`angles`, `sweep`, `slide`), block(`size`, `move`), ring(수축·틈 `gap/half`), gate(`axis`, `gap→gapEnd`, `depth`), orb(`angle→turn`, `r0→r1`) | `src/chart/schema.js`, `geometry.js` |
| 잔상 | `echo {count, beats, decay, dx, dy}` — 컴파일 시 복제(AFTERIMAGE) | `compileChart` |
| 리듬 | node, chain(`echo`, `ghost`), hold, phase | `src/engine/pulse-sync.js` |
| 연출 | text, space, pulse, clear 이벤트, 곡별 `presentation.js`, 곡별 렌더러 | `src/tracks/<id>/presentation.js` |
| 검증 | `cue` ↔ 악보 동기, 예고 최소 시간, 탈출 가능성(`checkEscape`), 도달성, 밀도, 기준 플레이어 | `src/chart/validate.js`, `src/engine/autopilot.js`, `tools/validate-chart.mjs` |
| 그룹 | `group` 공유로 복합 공격 1회 집계 | schema |

곡별 명세(`docs/tracks/NN-<id>.md`)는 기믹마다 **"기존 엔진"** 과 **"확장 E#"** 을 구분해 적는다. 확장 없이 기존 기능 조합으로 표현할 수 있으면 반드시 그쪽을 택한다.

## 1. 확장 목록 요약

| ID | 이름 | 종류 | 처음 쓰는 곡 | 이후 사용 | 바뀌는 파일 (예상) | 위험도 |
|---|---|---|---|---|---|---|
| E1 | METER MAP — 박자표 변화 (**구현됨**) | 템포 | 04 | 12 | `tempo-map.js`, `schema.js`(echo 마디 계산), `validate.js`, `audio.js`(메트로놈), `poster-hud.js`, `library-model.js` | 중 |
| E2 | ZONE — 직사각 구역 위험 (**구현됨**) | 위험 타입 | 04 | 12 | `schema.js`, `geometry.js`, `arena-renderer.js`, `validate.js`, `autopilot.js`, `validate-chart.mjs` | 낮음 |
| E3 | CHART MACROS — 컴파일 시 변형 (**구현됨**) | 채보 도구 | 05 | 08, 10, 12, 13 | 신규 `src/chart/macros.js`(순수 함수) | 낮음 |
| E4 | FORCE FIELD — 플레이어 표류 | 이동 | 06 | 12 | `stage.js`(step 한 줄 추가), `validate.js`, `autopilot.js` | **높음** |
| E5 | FRAME — 아레나 경계 애니메이션 | 공간 | 07 | 11, 12 | `stage.js`(rect 갱신), `geometry.js`, `arena-renderer.js`, `validate.js` | 높음 |
| E6 | PRECISION — 노트별 반경·정지 | 리듬 | 09 | 12, 13 | `pulse-sync.js`(반경 필드), 신규 still 판정, 렌더러 | 중 |
| E7 | RECALL — 런타임 기억 노드 | 리듬/연출 | 05(선택) | 13 | `pulse-sync.js` 또는 연출 전용 | 중 |
| E8 | EXTERNAL AUDIO — 외부 음원 (**구현됨**) | 템포/오디오 | 05 | 외부 음원을 쓰는 모든 곡 | 신규 `anchor-tempo-map.js`, `audio-loader.js`(`playbackGainDb`), `scoring.js`(기록 채보 버전), `track-gate.mjs`(analysis.js), `tools/audio-intel/` | 중 |

위험도는 기존 곡의 동작을 깨뜨릴 가능성과 공정성 검증의 난도를 합친 것이다. 높음인 항목은 단독 PR, 회귀 테스트 + 기준 플레이어 + 곡 1개의 전체 플레이로 검수한다.

---

## E1. METER MAP — 박자표 변화

**필요**: 04 ZERO DIVISION의 DIVISION 구간(7/8 + 5/8 교대), 12 NULL//PULSE의 04 인용.

**현재 제약**: `TempoMap.posToBeat(bar, step)`는 `beatsPerBar` 하나를 가정한다. `compileChart`의 echo 복제도 `Math.floor(b / 4)`로 마디를 계산한다. 메트로놈(`GameAudio.metronome`)과 HUD 마디 표시(`describe`)도 고정 박자다.

**인터페이스**:
```js
new TempoMap({ bpm: 180, meters: [{ bar: 41, beats: 3.5 }, { bar: 42, beats: 2.5 }, …, { bar: 57, beats: 4 }] })
tm.barStartBeat(bar)   // 신규. 마디 시작 박 (meters 누적)
tm.beatsInBar(bar)     // 신규
tm.posToBeat(bar, step) // = barStartBeat(bar) + step / stepsPerBeat (step 범위 검사는 beatsInBar 기준)
tm.beatToPos(beat)     // 신규. {bar, step} — echo 복제가 이걸로 마디를 다시 계산
tm.totalBeats(bars)    // 신규. 레지스트리 길이 검사용
```
- `meters`가 없으면 모든 함수가 지금과 **같은 값**을 낸다(기존 3곡의 compiled chart 해시가 바뀌지 않음을 테스트로 고정).
- 박 단위는 그대로 4분음표. 7/8 = 3.5박. 16분 스텝 그리드는 유지한다.
- `schema.validateEvent`의 `step < 16` 검사 → `step < beatsInBar*4`(검사에 tempo가 필요하므로 `compileChart`에서 검사).

**검수**: 기존 3곡 compiled chart의 `beat/tHit/tWarn/tEnd` 전체가 비트 단위로 동일. `meters` 곡에서 echo 복제 위치 = `beatToPos` 왕복. 메트로놈 강박이 마디 시작에 정확히 나옴.

**구현 기록 (Phase VII)** — 상태: 구현됨, `src/engine/extensions.js`에 등록.

| 파일 | 변경 |
|---|---|
| `src/engine/tempo-map.js` | `meters` 옵션, `meterAt`, `barStartBeat`, `beatsInBar`, `stepsInBar`, `posToStep`(곡 처음부터의 절대 16분 스텝 = 악보의 `pos`), `beatToPos`, `totalBeats`, `downbeats`, `hasMeters`. `describe()`가 `beats`(그 마디의 길이)를 함께 낸다. `meters`가 없으면 모든 함수가 예전 식을 그대로 쓴다. 박자표 항목은 정수 마디·양수·스텝 단위(7/8 = 14스텝)여야 하고 중복 마디는 거부한다 |
| `src/chart/schema.js` | `validateEvent(e, i, stepsInBar = 16)` — 스텝 범위는 `compileChart`가 마디 길이로 넘긴다. 컴파일된 이벤트에 `pos`(절대 스텝)를 붙인다. echo 복제는 `tempo.beatToPos`로 마디를 다시 계산한다 |
| `src/chart/validate.js` | `posOf = e.pos ?? (bar−1)×16 + step` — 악보 `pos`와 같은 축. 4/4에서는 값이 같다 |
| `src/app/audio.js` | `metronomeClicks(tempo, bars)`: 4분음표마다 한 번, 마디 시작마다 강박. 7/8 마디는 0·1·2·3박에 치고, 다음 강박은 반 박 뒤에 온다 |
| `src/render/poster-hud.js` | 홀수 박자 마디에서 `BAR 49.2 7/8` 표기, 박 칸이 마디의 실제 길이(3.5칸·2.5칸)로 그려진다. `meterLabel` |
| `src/app/game.js` | DOM 박 칸에서 마디 밖의 칸에 `rest` 클래스 |
| `src/app/library-model.js` | `previewWindow`의 마디 길이 = 미리듣기 시작 지점 마디의 `beatsInBar` |

**RFC와 달라진 점**: (1) 검증기의 `posOf`를 박 단위가 아니라 컴파일 때 계산한 `pos`로 바꿨다 — `checkSync`가 `impact`·`last-note`를 `===`로 비교하므로, 박을 곱해 되돌리는 계산보다 정수 덧셈이 안전하다. (2) 메트로놈은 박 단위를 유지하고 마디 시작에 강박을 둔다(8분음표 클릭으로 바꾸면 기존 곡의 메트로놈이 달라진다).

**회귀 검증**: `tests/meter-map.test.mjs`가 main `b906ca6`(E1 이전)에서 뽑은 기존 3곡 × 3난이도 compiled chart(`id/at/beat/tHit/tWarn/tEnd/x/y/type/echoOriginPos`)와 리듬 노트(`at/warnAt/endAt/x/y`)의 지문을 고정하고, 기준 플레이어가 9개 채보 모두 무피격·전 PERFECT·1,000,000점인지 확인한다. 기준 플레이어 결과 전체(JSON)도 변경 전후 동일함을 수동으로 비교했다.

## E2. ZONE — 직사각 구역 위험

**필요**: 04의 재귀 분할(아레나를 1/2 → 1/4 → 1/8로 나눈 칸이 위험해짐), 12의 인용.

**현재로 가능한 것**: `block`은 정사각형(`size` = 아레나 폭 비율)이다. 직사각 칸은 블록 여러 개로 덮을 수 있지만 경계가 겹치고 예고 그래픽이 칸 모양이 아니다.

**인터페이스**: 새 위험 타입을 추가하지 않고 `block`에 옵트인 필드를 더한다.
```js
{ type: 'block', x, y, w: 0.5, h: 0.25, … }   // w, h: 아레나 폭·높이 비율. 있으면 size 대신 사용
```
- `w`·`h`가 없으면 지금 그대로(`size` 정사각형).
- 충돌: `hazardDistance`의 block 분기에서 반폭·반높이를 각각 사용(축 정렬 사각 거리). 회전 없음.
- 렌더: 같은 위험 패턴(핫핑크 면 + 45° 사선 + 이중 외곽선). 예고는 칸 외곽선의 점선 → 실선.
- 검증: `checkEscape`는 이미 격자 샘플링 기반이라 거리 함수만 맞으면 그대로 동작한다.

**공정성 규칙**: 한 시점에 아레나 면적의 **75%를 넘게** 덮을 수 없다(검증기 신규 검사 `maxCoverage`). 분할 공격은 반드시 남는 칸 하나를 예고 시점에 함께 표시한다.

**구현 기록 (Phase VII)** — 상태: 구현됨, `src/engine/extensions.js`에 등록.

| 파일 | 변경 |
|---|---|
| `src/chart/schema.js` | `block`의 `w`·`h`(둘 다 있거나 둘 다 없음, 0 < 값 ≤ 1). 있으면 `size`를 쓰지 않는다 |
| `src/chart/geometry.js` | `blockHalf`(반폭·반높이), `isZone`, `zoneRect`(이동 포함), `openCells(zones, t, beatSec)` — 모든 구역 경계로 아레나를 자르고, 어떤 구역도 덮지 않는 칸을 돌려준다. `hazardDistance`의 block 분기가 반폭·반높이를 따로 쓴다(정사각형은 예전과 같은 값) |
| `src/chart/validate.js` | `checkCoverage`(치명 면적의 최대 비율, 75% 초과 시 오류 — 플레이어 여유 없는 순수 기하), `checkZones`(구역 공격마다 열린 칸이 있고 그 칸의 짧은 변이 `2 × (CORE + GRAZE)` = 44 px 이상), `MAX_COVERAGE` |
| `tools/validate-chart.mjs` | 11개 아레나마다 `checkCoverage`·`checkZones`를 함께 실행하고 최대 덮임 비율과 가장 좁은 열린 칸을 출력 |
| `src/render/arena-renderer.js` | 구역은 같은 위험 패턴(핫핑크 면 + 사선 + 이중 외곽선)의 직사각형. 예고는 점선 외곽선이 예고의 70% 지점에서 실선으로 닫히고, 카운트다운 막대가 칸 안쪽 윗변을 따라 자란다. 분할 정도 표기 `÷2/÷4/÷8`. 분할이 예고되는 동안 열린 칸에 강조색 모서리 괄호와 `OPEN` 표지(위험 패턴을 쓰지 않음) |
| `src/engine/autopilot.js` | `zoneRefuge`: 예고·활성 구역이 기준 플레이어(또는 목표 노트)를 덮게 되면, 그 시점의 열린 칸 중 가장 적게 움직이는 점으로 간다. 노트를 치고 걸어 나올 시간이 있으면 노트를 먼저 친다 |

**RFC와 달라진 점과 이유**: (1) "75% 이상 금지"를 "75% 초과 금지"로 바꿨다. 4분할에서 한 칸을 남기는 공격(NORMAL의 핵심 패턴)이 정확히 75%이고, 304×390 화면에서도 남는 칸이 140×123 px로 충분히 넓기 때문이다. (2) 검증 결과, 큰 구역은 예고가 길어야 한다: `checkEscape`(어디서든 300 px/s로 탈출)에 따르면 430×760 화면에서 4분할(한 칸 남김)은 약 2초(180 BPM에서 6–8박), 2분할은 4박의 예고가 필요하다. 곡별 명세의 "예고 최소"(0.45–0.75 s)는 일반 공격의 값이고, 구역은 이 검사로 정해지는 더 긴 예고를 쓴다.

**검증**: `tests/zone.test.mjs` — 스키마, 사각 거리, 2·4·8분할의 열린 칸, 이동 구역, 덮임(한 칸 남긴 4분할 통과 / 전체 덮음 실패), 좁은 칸 거부, 2→4→8→이동 구역 시퀀스의 도달성·탈출·덮임·열린 칸(5개 화면), 기준 플레이어 무피격·전 PERFECT(3개 화면). 기존 3곡의 최대 덮임은 54%(LOST SIGNAL EXPERT, 304×390)로, 새 규칙을 모든 곡에 적용해도 통과한다.

## E3. CHART MACROS — 컴파일 시 변형

**필요**: 05의 RECALL(앞서 나온 공격을 변형해 재생), 08의 DELAY·REWIND(시간차·회문), 10의 MONUMENT(그룹 회전), 12의 재해석, 13의 ENTITY.

**핵심 결정**: 런타임이 아니라 **작성 시점의 순수 함수**로 만든다. 매크로 결과는 평범한 이벤트 배열이므로 엔진·렌더러·검증기·기준 플레이어를 바꾸지 않는다. 게임은 매크로의 존재를 모른다.

**인터페이스** (`src/chart/macros.js`, 모두 순수 함수, 입력 불변):
```js
recall(events, { from: [bar, step], to: [bar, step], shift: [bars, steps], transform })  // 구간 복사 → 이동
mirror(events, { axis: 'x' | 'y' })           // x → 1-x 등. laser 각도·ring gap·gate gap 일관 변환
reverse(events, { pivot: [bar, step] })       // 회문: pivot 기준 시간 반전 (warn·dur 재계산)
delay(events, { beats, mark: 'delay' })       // 같은 공격을 n박 뒤에 다시 (원본이 예고 역할)
rotateGroup(events, { center: [x, y], deg })  // 그룹 전체 회전 (laser angles, 좌표)
tag(events, fields)                          // presentation 전용 표식 추가 (렌더러 연출용)
```
- 모든 결과 이벤트는 원본의 `cue`를 유지하되, **시간이 바뀌면 새 위치의 악보 음과 다시 대조**된다(`checkSync`가 그대로 검사). 매크로로 만든 공격도 음악과 무관할 수 없다.
- 결과 이벤트에 `origin: { macro, sourceIndex }`를 남겨 디버그 오버레이와 검증 메시지가 원본을 가리키게 한다.
- `reverse`는 예고(`warn`)를 뒤집지 않는다. 예고는 항상 공격 앞에 온다.

**검수**: 매크로별 단위 테스트(왕복성: `mirror∘mirror = id`, `reverse∘reverse = id`), 결과가 `validateEvent` 통과, 기존 곡 데이터 불변.

**구현 기록 (Phase VIII)** — 상태: 구현됨, `src/engine/extensions.js`에 등록. 엔진·렌더러·검증기·기준 플레이어는 **바뀌지 않았다**(새 파일 하나, 기존 파일 수정 없음).

| 함수 | 구현된 규칙 |
|---|---|
| `recall` | `[from, to)` 구간 복사 → `shift: [bars, steps]` 이동. `transform(copy, original, i)`이 사본을 고치거나 대체하거나 `null`로 **빼낼** 수 있다(돌아오지 않는 기억) |
| `mirror` | `x`: x → 1−x, 각도 a → 180−a, sweep·slide·move·orb turn 부호 반전, ring gap 반사, gate는 열림이 같은 축일 때만 gap → 1−gap. 위치가 없는 이벤트(text 등)에는 위치를 만들지 않는다 |
| `reverse` | pivot 기준 시간 회문. 움직임은 끝 상태에서 거꾸로(laser 각도+sweep, slide·move 끝점, gate gap↔gapEnd, orb angle+turn·r0↔r1). **warn은 뒤집지 않는다** |
| `delay` | 같은 공격을 n박 뒤에. `mark`로 연출 표식 |
| `rotateGroup` | 좌표·각도·이동 벡터·ring gap·orb angle 회전. gate는 90° 배수만(아니면 오류) |
| `tag` / `plain` | 연출 전용 필드 추가 / 테스트용 `origin` 제거 |

**RFC와 달라진 점**: (1) `delay`·`reverse`는 `tempo`(TempoMap)를 받으면 그 박자표를 따른다. FALSE MEMORY의 2/4 마디(36)를 지나는 지연이 4/4 산술로 한 박 어긋나는 것을 막기 위해서다. 없으면 4/4(마디당 16스텝). (2) `mirror`도 `origin`을 남긴다(RFC는 recall만 명시).

**검증**: `tests/chart-macros.test.mjs` — 입력 불변·origin·cue 유지, recall 이동·변형·제거, `mirror∘mirror = id`(x·y), `reverse∘reverse = id`, 회문 위치와 warn 유지, 2/4 마디를 지나는 delay·reverse, 90°/180° 회전과 gate의 45° 거부, 매크로 결과의 컴파일과 **새 위치에서의 cue 재검사**(recall된 스네어 아래에 스네어가 없으면 checkSync가 잡는다).

## E4. FORCE FIELD — 플레이어 표류

**필요**: 06 GRAVITY WELL의 중력 우물, 12의 인용.

**현재 동작**: `StageRun.step()`은 걷기 시 목표점(`p.tx, p.ty`)으로 지수 접근, 대시 시 직선 이동, 둘 다 `rect` 안으로 clamp.

**인터페이스**: 채보의 visual 이벤트로 장을 켜고 끈다.
```js
{ at: [bar, step], type: 'field', cue: 'bass', dur: 8, x: 0.5, y: 0.5, pull: 0.22, falloff: 'flat' | 'inverse', mode: 'pull' | 'push' | 'orbit' }
```
- `step()`에 한 단계 추가: 걷기 중 위치에 `drift = pull × WALK_SPEED × dir(x,y→center)`를 더한다. **대시 중에는 장을 무시**한다(대시 = 중력 탈출 수단, 학습 가능한 규칙).
- **상한**: `pull ≤ 0.35`(표류 속도 < 걷기 속도의 35%). 플레이어는 항상 장을 이기고 원하는 곳에 갈 수 있다.
- 시작·끝은 0.5박 램프(급격한 끌림 금지). 장의 범위와 방향은 아레나에 항상 보인다(휘어진 격자).
- 결정성: 장은 시간·위치의 순수 함수. 재생·연습 구간 시작에서도 같은 결과.

**검증기 변경**: `checkEscape`와 도달성 검사에 장 벡터를 반영한다(탈출 속도 − 표류). 기준 플레이어(`autopilot.js`)도 같은 장을 받는다. 판정·점수는 바꾸지 않는다.

**위험 이유**: 이동 규칙이 바뀌는 유일한 확장이다. 모바일 터치(상대 드래그)에서 손가락 위치와 캐릭터 위치가 계속 어긋나므로, 장이 켜진 동안 HUD에 장 방향을 보여 주고 실기기 감각 검수를 따로 받는다(미수행 시 "미검증"으로 기록).

## E5. FRAME — 아레나 경계 애니메이션

**필요**: 07 CHROMATIC VEIL(무대 비율이 바뀜), 11 EVENT HORIZON(아레나가 수축), 12.

**인터페이스**:
```js
{ at: [bar, step], type: 'frame', cue: 'impact', dur: 4, inset: { l: 0.1, r: 0.1, t: 0, b: 0.2 }, ease: 'beat' }
```
- `inset`: 원래 아레나 대비 각 변이 안쪽으로 들어오는 비율. 위험 좌표(0..1)는 **원래 아레나 기준 그대로**다(프레임이 줄어도 공격 위치가 따라 움직이지 않는다 — 예측 가능).
- 경계가 플레이어 쪽으로 움직일 때 플레이어는 밀려난다(죽지 않음). 단 **경계 이동 속도 ≤ 걷기 속도의 50%**, 최소 크기 = 원래의 40% 이상.
- 이전 프레임 상태는 차트에서 결정적으로 계산(`frameAt(t)` 순수 함수). 연습 시작 지점에서도 동일.
- 렌더: 경계 밖은 바탕 톤 + 곡 연출. 경계선 자체는 위험이 아니므로 위험 패턴을 쓰지 않는다.

**검증기 변경**: 도달성·탈출 검사의 rect를 `frameAt(t)`로. 노트 배치(`voiceRhythm`)는 노트가 그 시점의 프레임 안에 있음을 검사.

## E6. PRECISION — 노트별 반경과 정지(STILL)

**필요**: 09 SILENT BLUE(작은 HOLD 반경, 움직이지 않고 머무는 구간), 12·13.

**인터페이스**:
```js
// rhythm note
{ type: 'hold', …, radius: 0.6 }            // 기본 반경 대비 배율 (0.5 ≤ radius ≤ 1)
{ type: 'still', at, dur, cue: 'piano', drift: 10 }   // dur 동안 이동 거리 ≤ drift px
```
- **판정 창은 그대로**다. 바뀌는 것은 "어디에 있어야 하는가"(공간 허용치)이지 "언제"(시간 허용치)가 아니다.
- `still`의 판정은 HOLD와 같은 등급 체계로 환산(구간 중 유지 비율 → PERFECT/GREAT/GOOD/MISS, 기존 HOLD 유지 판정 함수 재사용). 정지 중 대시는 실패.
- 모바일: 터치 상대 이동의 손떨림을 고려해 `drift` 최소값 8 px(CSS). 실기기 검수 전에는 EXPERT에서만 6 px까지 허용.

## E7. RECALL NODE — 런타임 기억

**필요**: 05(선택), 13의 REBUILD.

**아이디어**: 플레이어가 몇 마디 전에 있던 위치를 기록해 그 자리에 노드나 잔상을 놓는다("내가 지나간 길이 기억이 된다").

**결정**: 채보의 결정성(같은 차트 = 같은 판정 대상)을 깨므로 **판정 대상 노트로는 쓰지 않는다.** 연출 전용(트레일·잔상 그래픽)으로만 허용하고, 판정이 필요한 기억 노드는 E3의 `recall`(작성 시점 고정)로 만든다. 이 결정은 기록 비교와 리플레이의 공정성을 위해서다.

## E8. EXTERNAL AUDIO — 외부 음원 (Phase VIII에서 추가)

**필요**: TRACK 05부터 곡이 **이 저장소에서 작곡되지 않은 녹음**일 수 있다(사용자가 가져온 MP3). 지금까지의 생산 체계는 `score.js`(작곡) → DSP 렌더 → 측정이었고, 엔진은 일정 BPM(+구간 BPM)을 가정했다. 외부 음원에는 악보가 없고, 템포가 흔들리거나 박이 고르지 않을 수 있으며, 서명된 메타데이터(C2PA) 때문에 파일을 다시 인코딩할 수 없을 수 있다.

**핵심 결정**:
1. **악보 대신 분석.** 곡의 음악적 사실은 녹음에서 **검출**한다(`tools/audio-intel/analyze.py` → `analysis/*.json`). 검출하지 않은 것을 만들어 넣지 않는다. 곡 폴더의 `analysis.js`(어댑터)가 검출 결과를 공용 도구가 읽는 모양(`TEMPO`, `buildScore()`의 `drums/melody/arp/bass/fx/lastNote`)으로 **옮기기만** 한다. `score.js`를 흉내 낸 가짜 작곡 파일을 만들지 않는다.
2. **박 앵커 템포 맵.** `AnchorTempoMap`은 BPM 대신 **모든 박의 측정 시각**을 가진다(박 사이 선형 보간, 양 끝 밖은 첫/마지막 간격 연장). `TempoMap`의 하위 클래스라 마디·박자표(E1)·스텝 계산은 그대로 상속하고 박↔초 변환만 바꾼다. 하나의 BPM을 곡 전체에 덮어씌우지 않는다 — 분석이 앵커가 한 직선 위에 있음을 증거로 보일 때만 그 직선을 쓴다(`tempo-map.json` → `model`).
3. **원본 바이트 보존, 재생 이득.** 서명된 파일은 그대로 싣고, 최소한의 음량 보정은 디코드 후 `playbackGainDb`로 한 번 곱한다(`applyPlaybackGain`). 디코더 지연 측정(`detectOnset`)은 보정된 신호로 한다.
4. **기록의 채보 버전.** 외부 음원은 분석을 고치면 채보가 바뀔 수 있다. 기록에 `chart`(= `CHART_VERSION`의 `chart/audio/tempo`)를 찍고, 다른 채보 세대의 최고 기록은 새 채보와 비교하지 않고 `previous`로 보존한다.

**인터페이스**:
```js
new AnchorTempoMap({ anchors /* 박 k의 곡 시간(초), anchors[0] = 0 */, meters, beatsPerBar, stepsPerBeat })
  .beatToSec(b) / .secToBeat(s) / .bpm (명목 = 박 수 ÷ 시간) / .lastBeat   // 나머지는 TempoMap 그대로
applyPlaybackGain(buffer, gainDb)          // audio-loader.js — 0·없음이면 손대지 않음
AUDIO_META.source = 'external'             // + playbackGainDb, provenance, tempoModel, analysis
records.put(id, difficulty, result, records.chartTag(track)); records.stale(record, chartTag)
```

**변경 범위(공유 코드)**:

| 파일 | 변경 | 기존 곡에 대한 영향 |
|---|---|---|
| `src/engine/anchor-tempo-map.js` | 신규 | 없음(05만 사용) |
| `src/engine/audio-loader.js` | `applyPlaybackGain` 추가, `decodeTrackAudio`가 호출 | 01–04의 메타에는 `playbackGainDb`가 없어 0 → 샘플 불변(테스트로 고정) |
| `src/engine/scoring.js` (`records`) | `chartTag`·`stale`, `put`의 4번째 인자 `chart`, `previous` 보존 | 01–03은 `chartVersion`이 없어 찍지 않음 → 동작 동일. 04의 기존 기록(찍히지 않음)은 오래된 것으로 보지 않고 현재 값을 받는다. 점수·랭크·판정 공식은 그대로 |
| `src/app/game.js` | 기록 저장 시 `chartTag` 전달, 다른 채보 세대 기록 표시 | 표시 문구만 추가 |
| `src/chart/macros.js` | E3 + `tempo` 인자 | 기존 곡은 매크로를 쓰지 않음 |
| `tools/track-gate.mjs` | P0: `source: 'external'`이면 `analysis.js` 요구, 곡 길이를 앵커로 검사(명목 BPM은 ±0.1 s). P3: `buildScore`를 `score.js` 또는 `analysis.js`에서 | 작곡된 곡은 기존 검사 그대로 |
| `src/tracks/manifest-schema.js` | `EXTENSIONS`에 E8 | 없음 |
| `tools/validate-chart.mjs` | `score.js`가 없으면 `analysis.js`의 `buildScore` | 01–04는 `score.js`를 그대로 읽음 |
| `src/render/arena-renderer.js` | 선택 훅 `presentation.impact(ctx, im, age, r, st)` — true를 돌려주면 PERFECT 반전 사각형 대신 곡이 그린 표시 | 훅이 없는 01–04는 반전 그대로(TR05 P4 광과민 검수에서 추가: 인화지 위 반전은 잉크 점멸) |
| `tools/build-rhythm.mjs` | `stage-source.js`가 `FIELDS`를 내보내면 그 필드에서 기준 플레이어 검사 | 기본값 = 공용 `TEST_FIELDS` → 01–04 재생성 결과 바이트 동일(확인함) |
| `tools/frames.html`, `tools/luminance.html` | 로더가 없는 `production` 곡도 번들을 직접 불러옴(QA 전용) | 라이브러리는 여전히 `playable`만 |

**알려진 한계**: 엔진의 몇 경로는 박 길이 하나를 쓴다 — `tempo.spb(0)`: 점수의 `beatSec`(ScoreKeeper), 기준 플레이어, 렌더러의 박 펄스, 리듬 배치(`rhythm-voicing`). 박 길이가 크게 흔들리는 녹음에서는 이 값들이 곡 중간에서 어긋난다. TRACK 05는 앵커가 명목 직선에서 최대 0.005 ms 벗어나므로 영향이 없고(테스트로 고정), 실제로 흔들리는 곡을 넣을 때는 이 경로들을 `spb(beat)`로 바꾸는 것이 다음 작업이다. 메트로놈·카운트인·HUD·연습 구간·채보 컴파일은 모두 `beatToSec`/`posToSec`를 쓰므로 이미 앵커를 따른다.

**검증**: `tests/external-audio.test.mjs` — 균등 앵커 = 일정 TempoMap(박자표 포함, 1e-9 s), 흔들리는 연주(120→100 BPM + 30 ms 늦은 박)에서 앵커 정확·선형 보간·왕복·양 끝 연장·`spb(beat)`·차트 컴파일이 측정 시각에 맞음, 잘못된 앵커 거부, 재생 이득(채널별 1회, 0 dB·없음 = 불변, 디코더 지연 측정 전 적용), 게이트(외부 음원 P0 통과, 틀린 명목 BPM 실패), 05의 원본 해시·분석 해시·라이선스 미확인 표기·true peak, 템포(318박 = songSec, 2/4 마디), 어댑터(모든 이벤트가 검출 이벤트, 비검출 항목은 빈 배열, 드롭에 보컬 없음). `tests/library.test.mjs` — 기록의 채보 버전.

**작업 절차와 도구**: `tools/audio-intel/README.md`(분석 명령, 신뢰도, 수동 보정 `corrections.json`, DSP 작업 흐름과의 차이).

---

## 2. 확장 공통 규칙

1. **옵트인**: 새 필드가 없는 데이터는 지금과 같은 결과를 낸다. 회귀 테스트가 기존 3곡의 compiled chart 해시와 기준 플레이어 결과를 고정한다.
2. **판정·점수 불변**: `WINDOWS`, `WEIGHT`, `HOLD_BONUS`, `SCORING`, `RANKS`는 어떤 확장도 바꾸지 않는다.
3. **검증기 동반**: 공격 형태나 이동 규칙을 바꾸는 확장(E2, E4, E5)은 `validate.js`와 `autopilot.js` 수정이 같은 PR에 들어간다. 검증기가 모르는 기믹은 출시할 수 없다.
4. **렌더 패턴 불변**: 위험은 항상 핫핑크 면 + 45° 사선 + 이중 외곽선. 새 기믹도 "어디가 위험한가"를 색이 아니라 이 패턴으로 알려 준다.
5. **광과민**: 새 연출도 `tools/luminance.html`의 초당 3회 미만 점멸 기준을 통과한다. 모션 감소 설정 시 프레임·장의 램프는 즉시 전환 대신 페이드로 바꾼다(위치는 동일).
6. **성능**: 프레임당 추가 비용은 저사양 모드 기준 1 ms 이하(`perf` 스크립트로 측정).
7. **문서**: 구현 시 이 문서의 해당 절 상태를 "구현됨 (커밋 해시)"로 바꾸고 TECH_SPEC에 요약한다.
