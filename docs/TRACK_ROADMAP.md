# NULL//PULSE — 트랙 로드맵 (13곡 콘셉트 앨범)

> 앨범 전체 설계(서사·감정선·모티프·이음·팔레트·제작 순서): [ALBUM_MASTER_PLAN](ALBUM_MASTER_PLAN.md). 곡별 명세: `docs/tracks/NN-<id>.md`. 제작 절차와 게이트: [TRACK_PRODUCTION_STANDARD](TRACK_PRODUCTION_STANDARD.md). 병렬 작업: [PARALLEL_DEVELOPMENT](PARALLEL_DEVELOPMENT.md). 엔진 확장: [ENGINE_EXTENSIONS](ENGINE_EXTENSIONS.md).
> 데이터상 위치: 곡마다 `src/tracks/<id>/manifest.js`, 순서는 `src/tracks/registry.js`. 상태는 `concept`(미착수) · `production`(제작 중) · `playable`(P4 게이트 통과)이며, `playable`만 곡 선택에 나오고 불러올 수 있다. 나머지는 라이브러리의 IN PRODUCTION 목록에만 "계획" 수치로 표시된다.
> 현재 상태 보드: `npm run tracks:status`. ID는 기록 키에 쓰이므로 바꾸지 않는다 — `after-the-end`는 05번에서 13번으로 옮겼지만 ID는 그대로다.

| No | 곡 | ID | BPM | 길이 | 장르 | 레벨 N/H/E | 팔레트 | 필요 확장 | 상태 | 명세 |
|---|---|---|---|---|---|---|---|---|---|---|
| 01 | LOST SIGNAL | `lost-signal` | 130 | 1:28.6 | Piano Glitch | 4/7/10 | 잉크 + HOT PINK | — | playable | [작곡](LOST_SIGNAL_COMPOSITION.md) |
| 02 | SYNAPTIC ERROR | `synaptic-error` | 155 | 1:45.3 | Melodic D&B | 5/8/11 | 잉크 + ACID GREEN | — | playable | [작곡](SYNAPTIC_ERROR_COMPOSITION.md) |
| 03 | AFTERLIGHT | `afterlight` | 146 | 1:45.2 | Emotional Artcore | 5/8/11 | 종이 + FADED GOLD / PALE BLUE | — | playable | [콘셉트](AFTERLIGHT_CONCEPT.md) · [작곡](AFTERLIGHT_COMPOSITION.md) |
| 04 | ZERO DIVISION | `zero-division` | 180 | 2:02.7 | Glitch Hardcore | 7/10/12 | 잉크 + ELECTRIC BLUE | E1 E2 | playable | [04](tracks/04-zero-division.md) |
| 05 | FALSE MEMORY | `false-memory` | 136 | 2:20.3 | Vocal Dream Pop (외부 음원) | 5/9/12 | 인화지 + PERIWINKLE / MINT | E3 E8 | playable | [05](tracks/05-false-memory.md) |
| 06 | GRAVITY WELL | `gravity-well` | 165 | 2:08.0 | Dark Electronic | 6/10/13 | 심흑 + SODIUM / GRAPHITE | E4 | concept | [06](tracks/06-gravity-well.md) |
| 07 | CHROMATIC VEIL | `chromatic-veil` | 174 | 2:06.9 | Jazz Artcore | 6/9/12 | 벨벳 + TEAL / SAFFRON | E5 | concept | [07](tracks/07-chromatic-veil.md) |
| 08 | PARADOX | `paradox` | 190 | 2:06.3 | Neurofunk | 8/11/13 | 잉크·종이 반분 + ULTRAVIOLET | E3 | concept | [08](tracks/08-paradox.md) |
| 09 | SILENT BLUE | `silent-blue` | 110 | 1:44.7 | Ambient Piano | 3/7/11 | 남색 + ICE / DUSK | E6 | concept | [09](tracks/09-silent-blue.md) |
| 10 | GOD COMPLEX | `god-complex` | 200 | 2:14.4 | Orchestral Hardcore | 8/11/13 | 대리석 + IMPERIAL VIOLET / GILT | E3 | concept | [10](tracks/10-god-complex.md) |
| 11 | EVENT HORIZON | `event-horizon` | 210 | 2:12.6 | Speedcore | 9/12/14 | 백색 + PHOTON | E5 | concept | [11](tracks/11-event-horizon.md) |
| 12 | NULL//PULSE | `null-pulse` | 222 | 2:31.4 | Experimental Artcore | 10/13/14 | 잉크 + NULL WHITE(무채색) | E1–E6 | concept | [12](tracks/12-null-pulse.md) |
| 13 | AFTER THE END | `after-the-end` | 145 | 2:52.1 | Cinematic Artcore | 7/10/13 | 재빛 종이 + HOT PINK / ASH | E3 E6 | concept | [13](tracks/13-after-the-end.md) |

앨범 합계 ≈ **27분 3초**(01–03 실측 + 04–13 목표). 04–13의 BPM·마디·길이는 P0에서 조정할 수 있지만 순서와 제목은 고정이다. 수치를 바꾸면 매니페스트를 고치고 `npm test`(타이밍·앨범 합계 25–30분 검사)를 통과시킨다.

**색 규칙**: 곡마다 TrackVisualTheme(바탕·강조·보조)만 바뀌고, NP GRID·레이어·노트 그래픽·HUD 배치는 공유한다. **위험면은 모든 곡에서 핫핑크 + 잉크 45° 사선 + 이중 외곽선**으로 같다. 강조색은 위험 핫핑크와 색상 40° 이상(01·13은 핫핑크 자체, 12는 무채색이라 예외), 같은 바탕의 두 곡은 강조색이 20° 이상 떨어진다(`tests/registry.test.mjs`). Phase III의 AFTER THE END 버밀리언 계획은 위험색과 27°밖에 떨어지지 않아 폐기했다.

