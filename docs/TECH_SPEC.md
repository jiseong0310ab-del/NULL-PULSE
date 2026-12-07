# NULL//PULSE v2.0 — 기술 명세서 (Codex 후속 구현용)

> 대상: 이 저장소에서 스테이지형 리듬 액션으로의 엔진 개편을 이어받을 구현자(Codex).
> 이번 PR에서 **완성된 것**: LOST SIGNAL 음원·악보·채보, 공통 데이터 구조, 시간축 엔진 모듈, 채보 검증기, 프리뷰.
> **남은 것**: `index.html` 게임 루프에 STAGE 모드 통합(§7). 기존 무한 모드(ENDLESS)는 그대로 둔다.

---

## 0. 원칙

1. **시간의 원천은 하나:** `AudioContext.currentTime`. 프레임 수, `setInterval` 누적, `performance.now()` 누적으로 게임 시간을 만들지 않는다.
2. **오디오 스케줄링과 렌더링 분리:** 소리는 룩어헤드 스케줄러가 정확한 컨텍스트 시각에 예약하고, `requestAnimationFrame`은 시계를 **읽기만** 한다.
3. **채보는 데이터:** 곡마다 고정된 이벤트 목록. 무작위 생성 금지(같은 곡은 항상 같은 패턴).
4. **보이는 것 = 판정하는 것:** 그리기, 충돌, 오프라인 검증이 `src/chart/geometry.js` 하나를 공유한다.
5. **정적 호스팅:** 빌드 단계 없이 ES 모듈로 동작(GitHub Pages 등). 개발 도구만 Node/Python 사용.

## 1. 디렉터리

```
index.html                     기존 게임(ENDLESS). 이번 PR에서 변경 없음
preview.html                   TRACK 01 오디오 + 채보 프리뷰 / 연습 모드
assets/audio/lost-signal.mp3   렌더 결과(커밋됨, 2.2 MB, 192 kbps)
src/
  engine/
    tempo-map.js               박 ↔ 초 변환 (템포 변경 지원)
    conductor.js               Conductor(오디오 시계) + AudioScheduler(룩어헤드)
    audio-loader.js            fetch/decode + 디코더 지연 측정
    sync-onset.js              어택 검출기 (렌더러와 런타임이 공유)
    scoring.js                 그레이즈/대시/저스트/콤보/무결성/랭크/기록
  chart/
    schema.js                  채보 포맷, compileChart()
    geometry.js                arenaRect(), 해저드 거리 함수, CORE/GRAZE
    validate.js                싱크/예고/생존 경로/탈출 가능성/밀도 검사
  render/
    arena-renderer.js          좌표 공간, 키네틱 타이포, 해저드, 플레이어, HUD
  tracks/
    registry.js                4곡 로드맵 (TRACK 01만 playable)
    lost-signal/
      score.js                 작곡 데이터 (원본)
      chart.js                 채보 (원본)
      audio-meta.js            렌더러가 생성 — 손으로 수정 금지
      track.js                 위 셋을 묶은 TRACK 번들
tools/
  render-track.mjs             악보 → WAV(build/) → MP3 + audio-meta.js
  dsp/                         합성기·이펙트 (순수 JS, 결정적)
  validate-chart.mjs           채보 검증 리포트
  analyze-audio.py             (선택) 음량/대역/클릭 분석, 스펙트로그램
tests/                         node --test
docs/                          이 문서, 작곡 기록, 로드맵
```

## 2. 시간 모델

### 2.1 용어

| 이름 | 정의 |
|---|---|
| song time `t` | 1마디 1박 = 0초. 채보·판정·연출의 공통 축 |
| file time | MP3 안의 위치. `file = leadInSec + decoderOffsetSec + t` |
| `leadInSec` | 파일 앞 무음(0.5 s). 코덱 프라이밍 흡수 + 기준 어택 위치 고정 |
| `decoderOffsetSec` | 브라우저 디코더가 남긴 지연. 로드시 측정(§2.3) |
| 출력 지연 | 스피커에서 실제로 들리는 시점의 지연. `getOutputTimestamp()` → 없으면 `outputLatency`/`baseLatency` |
| `userOffsetSec` | 사용자 보정(±200 ms, `localStorage['nullpulse.v2.offsetMs']`) |

