# A. 현황 감사 보고서 (RE:BIRTH 기준)

> 기준 커밋: `main` @ `a4a7a504b3c2d04595fb1844ec1176c513b41cda` · 조사일 2026-12-11
> 표기: `SOURCE`(코드·문서를 읽음) · `EXECUTED`(이번 조사에서 실행함) · `REPORTED`(문서가 주장하나 재확인 안 함) · `HYPOTHESIS`(추론) · `HUMAN-ONLY`(사람의 눈·귀·손이 필요)

## 1. 조사 범위와 방법

### 1.1 조사한 것
- `main` 전체 트리: `src/`(app, chart, core, engine, gfx, render, title, tracks), `labs/`, `tools/`, `docs/` 전 문서 목록, `assets/` 목록, `AGENTS.md`, `README.md`, `package.json` 스크립트.
- 원격 브랜치 31개, PR 29개 (`gh api`로 목록·상태 확인). 열린 PR은 #14, #18 두 개이며 문서상 "의도적으로 병합하지 않은 과거 기록"이다. `REPORTED` (docs/DEVELOPMENT_CHECKPOINT_2026-12-10.md)
- RE:BIRTH 실험 브랜치 4개: `re-birth/cut-001`(393f973), `re-birth/horizon-001`(25e9c9d), `re-birth/impulse-001`(084b576), `re-birth/splice-001`(b21ec46). 모두 `a4a7a50`에서 분기한 단일 HTML 실험실이며 PR 없음. `SOURCE`
- 과거 계획 브랜치 `planning/chat-session-remaster`(5ea42e7) — 읽기 전용 참고. `SOURCE`

### 1.2 실행한 것 (`EXECUTED`)
| 실행 | 결과 |
|---|---|
| `npm test` (Node 테스트 러너) | 438개 중 **435 통과, 0 실패, 3 건너뜀**, 약 81.5초 |
| 채보 통계 스크립트 (저장소 밖 `stats.mjs`, 저장소의 차트 모듈을 import) | 아래 §4 표 |
| 포스터 렌더 (저장소의 `src/render/posters.js`·`src/tracks/*/art.js`를 SVG 펜으로 출력 후 librsvg로 래스터화) | 앨범 5장, 배경 5장, 결과 5장, 타이틀 가로·세로 각 1장을 정지 이미지로 확인 |

### 1.3 실행하지 못한 것
- 브라우저 실행: 작업 환경에서 Playwright 브라우저 다운로드 호스트가 차단되어 설치 실패. 우회하지 않았다. 따라서 **게임 런타임, 인게임 모션, 타이틀 3D 실험실(`labs/title.html`), CINEGRAPH 실험실, re-birth 실험실 4종을 실행 화면으로 보지 못했다.**
- 음원 청취, iPhone 실기, 섬광 분석 도구(`tools/luminance.html`) 실행: 하지 않음.
- 위 항목에 대한 이 문서의 평가는 코드·문서·정지 렌더에 근거하며, G 로드맵 `RB0-02`에서 실제 화면·청취 검수로 보완한다.

## 2. 핵심 결론 (요약)

