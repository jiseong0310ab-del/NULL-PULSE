# RE:BIRTH 2단계 인계: RB1 직접 터치 코어 실험실 + RB2 EDITORIAL SIGNAL 기초

- 브랜치: `rebirth/rb1-rb2-direct-touch-lab` (main `a4a7a50`에서 분기)
- 코드 커밋:
  - `09af127701c7a417d613b1fdf9c3975bb5bcb553` RB1-01..04 코어 (playfield, contacts, judge, score, chart v3, 골든)
  - `e436964457001b017e8dbfe2808d5f3949f838d2` RB2-01/02/03/05 (합성기, 안전 분석기, 노트 문법 초안, 타격 재질)
  - `f8a43a51da6245c43672fe7853ac669df1da24e9` RB1-05/06 실험실 페이지와 보정
- PR: 없음 (사용자 요청 없음, main 병합과 운영 배포 하지 않음)
- 계획 기준: `planning/re-birth-masterplan` `70433e0` 의 docs/re-birth/

## 요약

기존 게임은 한 줄도 바꾸지 않았다. 새 코드는 모두 새 파일이다.
직접 터치 판정 코어와 채보 v3 검사기를 Node에서 시험 가능한 순수 모듈로 만들고,
그 위에 아이폰 가로 두 엄지 실험실 `labs/rebirth-play.html` 을 올렸다.
시각 쪽은 L0~L4 층 합성기, 보호 영역, 섬광 안전 분석기, 다섯 노트의 EDITORIAL SIGNAL 초안을 만들었다.

## 바뀐 것

| 영역 | 파일 | 내용 |
|---|---|---|
| RB1-01 | `src/core/playfield.js` | 안전 영역 안 16:9 플레이 사각형, 높이 단위 거리, 가장자리 여백 |
| RB1-02 | `src/core/input/contacts.js` | 다중 접촉 스트림, 고유 id, DOM 어댑터 |
| RB1-03 | `src/core/judge/judge.js`, `score.js` | BAD 없는 판정 (TAP/CHORD/HOLD/TRACE/STREAM), 실시간 = 오프라인, 점수와 랭크 |
| RB1-04 | `src/core/chart-v3/schema.js`, `validate.js`, `tools/validate-chart-v3.mjs` | np-chart-3 스키마와 손 동선 검사 규칙 |
| 골든 | `tools/rebirth/build-golden.mjs`, `tests/golden/rebirth-judge-v1.json` | 닫힌 식 오라클에서 만든 판정 사례 266개 |
| RB1-05/06 | `labs/rebirth-play.html`, `labs/rebirth/*` | 실험 채보 3개, 소리/화면 보정, X-01~X-07, CUT 실험(실험실 전용) |
| RB2-01 | `src/render/compositor/layers.js` | L0 PLATE ~ L4 HUD, 보호 영역(원 2.2r, 띠 1.6r), 배경 움직임 잘라내기 |
| RB2-02 | `tools/safety-analyzer/*` | 일반/빨강 섬광, WCAG 대비 검사, PNG 해석기, CLI |
| RB2-03 초안 | `src/render/rebirth/notes.js`, `docs/re-birth/frames/notes-*.svg`, `notes-contrast.md` | 다섯 노트, 접근 표시, 판정 표식, 어두운/밝은 판 |
| RB2-05 | `src/render/response/material.js` | 곡별 타격 재질, 기존 `playMusicalHit` 연결(원본 수정 없음) |
| 테스트 | `tests/rebirth-core.test.mjs` (15), `tests/rebirth-render-lab.test.mjs` (16) | |

## 실행한 검사 (EXECUTED)

| 검사 | 결과 |
|---|---|
| `npm test` 전체 | 466 통과, 0 실패, 3 건너뜀 |
| `node tools/validate-chart-v3.mjs --lab` | 실험 채보 3개 모두 통과, 경고 없음 |
| 골든 266개 `--check` | 0 불일치 |
| 자동 연주 (실험 채보 3개, 지터 시드 5개) | 실시간 판정과 오프라인 판정 일치, 1,000,000 S+ |
| 위반 채보 20종 | 각각 해당 규칙 오류 발생 |
| 실험실 격리 | `nullpulse*` 저장 키, 기록/세션 모듈 사용 없음 |
| 가짜 DOM/WebAudio 연기 시험 (Node) | 채보 4개(CUT 포함) 결과 화면 도달, 보정 값 계산 부호 확인 |

## 실행하지 못한 검사와 이유

- 실제 브라우저와 실제 아이폰: 이 환경에 기기가 없다. (HUMAN-ONLY)
- 손맛, 터치 지연, 소리 지연, 실제 소리 출력: 기기와 귀가 필요하다. (HUMAN-ONLY)
- 노트 시트 SVG를 눈으로 보기: 래스터화 도구 설치가 막혀 그림으로 확인하지 못했다. 숫자 검사(좌표 유한, 대비)만 했다.
- 실제 캡처 프레임에 안전 분석기 돌리기: 캡처할 브라우저가 없다. 합성 프레임으로만 시험했다.

## 해석과 가정 (HYPOTHESIS 표시 포함)

- 너무 이른 터치 무시는 GOOD 창 밖 무시로 처리했다.
- STREAM 오프셋은 정보용으로만 기록한다.
- 가림 방향은 계획 문서대로 'inward' 로 두었다. (HYPOTHESIS)
- 난이도별 손 속도 상한 2/3/4.5/6/8 은 HYPOTHESIS, 실험 결과로 조정 필요.
- CUT 은 실험실 전용으로만 두었다. 다섯 노트 결정은 그대로다.

## 알려진 문제

- 밝은 판 강조색: 순수 `#FF1E56` 은 흰 바탕 대비 3.77 이라 기준 미달. 초안은 `#D4003A`(5.04)를 쓴다. 승인 필요.
- 실험실은 index 에서 연결하지 않았다. 주소로 직접 연다.

## HUMAN-ONLY

- RB1-07 사람 실험 (X-01~X-07 체감 비교)
- RB2-03 노트 디자인 승인

## 다음 작업

1. 아이폰 가로로 `/labs/rebirth-play.html` 열기, 소리 보정 후 화면 보정, 채보 3개와 X 실험 켜고 끄며 비교
2. RB2-03 승인 뒤 RB2-04 스타일 프레임 30장
3. 실험 결과로 판정 창, 손 속도 상한, 접근 표시 기본값 확정

## 사용자 결정 필요

- 노트 디자인 초안(밝은 판 강조색 `#D4003A` 포함) 승인 여부
- 실험해 본 뒤 X-01~X-07 중 마음에 드는 쪽
- Q-04 ~ Q-09 는 이번 작업에서 정하지 않았다.