### 2.2 Conductor API (`src/engine/conductor.js`)

```js
const c = new Conductor({ ctx, buffer, leadInSec, songSec, decoderOffsetSec, userOffsetSec });
await c.play(fromSongSec)   // 음수 허용(카운트인): 소스 시작을 늦춰서 처리
c.pause(); await c.resume(); await c.seek(sec); c.stop();
c.songTime()                // 스케줄러 시계 = from + (ctx.currentTime − when0)
c.audibleTime()             // 화면/판정 시계 = 실제로 들리는 위치 + userOffset (단조 증가 보정)
c.songToContextTime(t)      // 박에 맞춰 효과음을 예약할 때
c.onended / c.oninterrupt   // 곡 종료, iOS 인터럽트(전화 등)
```

- 재생: `AudioBufferSourceNode.start(when0, fileOffset)` 1회. 일시정지는 소스를 멈추고 위치를 저장, 재개는 새 소스를 같은 파일 위치에서 시작한다(소스 노드는 재사용 불가).
- 백그라운드: `visibilitychange(hidden)`·`pagehide`에서 `pause()`. 복귀 시 자동 재개하지 않고 사용자 탭으로 `resume()`(iOS 제스처 요구 + 플레이어 준비).
- `ctx.state`가 `running`이 아니게 되면(iOS `interrupted`) `oninterrupt` 호출 후 일시정지 상태로 전환.

### 2.3 디코더 지연 보정

1. 렌더러가 WAV에서 `detectOnset()`으로 1마디 첫 피아노 어택 위치를 찾아 `audio-meta.js`의 `syncOnsetSec`(0.501451)로 저장.
2. 런타임이 디코드된 `AudioBuffer`에 **같은 함수**를 실행 → `decoderOffsetSec = measured − syncOnsetSec`.
3. |offset| > 150 ms이거나 검출 실패면 0으로 두고 `suspicious=true`(UI에 UNVERIFIED 표시).

검출기: 바닥값(2e−4) 위 첫 샘플 → 이후 300 ms 창의 최대값 × 30%에 처음 도달하는 샘플. MP3 프리에코는 이 문턱보다 훨씬 작다.

### 2.4 프레임 루프 규칙

```js
function frame() {
  const t = conductor.audibleTime();
  simulate(t);        // 고정 1/240 s 서브스텝으로 simT → t 따라잡기 (터널링 방지)
  renderer.draw(t, state);
  requestAnimationFrame(frame);
}
```

- `t − simT > 0.2 s`(긴 정지)면 시뮬레이션을 건너뛰고 `simT = t`. 멈춘 프레임 때문에 피격되는 일이 없게 한다(기존 `index.html`의 원칙 유지).
- 해저드 활성 여부는 항상 `t`와 `tWarn / tHit / tEnd` 비교로 결정한다. "생성 시점"이라는 상태를 두지 않는다 → 시킹·재개가 자유롭다.

### 2.5 iOS Safari 체크리스트

- `AudioContext` 생성 후 **제스처 핸들러 안에서 동기적으로** `ctx.resume()` 호출.
- `navigator.audioSession.type = 'playback'`(지원 시) — 무음 스위치에 음악이 묻히지 않게.
- `decodeAudioData`는 콜백형 폴백 포함(`audio-loader.js`).
- 디코드 결과는 Float32 × 2ch × 컨텍스트 샘플레이트: 93 s @48 kHz ≈ 36 MB. 곡 전환 시 이전 버퍼 참조를 끊는다.
- `webkitAudioContext` 폴백 포함.

## 3. 데이터 포맷

### 3.1 score.js (작곡 원본)

