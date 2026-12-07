# NULL//PULSE — 스테이지 로드맵 (TRACK 01–05)

> 데이터상 위치: `src/tracks/registry.js` (`status: 'playable' | 'concept'`). `concept`인 곡은 곡 선택에 나오지 않고, 타이틀에는 "IN PRODUCTION"으로만 표기한다.
> ID(`lost-signal`, `synaptic-error`, `afterlight`, `zero-division`, `after-the-end`)는 기록 키에 쓰이므로 바꾸지 않는다.

| No | 곡 | BPM | 장르 | 팔레트 (TrackVisualTheme) | 상태 |
|---|---|---|---|---|---|
| 01 | LOST SIGNAL | 130 | Emotional Electronic / Piano Glitch | B/W + HOT PINK `#FF1E56` | playable |
| 02 | SYNAPTIC ERROR | 155 | Melodic D&B / Emotional Artcore | B/W + ACID GREEN `#B6FF2E` | playable (Phase III-D) |
| 03 | AFTERLIGHT | 146 | Emotional Artcore / Ambient Breaks | WHITE `#F7F8F6` / PALE BLUE `#BCD3E6` / FADED GOLD `#C2A15E` | playable (Phase V P4 QA 진행 중) |
| 04 | ZERO DIVISION | 180 | Artcore / Glitch Hardcore | B/W + ELECTRIC BLUE `#2F5BFF` | 콘셉트 |
| 05 | AFTER THE END | 145 | Cinematic Electronic / Emotional Artcore | B/W + VERMILION `#FF4B1F` ⚠ | 콘셉트 |

⚠ 버밀리언은 위험면 핫핑크와 색상 차가 약 27°로 `validateTheme`의 최소 40°에 못 미친다. 이 곡을 만들 때 액센트를 조정하거나, 위험 패턴의 대안을 같은 수준으로 검증해야 한다(테스트가 현재 이 상태를 실패로 표시한다).

## 공통 세계관: 하나의 모티프

네 곡은 TRACK 01의 4음 모티프 **S = F–A♭–C–(B♭)** 를 공유한다. B♭는 해결되지 않은 sus4, 즉 "응답 없는 신호"다.

| 곡 | S의 운명 |
|---|---|
| 01 LOST SIGNAL | 제시 → 발전 → 한 음씩 소멸 (응답 없음) |
| 02 SYNAPTIC ERROR | 16분음표로 압축(축소) — 신호가 과부하되어 폭주 |
| 03 AFTERLIGHT | 느려진 확대(augmentation)와 장조의 빛 — 응답의 예감 |
| 04 ZERO DIVISION | 음이 옥타브·박자로 쪼개져 흩어짐(분할) |
| 05 AFTER THE END | 처음으로 B♭ → A♭으로 해결, F단조 → A♭장조. 응답이 온다 |

**색 규칙 (Phase III):** 곡마다 **액센트**만 바뀐다(`src/render/theme.js` TrackVisualTheme). 잉크/종이 바탕, NP GRID, 레이어, 노트 그래픽, HUD 배치는 공유한다. **위험면은 모든 곡에서 핫핑크 + 잉크 45° 사선 + 이중 외곽선**으로 유지해 어떤 곡에서도 "핑크 사선 = 죽음"이 같은 뜻이다. 액센트는 아레나 밖에서만 100%이고 안에서는 DEEP 틴트(0.3)나 3–5 px 디테일이다. 차별화의 중심은 여전히 공간 구조·움직임·리듬·타이포그래피다.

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

## TRACK 03 — AFTERLIGHT playable (Phase V P4 QA 진행 중)

146 BPM · B♭ major · 64마디 / 105.2초 · NORMAL 5 / HARD 8 / EXPERT 11. 음원과 세 채보 구현 및 곡 선택 활성화 완료. 상세: [AFTERLIGHT_COMPOSITION.md](AFTERLIGHT_COMPOSITION.md). 최종 브라우저 및 실기기 QA는 진행 중.

---

## TRACK 04 — ZERO DIVISION (concept)

| 항목 | 설계 |
|---|---|
| BPM / 길이 | 180 BPM, 90마디 = 120.0 s |
| 장르 | Artcore / Glitch Hardcore |
| 조성 | D minor |
| 감성 | 혼돈, 붕괴, 극한의 속도 |
| 난이도 | EXPERT (Lv.10) — 최소 예고 1.25박(0.42 s), 최대 14개/초 |

**구조**

