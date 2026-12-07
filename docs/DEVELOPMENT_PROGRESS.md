# NULL//PULSE — DEVELOPMENT PROGRESS (PHASE III)

> 이 문서는 작업이 중단되어도 다른 개발자/AI가 즉시 이어받을 수 있도록 유지되는 인계 문서다.
> 작업 단위가 끝날 때마다 갱신·커밋·푸시한다.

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
| D SYNAPTIC ERROR | 진행 중 | 다음 작업 |
| E AFTERLIGHT 기획 | 대기 | |
| F 종합 검수 | 대기 | |

## 테스트 상태

- 기준 커밋 `npm test`: 55개 중 54 통과, 1 건너뜀(`build/lost-signal.wav` 미렌더 — 다이내믹스 테스트는 WAV 렌더 후에만 실행).
- 현재 `npm test`: **91개 중 90 통과, 0 실패, 1 건너뜀**(같은 WAV 조건부 테스트).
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

### D. SYNAPTIC ERROR (진행 중)

- **D-1 작곡·렌더 완료.** `src/tracks/synaptic-error/score.js`(155 BPM, 68마디, C#m → 49마디 Dm), `tools/dsp/dnb.mjs`(리스 베이스, 브레이크 킥/스네어, 라이드, 테이프 스톱), `tools/render-synaptic-error.mjs`(`node tools/render-track.mjs synaptic-error`).
  - 모티프: 1마디 S = C#–E–G#–F#(TRACK 01과 같은 3+3+2 음정), 훅은 16분 3음 압축 + 옥타브 도약, BREAK는 2분음표 확대, DROP B는 훅 +1반음 + 카운터 멜로디, 아웃트로는 D단조 S 후 D 한 음.
  - 측정(자동): LUFS −11.9 통합, 섹션 RMS INTRO −18.7 / BUILD −15.0 / DROP A −13.9 / SWITCH −14.2 / BREAK −17.9 / DROP B −13.8 / OUTRO −17.0 dBFS. 리미터 최대 5.4 dB, 1 dB 초과 9.7 %. 천장 −2 dBFS(−1이면 MP3 디코드 피크 1.09로 클립).
  - 렌더는 결정적(재렌더 PCM 해시 동일). TRACK 01 PCM 해시 `45fdceb054694cab` 그대로(렌더러 분리).
  - 화성 검사: 강박 반음 충돌 7곳 중 의도한 maj7/9th 6곳 유지, G#sus4 위 B#(24·56마디) 1곳 수정.
  - 사람의 청취 검수는 하지 않았다.

## 발견한 오류 (미해결)

- (해결) 우상단 판정 상세가 BAR 라벨과 겹침 → 판정 상세는 노트 옆 키네틱 타이포로 이동.
- (해결) 튜토리얼 목표·판정 해소 미표시.

## 다음 작업

1. D-3 공격 채보 3종 + 리듬 채보(build-rhythm) + NEURAL OVERLOAD 프레젠테이션 + 앨범 아트.
4. E AFTERLIGHT 기획서, F 종합 검수.

## 실기기 미검증 항목

- iPhone Safari 실기기 터치/오디오 지연은 이 환경(헤드리스 Chromium)에서 확인할 수 없다.
- 사람이 직접 음악을 청취한 품질 검증은 수행하지 않았다(자동 분석만 가능).
- 기준 플레이어가 전 PERFECT로 통과할 수 있다는 것은 경로의 존재 증명이며, 사람에게 편안한 채보라는 증명이 아니다. NORMAL의 체감 난이도는 실제 플레이 테스트가 필요하다.
