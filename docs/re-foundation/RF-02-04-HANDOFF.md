# NULL//PULSE — RE:FOUNDATION RF-02~04 HANDOFF & EXECUTION TRACKER

> **기준 커밋 (`origin/main`)**: `6721608a670d88d012ba6b543c4067c49335d4a1` (PR #21 병합 완료)
> **통합 작업 브랜치**: `re-foundation/rf-02-04-integrated`
> **작성/유지**: 총괄 오케스트레이터 (`WAVE 0` 착수)

---

## 1. 작업 그래프 & 워크스트림 파일 소유권

```text
  [WAVE 0] 기준선 + 정책 개정 + src/core/{contracts,asset-lifecycle}.js (Main Orchestrator)
     │
     ├──▶ [WAVE 1 · 병렬 4트랙]
     │     ├─ WS-A (ws-a-architecture) : resync-release.js, session-controller.js, game.js, preview.html, track-gate.mjs, tests/audio.test.mjs, tests/architecture-contracts.test.mjs
     │     ├─ WS-B (ws-b-engine)       : src/engine/rhythm/{engine,contact-router,input,pulse,trace}.js, tests/engine-perf-input.test.mjs
     │     ├─ WS-C (ws-c-music)        : src/app/{musical-sfx,audio}.js, tests/musical-sfx.test.mjs
     │     └─ WS-E (ws-e-art-lib)      : src/render/{creative-lib,resync-notes,arena-renderer}.js, tests/creative-lib.test.mjs
     │
     ▼  (Wave 1 통합 게이트: npm test + tracks:status)
     │
     ├──▶ [WAVE 2 · 병렬 5곡 통합 리마스터]
     │     ├─ WS-TR01/03 (ws-track-01-03) : src/tracks/{lost-signal,afterlight}/{resync,presentation,art,track,manifest}.js
     │     ├─ WS-TR02    (ws-track-02)    : src/tracks/synaptic-error/{resync,presentation,art,track,manifest}.js
     │     ├─ WS-TR04    (ws-track-04)    : src/tracks/zero-division/{resync,presentation,track,manifest}.js
     │     └─ WS-TR05    (ws-track-05)    : src/tracks/false-memory/{resync,presentation,track,manifest}.js
     │
     ▼  (Wave 2 전곡 0 hits / 0 misses 게이트)
     │
     └──▶ [WAVE 3 통합] → [WAVE 4 전체 검증 + 브라우저 QA] → [WAVE 5 단일 통합 PR]
```

> **환경 투명성 메모**: 현재 실행 환경은 브랜치 워크트리 분리가 아닌 공용 워크스페이스(`inherit`) 기반이므로, 모든 병렬 서브에이전트는 **100% 비중첩 파일 소유권**으로 격리하여 충돌·덮어쓰기를 방지한다.

---

## 2. 단계별 진행 상태

### 완료된 구현
- **WAVE 0**:
  - `origin/main` (`6721608`) 기준 `re-foundation/rf-02-04-integrated` 브랜치 생성.
  - 소유자 결정(`2.1` 용량 집착 폐기·실측 예산, `2.2` TR06–13 동결 폐기·누적 병렬화, `2.3` 기술 vs 표현 구분)을 `DESIGN_BIBLE.md`, `CURRENT_STATUS.md`, `TRACK_PRODUCTION_STANDARD.md`, `DECISION_LOG.md`(`RF-ADR-08..11`)에 반영.
  - 기존 PR #14/#18 코드·문서 감사 완료(`CURRENT_STATUS.md` 기록).
  - Wave 2 피격 사전 진단 완료 (`validate-resync-catalog` 원인: TR02 14건 = SWITCH 회전/스위프 레이저 및 링, TR04 5건 = EXPERT 레이저/슬라이딩 레이저 `t=42.47, 75.80`, TR05 16건 = 수축 링 내부 착지).
  - `src/core/contracts.js` (9대 공용 계약) & `src/core/asset-lifecycle.js` (`AssetLifecycleManager`) 구현 완료.

### 진행 중 / 예정
- **WAVE 1 완료 (`WS-A / WS-B / WS-C / WS-E`)**:
  - `WS-A`: `resync-release.js` 역량(`track.resync`) 우선 해석, `src/app/session-controller.js` 추출 및 `game.js` 연동, `preview.html` RE:SYNC V2 + `musical-sfx` 지원, `tools/track-gate.mjs` 모바일 자원 예산(`AUDIO_WARN_BYTES = 4.5 MB`, `AUDIO_HARD_CEILING_BYTES = 12 MB`), `tests/audio.test.mjs` 및 `tests/architecture-contracts.test.mjs` 구축.
  - `WS-B`: `RhythmV2` (`indexById`, `groups`, `settle()` O(1) 순차/O(N) 역순 폴백, `visible()` 풀), `pickPulse` `startIndex`, `TraceCoverage` `indexById`, `contact-router.js`/`input.js` iOS Safari 지터/캔슬/블러/캡처 복구, `tests/engine-perf-input.test.mjs` 구축.
  - `WS-C`: `musical-sfx.js` 5종 재질 트랜지언트·스테레오 패닝·`sustains` Map 수명주기(`releaseSustain`/`resetSustains`)·TR05 보컬 커브·클래식 액션 매핑·동시발음 `<= 14` 보이스 스틸링, `audio.js` 정지/블러 정리, `tests/musical-sfx.test.mjs` 구축.
  - `WS-E`: `src/render/creative-lib.js` 공용 창작 프리미티브 + `ResonanceField`, `arena-renderer.js` `resonate()` + `presentation.onResonance` 훅 연동, `resync-notes.js` FLOW 셰브론·HOLD/TRACE 록 헤일로·테이퍼드 워프 티어 업그레이드, `tests/creative-lib.test.mjs` 구축.
- **WAVE 2 완료 (`TR01`–`TR05` 수작업 RE:SYNC V2 · 모듈형 아트 · 공명 연동)**:
  - `TR01 (lost-signal)` & `TR03 (afterlight)`: `LOST_SIGNAL_RESYNC` (`ls-resync-pilot-7`)·`AFTERLIGHT_RESYNC` (`al-resync-candidate-7-394d7579ddb8ec29`) 역량 연결, `midi`/`role`/`intensity`/`cadence` 메타데이터 추가, 모듈형 `art.js` (`art: 'module'`) 신설, `presentation.onResonance` 연동.
  - `TR02 (synaptic-error)`: `src/tracks/synaptic-error/resync.js` (`se-resync-v1-acbd521a0be66c45`, `SYNAPTIC_ERROR_RESYNC`) 구축 및 `pathSafe4` 조기/지연 출발·체공 Lookahead 강화로 기존 14건 피격 **0 hits / 0 misses** 완전 해소(위험 0건 삭제), `src/tracks/synaptic-error/art.js` (`art: 'module'`, `SYNAPSE nn/28` 보존) 및 `presentation.onResonance` 연동.
  - `TR04 (zero-division)`: `src/tracks/zero-division/resync.js` (`zd-resync-v2-1`, `ZERO_DIVISION_RESYNC`) 연결 및 `art.js` `creative-lib.js` 고도화, `presentation.onResonance` 추가 (기존 5건 피격 **0 hits / 0 misses** 해소).
  - `TR05 (false-memory)`: `src/tracks/false-memory/resync.js` (`fm-resync-v2-2f800e4dfaee2bb7`, `FALSE_MEMORY_RESYNC`) 구축으로 수축 링 내부·체공 피격 16건 **0 hits / 0 misses** 해소(모든 RECALL 링/빔 보존), F minor 검출 음고/보컬 메타데이터 및 Abstract/PHANTOM 공통 `onResonance` 연동 (`source: 'external'`, `license: 'unverified'` 유지).
- **WAVE 3 완료 (아키텍처 0-결합 · 카탈로그 검증 · 문서 동기화)**:
  - `src/chart/resync-release.js` 내 트랙 직접 import·`LEGACY_VERSIONS`·Wave 1 폴백 완전 제거 (`../tracks/registry.js` 경계만 유지).
  - `tools/validate-resync-catalog.mjs`, `tests/resync-catalog.test.mjs`, `tests/resync-record-identity.test.mjs`(15개 난이도 백업/복원), `tests/architecture-contracts.test.mjs`(5곡 역량/아트/0-결합 경계 검증), `tools/resync-browser-smoke.mjs`(5곡 V2 검증) 현행화.
  - `CAPABILITY_REGISTRY.md`, `ARCHITECTURE.md`, `TRACK_QUALITY_AUDIT.md`, `CURRENT_STATUS.md` 동기화.
- **WAVE 4 완료 (전체 회귀 검증 · 120런 카탈로그 검증 · 라이브 브라우저 QA)**:
  - 전 파일(`src/`, `tools/`, `tests/` `.js`/`.mjs`) 문법 검사, `npm run tracks:status`, `validate-resync-pilot` (24/24), `validate-resync-catalog` (120/120 `0 hits, 0 misses`), 전체 `npm test` (`398` tests — `395` pass, `0` fail, `3` pre-existing WAV skip) 모두 exit `0` 통과.
  - 로컬 정적 서버(`http://127.0.0.1:3000`)에서 Title/Library 5곡(모듈 커버·배경·`RE:SYNC` 배지·TR02 A/B·TR05 PHANTOM 토글·라이브 스테이지), `preview.html?track=zero-division&difficulty=hard&engine=resync` (V2↔Classic 토글·DASH·오디오 로드), `tools/posters.html` 31캔버스 실브라우저 QA 수행 (`[BROWSER_HOST_FACTS]`: `visited_origins: http://127.0.0.1:3000`, `blocked_origins: none`, `latest_screenshot: final_step_75.png`).
- **WAVE 5 완료 (단일 통합 PR 제출 및 인계)**:
  - 자동 머지/배포 없이 `re-foundation/rf-02-04-integrated` -> `main` 단일 통합 PR 제출.

---

## 3. 공통 인터페이스 변경 이력
- `src/core/contracts.js` 신설 (`createPlayerFeedbackEvent`, `validateTrackCapability`, `ASSET_STATES` 등 9종 계약).
- `src/core/asset-lifecycle.js` 신설 (`AssetLifecycleManager` — `48 MB` 경고, `128 MB` 상한 LRU).
- `src/app/session-controller.js` 신설 (`SessionController`, normalized feedback 파이프라인, `AssetLifecycleManager` 통합).
- `src/render/creative-lib.js` 신설 (`ResonanceField` + 공용 그래픽/배경 합성 프리미티브); `ArenaRenderer.prototype.resonate()` + `presentation.onResonance` 추가.
- `src/app/musical-sfx.js`: `sustains`, `releaseSustain`, `resetSustains`, `stopAll`, 5종 재질 버퍼, TR05 `vocalCarve` 추가.
- `src/tracks/{01..05}/`: 전 5곡 `track.resync` 역량 연결, `manifest.art = 'module'`, `manifest.resyncVersion` 선언, `presentation.onResonance` 구현.

---

## 4. 실제 실행한 테스트 및 진단 (`[EXECUTED]`)
- Baseline `origin/main` (`6721608`): PR #21 GitHub Actions 10/10 CI 성공 `[REPORTED]`.
- 초기 `node tools/validate-resync-catalog.mjs` 진단 `[EXECUTED]`: TR02 `14 hits`, TR04 `5 hits`, TR05 `16 hits` (해결 전).
- Wave 1 게이트 (`task-696`) `[EXECUTED]`: 9개 스위트 `126` subtests — `123` pass, `0` fail, `3` skipped; `tracks:status` exit `0`; `validate-resync-pilot` `24/24` exit `0`.
- Wave 2 게이트 (`task-873`) `[EXECUTED]`: 5곡 × 5파일 `node --check` exit `0`, 120런 `0 hits, 0 misses`, 7종 회귀 테스트 `39/39` pass.
- Wave 3 게이트 (`task-908`) `[EXECUTED]`: `architecture-contracts` + `resync-catalog` + `resync-record-identity` **`18/18` pass, `0` fail** (5곡 × 15난이도 `recordIdentity` 및 백업/복원 검증 포함).
- **Wave 4 최종 전체 검증 (`task-934`, `task-951`) `[EXECUTED]`**:
  - `for f in $(find src tools tests -name '*.js' -o -name '*.mjs'); do node --check "$f"; done`: `SYNTAX_ALL_OK` (exit `0`).
  - `npm run tracks:status`: exit `0` (`01`–`05` `playable` `P0–P4 ✓ done`; `06`–`13` `concept`).
  - `node tools/validate-resync-pilot.mjs`: exit `0` (`PILOT_24_OK`, 24/24 runs `0 hits, 0 misses`).
  - `node tools/validate-resync-catalog.mjs`: exit `0` (`validate-resync-catalog OK: runs=120, totalHits=0, totalMisses=0`).
  - `npm test`: exit `0` — **`398` tests: `395` pass, `0` fail, `3` skipped** (기존 `tests/audio.test.mjs` 미렌더 WAV 3건 스킵: `build/lost-signal.wav`, `build/synaptic-error.wav`, `build/afterlight.wav` not rendered).
  - 라이브 브라우저 QA (`browser` subagent, `http://127.0.0.1:3000`): `[BROWSER_HOST_FACTS]` `visited_origins: http://127.0.0.1:3000`, `blocked_origins: none`, `latest_screenshot: final_step_75.png` 확인; 0 `console.error`/0 `pageerror` 보고(Playwright `tools/resync-browser-smoke.mjs`는 로컬 Playwright 패키지 미설치로 CI에서 실행 예정 `[REPORTED]`).

---

## 5. 발견된 문제 & 사람/실기기/권리 게이트 (`[HUMAN-ONLY]` — 출시 차단 유지)
1. **TR05 상업적 권리 미확인 (`RELEASE_READY` 차단)**: `assets/audio/false-memory.mp3` (Google GenAI C2PA / SynthID) 및 `assets/art/phantom-*` AI 이미지 12종의 상업 이용 권리는 미확인(`source: 'external'`, `license: 'unverified'`).
2. **음원 청취 및 A/B 선택 미수행 (`[HUMAN-ONLY]`)**: TR01–05 원곡 믹스, `musical-sfx` 5종 재질/보컬 커브 청감, TR02 `ORIGINAL` vs `NEURO V2` 선택은 소유자 청취 검수 필수.
3. **물리 iPhone Safari 실기기 플레이테스트 미수행 (`[HUMAN-ONLY]`)**: 5곡 멀티터치 HOLD/TRACE/FLOW/PULSE/DASH 손맛, iOS 사파리 지터 필터 감도, PHANTOM 12종 실기기 GPU/메모리 안정성 실측 필수.
4. **보조 참고 (`[SOURCE]`)**: `tools/posters.html`은 현재 `TITLE` + `TR.01`–`TR.03` 중심 카드를 렌더링하며 TR04/TR05 앨범 커버는 메인 앱 라이브러리에서 검증됨. 구형 PR `#14`, `#18`은 소유자 확인 후 종료 권고.