단위는 **16분음표 스텝**(마디당 16). `pos`는 곡 시작부터의 스텝, `len`은 길이. 멜로디는 `"F5.0.3.84"`(음.스텝.길이.벨로시티%) 토큰으로 마디별 기록. `buildScore()`가 파트별 이벤트 배열을 반환한다:
`melody, piano, lead, pad, bass, arp, drums{kick,snare,clap,hat,open,crash,tom,rim,click}, fx{risers,reverse,impacts,stutters,dropouts,beeps,blips,glitchHits,static}, automation, sidechain, chords, sections`.

### 3.2 audio-meta.js (생성물)

```js
{ id, file:'assets/audio/lost-signal.mp3', sampleRate:44100, leadInSec:0.5, songSec:88.615385,
  fileSec, syncOnsetSec, pcmSha256_16, mp3Sha256_16, mp3Bytes, sections:[{id,name,fromBar,toBar,start,end}] }
```
`tests/audio.test.mjs`가 MP3와 메타의 크기·해시 일치를 검사한다. MP3만 바꾸고 메타를 안 바꾸면 테스트가 실패한다.

### 3.3 채보 이벤트 (작성 포맷)

| 필드 | 형식 | 설명 |
|---|---|---|
| `at` | `[bar, step]` | 박자(마디) + 세부 박자(16분, 소수 허용: 12.5 = 32분) |
| `type` | `laser`·`block`·`ring` (해저드) / `text`·`space`·`pulse`·`clear` (연출) | 공격 종류 |
| `cue` | `kick`·`snare`·`roll`·`tom`·`arp`·`piano`·`bass`·`impact`·`stutter`·`last-note`·`accent`·`none` | 따라가는 음악 요소. 검증 대상 |
| `warn` | 박 | 예고 시간 (해저드 필수) |
| `dur` | 박 | 지속(판정 활성) 시간 |
| `x, y` | 0..1 | 위치(아레나 정규화 좌표) |
| `angles` | 도 배열 | 레이저 각도(0 수평, 90 수직, 45 ↘) |
| `width` | px | 레이저 두께 |
| `size` | 0..1 | 블록 한 변 / 아레나 너비 |
| `move` | `{dx, dy}` | 블록 이동 속도(아레나 단위/박), 예고 시작부터 이동 |
| `r0, gap, half` | | 링 시작 반지름(대각선 비율), 틈 방향/반각(도) |
| `group` | 문자열 | 복합 공격 묶음 (탈출 검사 단위) |
| `text, style, mode, strength` | | 연출 파라미터 |

`compileChart(events, tempo)`가 기본값을 채우고 `id, beat, tHit, tWarn, tEnd, hazard`를 붙여 시간순으로 정렬한다. 잘못된 위치·타입·cue는 예외.

### 3.4 TRACK 번들 (`tracks/<id>/track.js`)

```js
TRACK = { id, no, title, bpm, bars, key, genre, mood, space,
  difficulty:{ label, level, minWarnBeats, minWarnSec },
  audio:{ ...AUDIO_META, url }, tempo:TempoMap, sections:[{..., start, end}],
  chart:[compiled events], clearAt, endAt }
```

`registry.js`의 각 항목은 곡 선택 화면에 필요한 메타와 `load()`(동적 import)를 가진다. `status: 'concept'`인 곡은 잠금 카드로만 표시한다.

## 4. 해저드 판정

- 아레나: `arenaRect(W,H)` = 기존 `index.html`의 `bounds()`와 동일(좌우 12 px, 위 min(78, H·0.25), 아래 65 px). 정규화 좌표는 이 사각형 기준.
- 플레이어: 코어 반경 `CORE = 7`, 그레이즈 띠 `GRAZE = 15` (기존 값 유지).
- `hazardDistance(e, rect, x, y, t, beatSec)` ≤ `CORE` → 피격, ≤ `CORE + GRAZE` → 그레이즈.
- 레이저는 아레나 전체를 가로지르는 무한 직선, 블록은 정사각형(그림은 체커, 판정은 사각형 전체), 링은 기존 수축 링(틈 포함).
- 예고 연출: 점선 → 마지막 1박에 실선 + 실제 두께 가이드. 블록은 점선 외곽 + 카운트다운 바. 활성 = #FF1E56 채움.

## 5. 게임 시스템 명세

### 5.1 흐름