**공통 모티프**: 13곡 모두 TRACK 01의 4음 S = F–A♭–C–(B♭)의 변형이다. 곡별 연산(축소·확대·분할·잘못된 3도·하강·재화성·회문·두 음·팡파르·신장·부재·해결)은 마스터 플랜 §5.

---

## TRACK 01 — LOST SIGNAL ✅ playable

130 BPM · F minor · 48마디 · 88.6 s · NORMAL · 상세: `docs/LOST_SIGNAL_COMPOSITION.md`

---

## TRACK 02 — SYNAPTIC ERROR ✅ playable (Phase III-D)

155 BPM · C# minor → D minor(49마디) · 68마디 · 105.3 s · NORMAL Lv5 / HARD Lv8 / EXPERT Lv11 · 상세: [SYNAPTIC_ERROR_COMPOSITION.md](SYNAPTIC_ERROR_COMPOSITION.md)

| 섹션 | 마디 | 내용 |
|---|---|---|
| INTRO | 1–8 | 피아노 S 제시 → 16분 압축, 필터 닫힌 브레이크 |
| BUILD | 9–16 | 리스 진입, 아르페지오, 스네어 롤 → 정지 |
| DROP A | 17–32 | 2-step D&B, 슈퍼소가 훅을 겹침 |
| SWITCH | 33–40 | 하프타임, 리스 3+3+2 워블 |
| BREAK | 41–48 | 피아노 + 패드, S 확대, A7 피벗 |
| DROP B | 49–64 | D minor, 훅 +1반음 + 카운터 멜로디 |
| OUTRO | 65–68 | 테이프 스톱 → D 한 음 |

**실제 매핑:** 피아노 → NODE, 킥 → PHASE BREAK(5/7/9개)·교차 빔, 스네어 → 틈이 회전하는 수축 링(방향 전환), 아르페지오 → CHAIN, 브레이크비트 → SWITCH의 킥–스네어–킥 BREAK CHAIN(HARD·EXPERT). 공격 채보 268/243/304, 리듬 노트 127/191/246.

**공간:** NEURAL OVERLOAD — 신경망 메시와 벡터 하트, 섹션마다 다른 장면(SWITCH는 종이 반전). 결과 포스터의 하트는 SYNC RATE만큼 완성된다.

**구현한 엔진 확장:** 곡별 렌더러 분기(`tools/render-track.mjs`), D&B 음원(`tools/dsp/dnb.mjs`), 보이싱 전용 `pitch`(드럼 체인), 임팩트 아래 노트 금지, 곡별 결과 포스터 구성(`RESULT_ART`), 프리뷰 곡 선택. 기획 단계에서 적었던 선분형 체인 레이저와 대시 전제 도달성 검사는 만들지 않았다 — 기존 레이저 런과 기준 플레이어 경로 검증으로 충분했다.

---

## TRACK 03 — AFTERLIGHT ✅ playable (Phase VI 최종 검수 완료, 실기기 제외)

146 BPM · B♭ major · 64마디 / 105.2초 · NORMAL 5 / HARD 8 / EXPERT 11. 음원과 세 채보 구현 및 곡 선택 활성화 완료. 상세: [AFTERLIGHT_COMPOSITION.md](AFTERLIGHT_COMPOSITION.md). Phase VI-1에서 실제 앱으로 세 난이도를 끝까지 플레이하고 기록·포스터·프리뷰·가독성·성능·광과민·회귀를 검수했다(DEVELOPMENT_PROGRESS VI-1). 실기기 검수는 미수행.

---

---

## TRACK 04–13

곡별 명세는 `docs/tracks/`에 있다. Phase III–V에 이 파일에 있던 04·05 설계는 Phase VI 명세로 대체했다(04는 96마디·홀수 박자 구간 16마디로 재설계, AFTER THE END는 13번으로 이동하고 104마디·종이 바탕 핫핑크로 재설계).

## 제작 순서와 품질 게이트

절차·완료 기준·인계 형식은 [TRACK_PRODUCTION_STANDARD](TRACK_PRODUCTION_STANDARD.md). 요약:

1. **P0 음악** — `score.js` → 렌더 → 측정 → 사람의 청취 승인. 게이트: 음원·메타데이터·매니페스트 일치.
2. **P1 기믹·엔진** — 필요한 공통 엔진 확장을 RFC([ENGINE_EXTENSIONS](ENGINE_EXTENSIONS.md))대로 구현하고 회귀 테스트. 게이트: 확장 구현 완료(`src/engine/extensions.js`), `track.js` 로드.
3. **P2 아트·연출** — 테마·커버·배경·진입·결과 포스터(`art.js` 플러그인). 게이트: 테마 검증, 그림 함수 존재.
4. **P3 세 채보** — NORMAL/HARD/EXPERT 독립 작성 → `build-rhythm` → 검증기·기준 플레이어. 게이트: 레벨 일치, 큐·예고 검사, 세 채보가 서로 다름.
5. **P4 검수·활성화** — 실제 앱 검수 후 매니페스트 `status: 'playable'`. 게이트: `npm run track:gate -- <id>` 전부 ✓.

권장 제작 순서(엔진 확장 의존성 기준): 05 → 09 → 08 → 04 → 06 → 07·11 → 10 → 13 → 12 (마스터 플랜 §10).