1. **현재 게임은 구조적으로 세로형이다.** 월드 기준 366×521(`src/engine/rhythm/world.js`), 경기장 사각형 `l=12, r=W-12, t=min(78,.25H), b=H-65`(`src/chart/geometry.js`), CSS는 경기장을 "세로 악기"로 보고 가로 화면에서도 높이의 0.78배 폭으로 기둥 상자 처리(`src/app/game.css` 307–309행). 채보 검증 도구의 검사 필드 4종도 모두 세로(`tools/validate-resync-catalog.mjs`). 가로 전환은 CSS 조정이 아니라 **좌표계·채보·판정 반경·렌더 구성 전체의 재설계**다. `SOURCE`
2. **판정이 코어 위치에 묶여 있다.** FLOW는 코어가 선분을 통과해야 하고, TRACE의 체크포인트는 손가락 소유권과 함께 코어가 근처에 있어야 한다(`src/engine/rhythm/engine.js` `step()`). PULSE는 직접 터치지만 명중 시 코어를 순간이동시킨다. 즉 **5곡 모든 채보의 FLOW와 TRACE는 이동 메커니즘을 전제로 배치되어 있다.** `SOURCE`
3. **완주 조건이 생존에 묶여 있다.** `ScoreV2`는 위험물 피격·실패로 `cleared`가 결정되고 등급 F가 생긴다(`src/engine/rhythm/score.js`). 체력·피격 제거 시 클리어 규칙과 기록 식별자(`recordRuleRevision`)가 함께 바뀐다. `SOURCE`
4. **양손 입력이 채보에 존재하지 않는다.** 5곡 × 3난이도 15개 채보 전부 동시 노트(같은 시각 2개 이상) **0개**. 최고 난이도도 초당 노트 1.9–2.4개. 직접 터치 리듬게임의 숙련 곡선을 만들 재료가 없다. `EXECUTED`
5. **채보는 음악적 타이밍 자료로서는 가치가 있다.** 노트 시각은 음원 분석·작곡 문서의 마디 구조에 맞춰 있으며(구간 표 §4), 위치·종류만 재설계하면 리듬 뼈대로 재활용할 수 있다. `SOURCE` + `HYPOTHESIS`(청취 미확인)
6. **위험물(hazard)이 채보의 시각 구성 대부분을 차지한다.** 노멀 난이도에서도 곡당 위험물 251–337개. 회피 제거 후 이 구성 요소는 "배경 그래픽 동작"으로만 남을 수 있으며, 플레이 대상과 겹치는 위치·타이밍은 재검토해야 한다. `EXECUTED`
7. **TR04·TR05의 곡 고유 메커니즘은 회피 기반이다.** ZERO DIVISION의 ZONE 분할(경기장을 나눠 안전지대를 만드는 구조), FALSE MEMORY의 RECALL(앞서 본 위험 패턴을 기억해 피하는 구조). 둘 다 직접 터치 문법으로 재해석해야 한다. `SOURCE` (docs/tracks/04, 05)
8. **아트는 "포스터"에서 가장 강하고, 인게임에서 가장 약하다.** 앨범 아트 5장은 곡마다 색·형태가 분명하고 TR01은 사용자 평가가 좋았다. 반면 인게임 배경 정지 렌더는 대부분 어두운 바탕 위의 가는 선과 소수의 도형이며, 화면 구성의 질량·여백 설계보다 "표시물"에 가깝다. `EXECUTED`(정지 렌더) + `HYPOTHESIS`(모션 미확인)
9. **타이틀은 두 갈래로 나뉘어 있다.** 런타임 타이틀은 기존 Canvas 포스터(`titlePoster`), 3D 실험실은 별도(`labs/title.html`, Three.js r187). 타이틀 계약은 시간 구조·모티프·사운드 방향까지 정했지만 런타임에 연결되지 않았고 타이틀 사운드도 없다. `SOURCE` (docs/title/README.md)
10. **권리 차단 요소가 있다.** TR05 음원은 외부 생성형 AI 산출물(C2PA "Created by Google Generative AI", SynthID 표기)로 라이선스 상태 `UNVERIFIED`. PHANTOM 그림(`assets/art/phantom-*`)도 출처·권리 미확인. 출시 차단 요소(AGENTS.md, RF-ADR-07). `SOURCE`
11. **테스트는 건강하지만, 품질을 말해 주지 않는다.** 435개 통과는 채보 무결성·판정 결정성·기록 식별 등 기술 계약이 지켜진다는 뜻이다. 재미·가독성·음악성·아트 품질은 어떤 자동 테스트도 다루지 않는다. `EXECUTED`

## 3. 영역별 감사