```
TITLE ─▶ SONG SELECT ─▶ LOAD(decode) ─▶ READY(탭) ─▶ COUNT-IN(1마디) ─▶ PLAY
                                                         │ 백그라운드/일시정지 ─▶ PAUSED ─▶ 탭 재개
PLAY ─▶ (무결성 0) SIGNAL LOST(실패) ─▶ RESULT ─▶ RETRY / SELECT
PLAY ─▶ (clearAt 도달) STAGE CLEAR 연출 ─▶ RESULT(랭크, 최고 기록) ─▶ RETRY / NEXT TRACK / SELECT
```

- 기존 ENDLESS 모드는 타이틀에서 별도 항목으로 유지(기존 `nullpulse.best` 키 그대로).
- 곡 선택 카드: 번호, 제목, BPM, 길이, 난이도, 최고 점수/랭크, 진행률(최대 도달 비율), 잠금 조건.

### 5.2 점수·판정 (`src/engine/scoring.js`, 테스트 있음)

| 요소 | 규칙 |
|---|---|
| 무결성 | 4칸. 피격 시 1칸 감소 + 1.0 s 무적(깜빡임). 0이면 실패 |
| 그레이즈 | 해저드당 1회, 90 × min(콤보, 10) |
| 대시 그레이즈 | 대시(무적 0.16 s) 중 그레이즈: 180 × min(콤보, 10) |
| 저스트 대시 | 플레이어 60 px 이내 해저드의 `tHit` ±70 ms에 대시 시작: +300 (±130 ms: +120) — 공격이 터지는 박에 맞춰 뚫고 지나가는 보상 |
| 콤보 | 4박 동안 그레이즈 없으면 끊김. 피격 시 0 |
| 클리어 보너스 | +5,000, 노히트 +10,000 |
| SYNC RATE | 생존 50% + 그레이즈 커버리지 35%(해저드의 60%를 그레이즈하면 만점) + 저스트 15%(해저드 수의 12%) |
| 랭크 | S ≥ 95% & 노히트, A ≥ 85%, B ≥ 70%, C = 클리어, F = 실패 |
| 기록 | `localStorage['nullpulse.v2.best.<trackId>'] = {score, rank, cleared, progress, at}` |

### 5.3 접근성 / 점멸

- FLASH OFF(기존 키 `nullpulse.flash` 공유, `prefers-reduced-motion`이면 기본 OFF): 화면 반전·흔들림·격자 반전 미표시.
- FLASH ON이어도 전체 반전은 0.08 s, **0.35 s 내 재발생 금지**(기존 규칙 유지). 연속 반전 패턴을 채보에 넣지 않는다.

## 6. 채보 검증 (`src/chart/validate.js`)

| 함수 | 내용 |
|---|---|
| `checkSync` | 모든 cue가 악보의 같은 위치에 실제 음이 있는지 |
| `checkTelegraphs` | 예고 ≥ 난이도 최소값 |
| `simulateReachability` | 6 px 격자, 1/60 s, 360 px/s로 "살아서 있을 수 있는 위치 집합"을 전개. 비면 회피 불가 |
| `checkEscape` | 공격마다: 예고가 뜬 순간 어느 위치에서든 `300 px/s × (warn − 0.3 s)` 안에 안전 칸이 있는지 |
| `densityProfile` | 4초 창 최대/평균 밀도 |

5개 화면 크기(320×568, 375×667, 390×763, 430×839, 480×700)에서 모두 통과해야 머지한다. HARD 이상에서 대시가 필수인 패턴을 넣으려면 `simulateReachability`에 대시 이동(무적 구간 통과)을 추가하는 확장이 필요하다(§9).

## 7. index.html 통합 작업 (Codex 단계별)

각 단계는 독립 PR로 가능하며 기존 ENDLESS 동작을 깨지 않아야 한다.