| 섹션 | 마디 | 내용 |
|---|---|---|
| INTRO | 1–8 | 피아노 독주 고속 아르페지오 |
| BUILD | 9–16 | 하드코어 킥 롤 |
| DROP | 17–32 | 4비트 하드코어 킥, 슈퍼소, 피아노 리프 |
| DIVISION | 33–48 | 7/8·5/8 마디 교차(박자 분할), S가 옥타브마다 조각남 |
| BREAKDOWN | 49–56 | 글리치 피아노, 무박 구간 |
| BUILD 2 | 57–64 | 라이저 + 브레이크 촙 |
| FINAL | 65–80 | 최고 밀도, 두 개의 리드가 S를 주고받음 |
| OUTRO | 81–90 | 0으로 나눔 — 모든 소리가 한 샘플로 붕괴 |

**공격 매핑:** 킥 → 고밀도 복합(십자 + 사선 + 블록), 스네어 → **체커보드 파편**(기존 ENDLESS의 이동 블록 레인 확장), 브레이크 촙 → 아레나 **분할**(반/사분/팔분 구역이 차례로 위험 지대), 박자 변화 → 패턴 주기가 7·5로 바뀜.

**공간:** 재귀 분할. 필인마다 아레나가 반, 사분, 팔분으로 나뉘고 각 칸의 좌표계가 따로 회전한다.

**필요 엔진 확장:** `TempoMap`에 박자표 변경(`beatsPerBar` 세그먼트), 구역 해저드 타입(`zone`), 이동 블록 레인의 탈출 검사.

---

## TRACK 05 — AFTER THE END (concept)

| 항목 | 설계 |
|---|---|
| BPM / 길이 | 145 BPM, 90마디 = 149.0 s |
| 장르 | Cinematic Electronic / Emotional Artcore |
| 조성 | F minor → A♭ major (마지막 18마디) |
| 감성 | 종말 이후의 고요함, 감정적 폭발 |
| 난이도 | MASTER (Lv.13) — 최소 예고 1박(0.41 s), 대시 필수 패턴 포함 |

**구조**

| 섹션 | 마디 | 내용 |
|---|---|---|
| PROLOGUE | 1–8 | 드럼 없음. S가 처음으로 끝까지 연주되고 B♭ → A♭으로 해결 |
| RISE | 9–24 | 현악 패드·합창 신스, 템포감 상승(하프타임 → 원래 박) |
| DROP I | 25–40 | 01–04의 리듬 언어를 모두 사용 |
| MEMORY | 41–48 | 01–04의 훅을 인용 — 각 곡의 공간 구조가 잠깐씩 돌아옴 |
| BOSS | 49–72 | 전용 보스: **모티프 S 자체가 움직이는 개체**. 음높이 = y좌표, 음이 울릴 때마다 레이저 발사 |
| AFTER | 73–90 | A♭장조로 전조, 감정적 폭발 후 피아노 한 대만 남음 |

**공격 매핑:** 모든 패턴의 유기적 조합 + 보스 개체(`entity` 타입: 경로, 속도, 발사 패턴을 채보에서 정의).

**공간:** 빈 수평선 하나가 점점 아레나 전체가 된다. 마지막에 TRACK 01의 좌표 격자가 완전한 형태로 다시 나타난다.

**필요 엔진 확장:** `entity` 해저드 타입과 경로 보간, 장시간 곡의 메모리 관리(디코드 버퍼 ≈ 57 MB @48 kHz) — 필요 시 스트리밍 검토.

---

## 제작 순서와 품질 게이트

1. **음악 먼저:** 악보(`score.js`) → 렌더 → 측정(섹션 음량 곡선, 리미터 작업량) → **사람의 청취 승인**.
2. **채보:** 공격 채보(`stage-source.js`) + 리듬 선택(`rhythm.js`) → `node tools/build-rhythm.mjs <id>` → 7개 시험 필드에서 기준 플레이어 전 PERFECT·노히트 → 프리뷰 감상 모드로 "음악에 맞는 인상" 확인 → 연습 모드 플레이테스트.
3. **곡별 테스트 추가:** 형식, 모티프 변형 지점, 밀도 곡선, 마지막 음 클리어, 리듬 채보의 악보 일치·도달성.
4. **테마:** `THEMES[id]`가 `validateTheme`을 통과해야 `playable`로 바꿀 수 있다.
5. 난이도 곡선: 곡마다 NORMAL/HARD/EXPERT 세 채보. 01 Lv4/7/10 → 02 Lv5/8/11 → 03 Lv5/8/11 → 04 Lv7/10/13 → 05 Lv8/11/14.