### 3.1 입력·판정 엔진 (`src/engine/rhythm/*`)
| 항목 | 현황 `SOURCE` | RE:BIRTH 판단 |
|---|---|---|
| `input.js` / `contact-router.js` | 포인터 ID별 접촉, 역할 tap/trace/drag/idle, 이동 소유자 1명, 떨림 1.5px, 탭 데드존 5px | **부분 재활용.** 다중 포인터 추적과 역할 분리는 유효. "이동 소유자" 개념은 폐기. 동시 TAP 다수 처리, 손가락 미끄러짐(STREAM), 화면 가장자리 접촉 처리 추가 필요 |
| `timing.js` | pulse/trace ±45/90/135/180ms, flow ±70/130/180/220, 유예 0.1, 가중치 1/.8/.5/.1/0 | **개선.** 시간 창 출발값으로 유지하되 BAD 폐지·종류별 창 재정의 (C §4) |
| `pulse.js` `pickPulse` | 중심 거리 ≤ r/2 우선 → 시간 오차 → 거리 → id | **교체.** 동시 노트(CHORD)와 근접 노트가 생기면 다른 규칙 필요 (C §4.4) |
| `trace.js` | 머리 탭 후 손가락 소유 + 코어 근접 체크포인트, TRACE 중 다른 PULSE 머리 차단 | **교체.** 코어 제거, 한 손 TRACE 중 다른 손 TAP 허용이 양손 설계의 핵심 |
| `flow.js` / `sweep.js` | 코어가 물리 선분을 통과 (스윕 충돌) | **폐기(판정) / 부분 재활용(스윕 수학).** 손가락 경로-대상 교차 판정에 스윕 수학 재사용 가능 |
| `score.js` (ScoreV2) | 명중·실패 → 클리어, 등급 S/A/B/C/F, 점수 = 정확도 × 1,000,000 | **개선.** 생존 실패 제거, 정확도·콤보·풀콤보 체계 재설계 |
| `engine.js` DASH·회피 | 드래그 이동, 대시, 위험물 충돌 | **폐기** (사용자 확정) |
| 결정성·자동 플레이어(`autopilot.js`) | 120회 무결성 검사 등 | **유지·개선.** 새 판정에도 동일한 결정성 테스트 문화 유지 |

### 3.2 채보 데이터 (`src/chart/*`, `src/tracks/*/resync.js`)
- 스키마 `rhythm-v2-schema.js`: 종류 pulse/flow/trace/trace-point, x·y는 0–1 정규화, `warnAt < at`. `SOURCE`
- 정규화 좌표가 세로 필드(경기장) 기준이라 가로 화면에 그대로 옮기면 세로로 길쭉한 배치가 된다. `SOURCE` + `HYPOTHESIS`
- 판단: **리듬 시각(at)과 음악 메타데이터는 재활용, 위치·종류·동시성은 재작성.** 기존 채보는 `archive`로 보관하고 새 스키마 v3에서 새 버전 식별자를 갖는다(F §3.3).

### 3.3 오디오
- 지휘자(`conductor.js`)는 오디오 시계 기반이며 지연 보정이 있다. `SOURCE` — **유지.**
- `musical-sfx.js`(1,507행): 곡 조성·음계 인식, 재질 5종(crystalline/silk/bowed/subBloom/shimmer), 동시 발음 14, 스테레오 패닝, TR05 보컬 대역 회피, 판정 시각과 분리. `SOURCE` — **유지·개선.** 직접 터치에서 타격음은 게임의 절반이다. CHORD·STREAM·HOLD용 음색 설계 추가 필요. 실제 소리 품질은 `HUMAN-ONLY`.
- 음원: TR01–04는 저장소 DSP 도구로 자체 생성(`tools/dsp/*`, `render-*.mjs`). TR05는 외부 생성형 AI 음원(권리 미확인). TR02 대체 후보 `assets/audio/candidates/synaptic-error-neuro-v2.mp3`는 청취 판정 대기. `SOURCE`

### 3.4 렌더링·아트 (`src/render/*`, `src/gfx/*`, `src/tracks/*/art.js`, `presentation.js`)
| 모듈 | 현황 | 판단 |
|---|---|---|
| `arena-renderer.js`(836행), `resync-notes.js`(940행), `pulse-notes.js` | Canvas 2D 인게임 렌더, 노트·위험물·코어 | **부분 재활용.** 노트 그리기 기법은 참고, 코어·위험물 표현은 배경 재료로 전환 |
| `creative-lib.js`(1,143행) | 공용 모티프: synapticCascade, meterColumns, gravitationalField 등. 감속 모드·알파 상한 있음 | **개선.** "PLATE/STAGE 층" 라이브러리의 출발점. 다만 TR02·TR04 연출에 아직 연결되지 않음 (`REPORTED`, RE-MASTER-HANDOFF) |
| `posters.js`, `lettering.js`, `pen.js`, `motifs.js`, `shapes.js` | 벡터 펜 추상화로 Canvas·SVG 양쪽 출력 가능 | **유지.** 같은 코드로 정지 시안과 런타임을 그릴 수 있다는 점은 스타일 프레임 제작에 큰 장점 |
| `src/gfx/*`, `src/title/*` | Three.js r187 기반 타이틀 3D (유리·금속·인쇄 재질, 합성기) | **추가 조사 필요 → 축소 재활용 후보.** E §2 참조 |
| `labs/cinegraph.*` | WebGL2 C01–C03 실험 | **부분 재활용.** 셰이더 기반 후처리 중 "인쇄 번짐·정합 어긋남" 같은 2D 질감에만 선택적으로 |
| `afterlight-plates.js` + `assets/art/afterlight-*.jpg` | 수학적으로 합성한 사진풍 판 3장 (외부 이미지 없음, `tools/build-afterlight-plates.py`) | **유지.** 권리 깨끗함. AFTERLIGHT 콜라주 재료 |