1. **모듈 전환:** 인라인 스크립트를 `<script type="module">`로 바꾸고 기존 [A]–[I] 블록을 `src/legacy/endless.js`로 이동. 동작 동일성 확인(스크린샷, 수동 플레이).
2. **타이틀 메뉴:** `[ STAGE ]` / `[ ENDLESS ]` 선택. 디자인 규칙: 직각 패널, 모노스페이스, 이모지·그라데이션·발광 금지.
3. **곡 선택:** `registry.js` 카드 렌더링, `records.get()`으로 최고 기록/진행률 표시, 잠금 곡은 회색 테두리 + 조건 표기.
4. **스테이지 루프:** `preview.html`의 PRACTICE 경로를 이식 — `Conductor` + `ArenaRenderer` + `ScoreKeeper`. 입력 처리(상대 드래그, 플릭/더블탭 대시)는 기존 코드 그대로 재사용.
5. **카운트인:** `conductor.play(-tempo.spb() * 4)` (1마디). HUD에 4·3·2·1.
6. **결과 화면:** RANK, SYNC RATE, SCORE, MAX CHAIN, JUST, HITS, NEW BEST 표시. `RETRY`/`NEXT`/`SELECT`.
7. **효과음(선택):** 그레이즈/저스트 확인음은 `AudioScheduler`나 `conductor.songToContextTime()`으로 다음 16분에 양자화해 예약(음악과 박이 맞게). 음악 버스보다 −12 dB 이하.
8. **수용 기준:** 60 fps 목표(iPhone 12 기준 프레임 예산 16 ms 중 렌더 < 6 ms), 일시정지/복귀 후 판정 오차 < 5 ms(`audibleTime` 기준), 곡 끝에서 `clear` 이벤트와 동시에 모든 해저드 소멸.

## 8. 새 곡 추가 절차

1. `src/tracks/<id>/score.js` 작성(같은 단위/구조). 섹션·마디 수·BPM 확정.
2. `tools/render-track.mjs`의 트랙 분기와 믹스 레시피를 곡에 맞게 추가 → `npm run render`.
   렌더러는 `audio-meta.js`를 생성하므로 MP3와 메타가 항상 같이 커밋된다.
3. `chart.js` 작성 → `npm run validate`로 싱크/예고/생존/탈출 확인.
4. `track.js` 작성, `registry.js`의 `status`를 `'playable'`로.
5. `tests/`에 곡별 테스트(형식·모티프·밀도 곡선) 추가.

## 9. 테스트

```bash
npm test                 # node --test tests/*.test.mjs  (39 checks)
npm run validate         # 채보 리포트
npm run render           # 음원 재생성 (≈12 s, ffmpeg 필요)
python3 tools/analyze-audio.py build/lost-signal.wav --png build/spectrogram.png
python3 -m http.server 8080   # → http://localhost:8080/preview.html
```

`tests/audio.test.mjs`의 ffmpeg/WAV 관련 항목은 도구가 없으면 skip된다.

## 10. 확인된 것 / 확인하지 못한 것

| 확인함 (이 PR 작업 환경) | 확인하지 못함 |
|---|---|
| Node 22에서 39개 테스트 통과 | 실제 iPhone Safari에서의 재생·디코더 지연·출력 지연 |
| headless Chrome 158에서 프리뷰 로드·디코드·재생, 3초 동안 오디오 시계와 벽시계 차이 약 2 ms, 연습 모드 입력, 콘솔 오류 없음(favicon 404 제외 후 0건) | 실기기 터치 입력감, 60 fps 유지 |
| Chrome·ffmpeg 디코드의 디코더 지연 0.0 ms 측정 | Safari의 MP3 지연 트리밍 여부(보정 코드는 있음) |
| 렌더 결정성(동일 PCM 해시 2회) | 사람의 청취 평가(음색·믹스 밸런스) |
| 기존 `index.html` 무변경, headless Chrome에서 시작·피격 동작 | 저사양 Android 성능 |

향후 확장 후보: 대시 경로를 포함한 도달 가능성 검사(HARD+), 링/이동 블록 중심 패턴의 탈출 검사 정밀화, 곡 선택 화면의 30초 오디오 미리듣기(파일 오프셋 재생), 오디오 스트리밍(곡이 길어질 때 `MediaElementAudioSourceNode` + 시계 보정).
