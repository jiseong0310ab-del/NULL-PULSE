# NULL//PULSE — CURRENT STATUS & RE:FOUNDATION ROADMAP

> Historical RF baseline below; for the latest consolidated 2026-12-10 development status, see [DEVELOPMENT_CHECKPOINT_2026-12-10.md](DEVELOPMENT_CHECKPOINT_2026-12-10.md) and [TITLE production contract](title/README.md). Do not use old SHAs or deployment statements as live status.

> 기준선: `origin/main` = `6721608` (PR #21 병합 후) · 통합 작업 브랜치: `re-foundation/rf-02-04-integrated`
> 작업 복구/인계 문서: [`docs/re-foundation/RF-02-04-HANDOFF.md`](re-foundation/RF-02-04-HANDOFF.md)
> 원칙: 소스 구현 상태, 자동 검증(CI/로컬), 프리뷰 배포, 사람·실기기·권리 승인을 **절대 혼합하지 않고 분리 보고**한다.

---

## 1. 영역별 현황 대시보드

### A. 소스 구현 상태 (`[SOURCE]`)
| 항목 | 현재 상태 | 비고 |
|---|---|---|
| **플레이 가능 트랙 (TR01–05)** | **5곡 전부 `playable` · 전곡 RE:SYNC V2(`resync-1`) + `art: 'module'` 활성** | 전용 `resync.js`, `TRACK.resync`, `art.js`, `onResonance` 완료; `?engine=classic` 및 v3 기록 보존 |
| **신규 트랙 (TR06–13)** | **`concept` (`stage: 'P0'`) — 누적 병렬 정책** | 공통 기반 안정 후 기존 5곡 고도화와 병행 가능 (`RF-02~04` PR 범위 외 보존) |
| **공용 코어 · 성능 · 오디오 · 아트** | **`RF-02` + `RF-03` + `RF-04` 소스 통합 완료** | `contracts.js`, `asset-lifecycle.js`, `session-controller.js`, 0-결합 `resync-release.js`, O(1) `settle()`, Safari 입력 hardening, `musical-sfx` 5재질/보컬커브, `creative-lib.js`/`ResonanceField`, `preview.html` V2+SFX |
| **TR05 `PHANTOM` & TR02 `NEURO V2` 파일럿** | **격리 보존 완료 (`?phantom=1` / `?audio-candidate=1`)** | 기본 비활성; `runRecordPolicy()`로 정식 기록 격리 |

### B. 자동 검증 · CI 상태 (`[REPORTED]` + `[EXECUTED]`)
| 검증 항목 | 상태 | 근거 |
|---|---|---|
| **PR #21 CI (`6721608` 병합)** | **10/10 CI 체크 GREEN** | `[REPORTED]` Fast checks, Full suite, Chromium smoke, 5곡 Reachability `SUCCESS` |
| **로컬 통합 테스트 (Wave 4 `re-foundation/rf-02-04-integrated`)** | **전 검증 GREEN (0 fail)** | `[EXECUTED]` `npm test` `398` (`395` pass, `0` fail, `3` skipped `build/*.wav`) · `validate-resync-catalog` `120/120` `0 hits/0 misses` · `validate-resync-pilot` `24/24` · `tracks:status` exit `0` · [`RF-02-04-HANDOFF.md`](re-foundation/RF-02-04-HANDOFF.md) |

### C. 프리뷰 / 운영 배포 상태
- **Production (`main` / Vercel)**: PR #21 병합 기준 `6721608`. 통합 브랜치 `re-foundation/rf-02-04-integrated`는 승인 전 **자동 병합/운영 배포 금지**.

### D. 사람 · 실기기 · 권리 게이트 (`[HUMAN-ONLY]` — **미완료**)
- **물리 iPhone Safari 플레이테스트**: `TR.01`–`TR.05` 터치/HOLD/TRACE/DASH 손맛, PHANTOM 12종 실기기 메모리·가독성 — **전부 미수행**.
- **소유자 음악 청취 평가**: `TR.01`–`TR.05` 원곡 vs 재사용 인상 vs `TR.02 NEURO V2` 후보 A/B — **미수행**.
- **상업적 권리 확인 (출시 차단)**: `assets/audio/false-memory.mp3` (Google GenAI C2PA) 및 `assets/art/phantom-*` AI 생성 자산 — **미확인**.

---

## 2. 누적 개선 로드맵 (`RF-00` → `RF-05`)

| 단계 | 목표 | 핵심 작업 | 상태 |
|---|---|---|---|
| **`RF-00` · `RF-01`** | 기준선 정리 · 문서/감사 체계 | 8종 권위 문서 정립, `TR01–05` 감사, `experiments.js` 격리 | **PR #21 완료** (`main` `6721608`) |
| **`RF-02`** | 3계층 구조 · 코어 계약 · 엔진 최적화 · 프리뷰 V2 | `contracts`/`asset-lifecycle`/`session-controller`, `resync-release` 0-결합, `preview.html` V2+SFX, `RhythmV2` 최적화·Safari 복구, TR01–05 `art: 'module'`, 12 MB 예산 전환 | **본 통합 PR (`RF-02~04`) 구현 완료** |
| **`RF-03`** | 음악적 인터랙션 & 창작 라이브러리 도약 | `musical-sfx` 5재질·패닝·보컬커브·14성부 스틸링·HOLD `sustains`, `creative-lib.js`/`ResonanceField`/`onResonance`, 노트 문법 고도화 | **본 통합 PR (`RF-02~04`) 구현 완료** |
| **`RF-04`** | 기존 5곡(`TR01–05`) 집중 리마스터 & V2 공정성 해소 | 전 5곡 수작업 `resync.js` + `art.js` + `onResonance`, TR02/04/05 35건 피격 **0 hits / 0 misses** 해소(위험 보존) | **구현/120런 완료 · 사람 QA 대기** |
| **`RF-05`** | `TR06–13` 제작 + 기존 곡 누적 역적용 & 출시 준비 | 공통 기반 위 신곡(`06`~`13`) 병행, 권리 해소, 실기기 마스터링 | 예정 |

---

## 3. 열린 기존 PR 감사 및 처리 권고 (`[SOURCE]`)

| PR | 브랜치 / 파일 분석 (`gh pr view`) | 유지/이관 가치 및 권고 조치 |
|---|---|---|
| **#14** | `feat/phase-ix-0-audit-master-plan`<br>파일: `docs/audit/{01_PROJECT_AUDIT,02_CORE_GAME_DESIGN,03_GAME_SYSTEM_REDESIGN}.md`, `docs/audit/evidence/{chart-stats,score-sim}.mjs` | **Close 권고** — 초기 IX-0 감사 보고서와 일회성 분석 스크립트로, 현재 `tools/chart/cli.mjs`·`validate-resync-*.mjs` 및 RE:FOUNDATION 8종 문서 체계가 모든 기능을 흡수·대체함 |
| **#18** | `lab/ix-1-ab-foundation` (draft)<br>파일: `lab/*` (`input-router,tap-judge,world,run,fixture,transport`), `tools/lab-browser-smoke.mjs`, `docs/lab/*` | **Close / Archive 권고 (소유자 확인)** — B2 입력 라우터·정규화 월드 계측(`world.js`)·브라우저 스모크 설계는 이미 PR #19의 `src/engine/rhythm/`으로 승격·구현 완료됨. 단독 A/B 구형 비교 UI를 보존할 필요가 없다면 종료 권고 |

---

## 4. 진행 중 작업 현황 (`RF-02~04` 통합)

- 실시간 워크스트림별 책임자, 파일 소유권, 커밋 SHA, 실행된 테스트는 [`docs/re-foundation/RF-02-04-HANDOFF.md`](re-foundation/RF-02-04-HANDOFF.md)에서 관리한다.