정지 렌더로 본 아트 (`EXECUTED`, 모션 미확인):
- **앨범 아트 (5장)**: 곡마다 팔레트와 구성이 다르고 NP GRID 타이포가 강하다. TR01 "운반파 각인" 구성이 가장 완성도 높다. TR02 하트·연두 띠, TR03 계단·금색, TR04 파랑 원·분할선, TR05 방 투시도로 각자 정체성이 있다. 다만 TR02·TR05는 정보 요소(음 이름, 측정 라벨)가 형태보다 앞서 산만한 구간이 있다. `HYPOTHESIS`(디자인 판단)
- **인게임 배경 (5장)**: 대부분 큰 여백 위에 가는 선과 작은 도형. 화면의 무게 중심과 음악 구조를 보여 주는 대형 구성이 약하다. TR05 방 투시도는 공간감이 좋으나 정적이다. 가로 1280×720에서도 세로 경기장 기준으로 그려진 구성이 있어 가로 구성 재설계가 필요하다.
- **타이틀 포스터 (가로)**: 큰 NULL / PULSE + 두 분홍 사선 + 우하단 큰 분홍 원과 망점. 브랜드는 분명하지만 "포스터 한 장"으로 머물러 있고 시간 구조가 없다.

### 3.5 UI/UX (`src/app/*`, `index.html`)
- `library.js` + `game.css`: 가로 화면에서 앨범 왼쪽·상세 오른쪽 배치가 이미 있다. 사용자 평가가 좋았던 앨범 디자인(`REPORTED`, 체크포인트 문서)은 가로 레이아웃의 출발점으로 보존. `SOURCE`
- 안전 영역: `env(safe-area-inset-*)`을 셸·타이틀·결과에 적용. `SOURCE`
- 설정: 음악 90 / 효과음 70 / 오프셋 0 / 감속 / 저사양 / 섬광 / 햅틱 / 미리듣기 (`session-controller.js` 19행). 섬광은 기본 꺼짐. `SOURCE` — 좋은 출발점. 오프셋은 하나뿐이라 오디오·화면 오프셋 분리 필요.
- `prefers-reduced-motion` 대응 있음. `SOURCE`
- 튜토리얼: `training.js`(100행) 수준의 연습 흐름. 직접 터치 체계용으로 새로 설계 필요.
- U04–U07 UI 작업 미완 (`REPORTED`).

### 3.6 도구·검증
- `tools/validate-*`, `track-gate.mjs`, `resync-*-smoke.mjs`, `capture-*.mjs`(Playwright 화면 캡처), `tools/luminance.html`, `tools/frames.html`. `SOURCE`
- 판단: 검증 문화는 **유지**. 새로 필요한 것: 가로 필드 검증, 동시 입력·손 배정 검사, 손가락 가림 검사, PLAY 층 대비 측정, 섬광 빈도 자동 측정 (F §6, H).

### 3.7 브랜치·실험 자산
| 브랜치 | 내용 `SOURCE` | 판단 |
|---|---|---|
| `re-birth/cut-001` | `labs/cut.html`, "PERFORM THE CUT", 128 BPM 60초, 16개 구성(ABSENCE, REGISTER, PHASE, VECTOR …), 측정선 교차점 탭, CLAMP→RELEASE 홀드, REST 창. 팔레트 #131419 / #e6e3e2 / #d41d5b / #fa4784 | **핵심 참고.** 레퍼런스 출처 A와 같은 편집 디자인 문법을 이미 시험 중. "측정선이 만나는 점 = 노트" 발상은 B·C의 직접 근거 |
| `re-birth/splice-001` | 좌우 영역 자르기, 16:9 띠 아래 | **부분 참고.** 좌우 손 분담 아이디어 |
| `re-birth/horizon-001` | 4레인 144 BPM, 배경 MOTION/PLAIN A/B | **설계 근거로만.** 고정 레인은 기본 체계가 아님(확정). 배경 움직임이 가독성에 미치는 A/B 실험 설계는 재사용 |
| `re-birth/impulse-001` | STRIKE/THROW/CHARGE, 물리 대 고정 A/B | **설계 근거로만.** 던지기·충전은 이동 계열로 번질 위험이 있어 v1 제외 |
| `labs/gravity-well.html` (main) | TR06 16마디 프로토타입 | **보류.** 5곡 완성 전 신곡 착수하지 않음 |
| PR #14, #18 (열림) | 과거 기록 | 손대지 않음 |

