# NULL//PULSE — CURRENT STATUS & RE:FOUNDATION ROADMAP

> 기준선: `origin/main` = `6721608` (PR #21 병합 후) · 통합 작업 브랜치: `re-foundation/rf-02-04-integrated`
> 작업 복구/인계 문서: [`docs/re-foundation/RF-02-04-HANDOFF.md`](re-foundation/RF-02-04-HANDOFF.md)
> 원칙: 소스 구현 상태, 자동 검증(CI/로컬), 프리뷰 배포, 사람·실기기·권리 승인을 **절대 혼합하지 않고 분리 보고**한다.

---

## 1. 영역별 현황 대시보드

### A. 소스 구현 상태 (`[SOURCE]`)
| 항목 | 현재 상태 | 비고 |
|---|---|---|
| **플레이 가능 트랙 (TR01–05)** | **5곡 전부 `playable`** | `RF-02~04` 통합 작업으로 공통 코어·V2/모듈 아키텍처·5곡 V2 리마스터 진행 중 |
| **신규 트랙 (TR06–13)** | **`concept` (`stage: 'P0'`) — 누적 병렬 정책으로 전환** | 공통 기반 안정 후 기존 5곡 고도화와 병행 제작 가능(본 작업 범위는 RF-02~04에 집중) |
| **공용 코어 계약 & 경계 (`RF-02`)** | **`src/core/contracts.js`·`asset-lifecycle.js` 신설** | `experiments.js` 격리(PR #21)에 이어 세션/릴리스/프리뷰/엔진 핫패스·사운드·창작 라이브러리 통합 진행 |
| **TR05 `PHANTOM` 파일럿** | **12종 레퍼런스 자산 구현 완료 (`?phantom=1`/토글)** | PR #20 병합 완료; 기본 비활성(추상 모드 보존) |
| **TR02 `NEURO V2` 음원 후보** | **A/B 파일럿 격리 구현 (`?audio-candidate=1`/토글)** | 원곡 MP3 100% 보존; 기록 저장 자동 차단 |

### B. 자동 검증 · CI 상태 (`[REPORTED]` + `[EXECUTED]`)
| 검증 항목 | 상태 | 근거 |
|---|---|---|
| **PR #21 CI (`6721608` 병합)** | **10/10 CI 체크 GREEN** | `[REPORTED]` `gh pr view 21` 확인: Fast checks, Full suite, Chromium smoke, 5곡 Reachability 전부 `SUCCESS` |
| **로컬 통합 테스트 (`npm test`, `tracks:status`, 브라우저 검증)** | **RF-02~04 Wave 4 완료 후 최신 실행 결과 기록** | [`RF-02-04-HANDOFF.md`](re-foundation/RF-02-04-HANDOFF.md)에 실시간 기록 |

### C. 프리뷰 / 운영 배포 상태
- **Production (`main` / Vercel)**: PR #21 병합 기준 `6721608`. 통합 브랜치 `re-foundation/rf-02-04-integrated`는 승인 전 **자동 병합/운영 배포 금지**.

### D. 사람 · 실기기 · 권리 게이트 (`[HUMAN-ONLY]` — **미완료**)
- **물리 iPhone Safari 플레이테스트**: `TR.01`–`TR.05` 터치/HOLD/TRACE/DASH 손맛, PHANTOM 12종 실기기 메모리·가독성 — **전부 미수행**.
- **소유자 음악 청취 평가**: `TR.01`–`TR.05` 원곡 vs 재사용 인상 vs `TR.02 NEURO V2` 후보 A/B — **미수행**.
- **상업적 권리 확인 (출시 차단)**: `assets/audio/false-memory.mp3` (Google GenAI C2PA) 및 `assets/art/phantom-*` AI 생성 자산 — **미확인**.

---

## 2. 누적 개선 로드맵 (`RF-00` → `RF-05`)

| 단계 | 목표 | 핵심 작업 | 완료 게이트 |
|---|---|---|---|
| **`RF-00` · `RF-01`** | 기준선 정리 · 문서/감사 체계 | 8종 권위 문서 정립, `TR01–05` 감사, `experiments.js` 격리 **(PR #21 완료)** | `main` `6721608` 병합 완료 |
| **`RF-02`** | 3계층 구조 · 코어 계약 · 엔진 최적화 · 프리뷰 V2 | ① `src/core/{contracts,asset-lifecycle}.js` ② `resync-release.js` 트랙 의존 제거 ③ `session-controller.js` 분리 ④ `preview.html` V2+SFX 지원 ⑤ `RhythmV2.settle()`/`visible()`·Safari 터치 복구 최적화 ⑥ TR01–03 `art: 'module'` 이관 기반 ⑦ 실측 모바일 예산 게이트 전환 | 코어→트랙 역참조 0, 프리뷰 V2 동작, 전체 회귀 GREEN |
| **`RF-03`** | 음악적 인터랙션 & 창작 라이브러리 도약 | ① `musical-sfx.js` 재질별 트랜지언트·스테레오 패닝·보컬 카빙·HOLD 지속 공명 ② 클래식/V2 전곡 음악 타격음 연동 ③ `src/render/creative-lib.js` 및 `ResonanceField`·노트 시인성 업그레이드 | 전곡 고유 사운드/비주얼 공명 검증 |
| **`RF-04`** | 기존 5곡(`TR01–05`) 집중 리마스터 & V2 공정성 해소 | ① TR01–05 전용 `resync.js` 및 `presentation.js`/`art.js` 고도화 ② TR02(14)·TR04(5)·TR05(16) 기준 경로 피격 원인(수축 링·이동 레이저) 0으로 해소(위험 삭제 금지) ③ **소유자 청취/iPhone QA 체크리스트 준비** | 전곡 `validate-resync` `0 hits / 0 misses`, 브라우저 실동작 검증, 사람 QA 대기 |
| **`RF-05`** | `TR06–13` 제작 + 기존 곡 누적 역적용 & 출시 준비 | 공통 기반 위에서 신곡(`06`~`13`)과 기존 5곡 개선 병행, 권리 해소, 다국어·배포 마스터링 | 13곡 `RELEASE_READY` |

---

## 3. 열린 기존 PR 감사 및 처리 권고 (`[SOURCE]`)

| PR | 브랜치 / 파일 분석 (`gh pr view`) | 유지/이관 가치 및 권고 조치 |
|---|---|---|
| **#14** | `feat/phase-ix-0-audit-master-plan`<br>파일: `docs/audit/{01_PROJECT_AUDIT,02_CORE_GAME_DESIGN,03_GAME_SYSTEM_REDESIGN}.md`, `docs/audit/evidence/{chart-stats,score-sim}.mjs` | **Close 권고** — 초기 IX-0 감사 보고서와 일회성 분석 스크립트로, 현재 `tools/chart/cli.mjs`·`validate-resync-*.mjs` 및 RE:FOUNDATION 8종 문서 체계가 모든 기능을 흡수·대체함 |
| **#18** | `lab/ix-1-ab-foundation` (draft)<br>파일: `lab/*` (`input-router,tap-judge,world,run,fixture,transport`), `tools/lab-browser-smoke.mjs`, `docs/lab/*` | **Close / Archive 권고 (소유자 확인)** — B2 입력 라우터·정규화 월드 계측(`world.js`)·브라우저 스모크 설계는 이미 PR #19의 `src/engine/rhythm/`으로 승격·구현 완료됨. 단독 A/B 구형 비교 UI를 보존할 필요가 없다면 종료 권고 |

---

## 4. 진행 중 작업 현황 (`RF-02~04` 통합)

- 실시간 워크스트림별 책임자, 파일 소유권, 커밋 SHA, 실행된 테스트는 [`docs/re-foundation/RF-02-04-HANDOFF.md`](re-foundation/RF-02-04-HANDOFF.md)에서 관리한다.