## 4. 채보 통계 (`EXECUTED`)

| 곡 | BPM | 길이 | 난이도 | 단위 수 | 구성 (pulse/flow/trace/trace-point) | 초당 | 동시 노트 | 위험물 |
|---|---|---|---|---|---|---|---|---|
| LOST SIGNAL | 130 | 88.6s | normal / hard / expert | 87 / 128 / 161 | expert 101/48/2/10 | 1.01 / 1.49 / 1.88 | 0 | 251 (normal) |
| SYNAPTIC ERROR | 155 | 105.3s | 〃 | 127 / 191 / 246 | expert 133/16/21/76 | 1.23 / 1.85 / 2.39 | 0 | 337 (normal) |
| AFTERLIGHT | 146 | 105.2s | 〃 | 128 / 183 / 225 | normal 80/10/19/19 | — / — / 2.2 | 0 | — |
| ZERO DIVISION | 180 | 122.7s | 〃 | 141 / 216 / 263 | expert 180/22/19/42 | — / — / 2.29 | 0 | — |
| FALSE MEMORY | 136 | 140.3s | 〃 | 130 / 188 / 255 | — | 0.97 / — / 1.9 | 0 | — |

- 최소 노트 간격(expert): LS 231ms, SE 194ms, ZD 167ms. 평균 예고 시간(ZD expert) 515ms.
- 채보 버전: `ls-resync-pilot-7`, `se-resync-v1-acbd521a0be66c45`, `al-resync-candidate-7-394d7579ddb8ec29`, `zd-resync-v2-1`, `fm-resync-v2-2f800e4dfaee2bb7`.
- 해석 `HYPOTHESIS`: 회피 행동이 플레이 부담의 상당 부분을 차지하도록 설계되어 노트 밀도가 낮다. 직접 터치 전용이 되면 같은 곡에서 밀도·동시성·이동 거리로 난이도를 다시 만들어야 한다.

## 5. 문서 체계 감사
- 권위 문서가 여러 세대(IX → RE:SYNC V2 → RE:FOUNDATION → RE:MASTER → RE:BIRTH)로 쌓여 있다. 각 문서가 "어디까지 유효한가"를 상단 배너로 표시하는 관행이 이미 있다(예: CREATIVE_DIRECTION.md). RE:BIRTH도 같은 방식으로, 승인 후 배너를 단다(G `RB0-03`).
- 운영 원칙 M01–M06(모델 분업, 자율 개선, Git 최소화, 과추론 제한, 서브에이전트 경제성, 교차 페이즈 통합)은 RE:BIRTH에서도 유효하며 G 로드맵의 작업 카드 체계가 이를 따른다.

## 6. 위험 목록 (감사에서 발견)
| ID | 위험 | 영향 | 대응 문서 |
|---|---|---|---|
| R-01 | 세로 기반 좌표계를 부분 수정으로 가로화하려는 유혹 | 어중간한 화면 구성, 채보 재작업 반복 | F §3, G `RB1` |
| R-02 | 기존 채보를 위치만 옮겨 "재활용"하는 것 | 동시 입력 없는 단조로운 직접 터치 | C §7, D 각 곡 |
| R-03 | 배경 아트가 플레이 전경을 침범 | 가독성 붕괴, 억울한 미스 | B §4 휘도 계약, H-04 |
| R-04 | TR05 권리 미해결 상태로 리마스터 투자 | 출시 불가 자산에 시간 소모 | D/05, Q-06 |
| R-05 | 3D 타이틀 실험의 매몰 비용 | 방향 불일치 유지 | E §2, Q-04 |
| R-06 | 웹 성능 수치를 네이티브 성능으로 착각 | 잘못된 기술 결정 | F §5 |
| R-07 | 자동 테스트 통과를 완료로 보고 | 품질 착시 | H 전체 |
| R-08 | 기존 기록 키 변경으로 사용자 기록 손실 | 신뢰 손상 | F §3.4, Q-08 |
