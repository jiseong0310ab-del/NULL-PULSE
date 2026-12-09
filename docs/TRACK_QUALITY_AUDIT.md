# NULL//PULSE — TRACK QUALITY & REPOSITORY AUDIT

> 기준 커밋: `re-foundation/rf-02-04-integrated` (`origin/main` `6721608` 기반 RF-02~04 통합 적용 후)
> 증거 규율: `[SOURCE]` 직접 코드·메타 확인 · `[EXECUTED]` 실제 명령 실행 결과 · `[HYPOTHESIS]` 정적 구조 추론 · `[HUMAN-ONLY]` 청취/실기기/법적 확인 필요.

---

## 1. 문서 ↔ 실제 코드 불일치 감사 (`[SOURCE]`)

| 문서 / 주장 | 실제 현재 구현 | 상태 |
|---|---|---|
| **`README.md` / 구형 `DEVELOPMENT_PROGRESS.md`** | 13곡 체계 중 **TR.01–05 전부 `playable` 및 RE:SYNC V2 활성**, `tracks:status`, `validate:all` 활성 | `CURRENT_STATUS.md` 권위 대시보드로 현행화 |
| **`docs/RESYNC_V2.md`** | `resync-release.js`가 **TR01–05 전곡 `TrackCapability.resync`** 기반으로 V2(`resync-1`) 활성화 (`?engine=classic` 보존) | `ARCHITECTURE.md`/`CAPABILITY_REGISTRY.md` 반영 |
| **`docs/TRACK_PRODUCTION_STANDARD.md` 3.5 MB 고정 제한** | `tools/track-gate.mjs`에서 `AUDIO_WARN_BYTES = 4.5 MB` + `AUDIO_HARD_CEILING_BYTES = 12 MB` + `AssetLifecycleManager` LRU로 전환 | RF-ADR-10 완료 |

---

## 2. 기술적 · 예술적 부채 해결 현황 (우선순위 순)

1. **`[해결 완료 — RF-02]` `src/app/game.js` 실험 분리 & `session-controller.js` 추출 (`[SOURCE]`)**: `experiments.js` + `SessionController` + `AssetLifecycleManager` + 9대 `src/core/contracts.js` 통합 완료.
2. **`[해결 완료 — RF-02/04]` 전 5곡 RE:SYNC V2 활성화 & `preview.html` V2+SFX 지원 (`[SOURCE]`)**: TR01–05 전곡이 전용 `resync.js` + `TRACK.resync`로 V2 실행 가능하며 `preview.html?track=...&engine=resync` 지원.
3. **`[해결 완료 — RF-02]` `resync-release.js` 트랙 직접 의존 제거 & TR01–03 `art: 'module'` 통합 (`[SOURCE]`)**: 전 5곡 `src/tracks/<id>/art.js` 모듈 플러그인 통일(레거시 `posters.js` 테스트 호환 유지).
4. **`[해결 완료 — RF-03]` 오디오·비주얼 공명 피드백 도약 (`[SOURCE]`)**: `musical-sfx.js` 5종 재질 트랜지언트·스테레오 패닝·`sustains` Map·TR05 보컬 커브·14성부 스틸링 및 `creative-lib.js`/`ResonanceField`/`onResonance`·노트 시인성 업그레이드 완료. (원곡 외 실제 샘플/스템 전환은 차기 과제.)
5. **`[해결 완료 — RF-04]` 프로파일 기반 V2 후보 충돌 35건 -> 0건 해소 (`[EXECUTED]`)**: 위험 0건 삭제로 TR02(14)·TR04(5)·TR05(16) 피격을 전용 `resync.js` 안무로 해소(**5곡 × 120런 `0 hits, 0 misses`**).
6. **`[해결 완료 — RF-02]` `RhythmV2` 핫패스 최적화 & iOS Safari 터치 복구 (`[SOURCE]`)**: `indexById`/`groups`/O(1) `settle()`/풀링 `visible(t)` + 지터/캔슬/블러/캡처 복구 구현 완료.
7. **`[미해결 — 소유자 청취 대기]` TR01↔TR02 음향 재료 중복 및 `synaptic-error-neuro-v2.mp3` 평가 (`[HUMAN-ONLY]`)**: 원곡/후보 A/B 모두 보존되어 있으며 사람 청취 승인 대기.
8. **`[미해결 — 열린 구 PR 정리]` PR #14 · PR #18 (`[SOURCE]`)**: 본 통합 PR 제출 후 소유자 판단으로 Close 권고(`CURRENT_STATUS.md` 참조).
9. **`[미해결 — 출시 차단]` 상용 권리 & 실기기 QA (`[HUMAN-ONLY]`)**: TR05 `false-memory.mp3` (Google GenAI C2PA, `license: 'unverified'`) 및 PHANTOM 12종 상업 권리 확인, **5곡 물리 iPhone Safari 플레이테스트 및 사람 청취 승인** 필수.

---

## 3. 저장소 모듈 · 에셋 · PR 분류 표

| 대상 | 분류 | 근거 및 조치 방향 |
|---|---|---|
| `src/core/{contracts,asset-lifecycle}.js` | **`KEEP / NEW`** | 공용 9대 계약 & 48 MB/128 MB 모바일 LRU 생명주기 |
| `src/engine/{conductor,audio-loader,sync-onset,tempo-map,anchor-tempo-map,stage}.js` | **`KEEP`** | 240Hz 시뮬레이션·디코더 보정·앵커 템포의 검증된 코어 |
| `src/engine/rhythm/*` | **`KEEP (REFINED)`** | O(1) `settle()`·풀링 `visible(t)`·`pickPulse` `startIndex`·Safari 입력 hardening 완료 |
| `src/engine/{pulse-sync,controls,scoring}.js` | **`KEEP (COMPAT)`** | `?engine=classic` 및 v3 기록 호환 유지 |
| `src/app/{session-controller,game,experiments,audio,musical-sfx}.js` | **`KEEP (REFACTORED)`** | `SessionController` 분리, 실험 격리, `sfxLimiter` + 5종 재질 SFX |
| `src/render/{creative-lib,arena-renderer,resync-notes,track-art,...}.js` | **`LIBRARY`** | `ResonanceField`·창작 프리미티브·향상된 노트 시인성 |
| `src/chart/resync-release.js` | **`KEEP (DECOUPLED)`** | `TrackCapability.resync` 기반 0-결합 라우터 |
| `assets/audio/candidates/synaptic-error-neuro-v2.mp3` | **`ISOLATE`** | A/B 비교 전용 격리 유지 `[HUMAN-ONLY]` |
| `PR #14` / `PR #18` | **`DEPRECATE / CLOSE 권고`** | RE:FOUNDATION 통합 작업으로 대체됨 |

---

## 4. 기존 5곡 (`TR.01`–`TR.05`) 개별 품질 감사 (`RF-02~04` 적용 후)

> **공통 주의**: 기술 구현·자동 120런 무피격 검증 완료(`TECHNICAL_IMPL ✓` · `PLAYABLE ✓`), 단 **`HUMAN_QA_PASSED` 및 `RELEASE_READY`는 실기기/청취/권리 확인 전까지 미완료**로 분리 유지한다.

- **TR.01 `LOST SIGNAL`**: 전용 `LOST_SIGNAL_RESYNC` (`ls-resync-pilot-7`, `recordIdentity` 불변), 모듈형 `art.js`, cyan `onResonance`, MIDI/role 메타 완비 (`[EXECUTED]` 24/24 0 hits). `[HUMAN-ONLY]` iPhone 입문 손맛·마스터링 청취 대기.
- **TR.02 `SYNAPTIC ERROR`**: 전용 `synaptic-error/resync.js` (`se-resync-v1-acbd521a0be66c45`, 14 hits→**0 hits**), 모듈형 `art.js` (`SYNAPSE nn/28` 보존), `onResonance` 완료. `[HUMAN-ONLY]` 원곡 vs `NEURO V2` 청취 비교 & 실기기 확인 대기.
- **TR.03 `AFTERLIGHT`**: 전용 `afterlight/resync.js` (`al-resync-candidate-7-394d7579ddb8ec29`), 모듈형 `art.js` (노-골드-온-페이퍼 대비 검증), `onResonance` 완료 (`[EXECUTED]` 24/24 0 hits). `[HUMAN-ONLY]` 유리벨/합창 청취 & 실기기 확인 대기.
- **TR.04 `ZERO DIVISION`**: 전용 `zero-division/resync.js` (`zd-resync-v2-1`, EXPERT 레이저/슬라이딩 5 hits→**0 hits**), `creative-lib.js` 기반 `art.js` 고도화, `onResonance` 완료. `[HUMAN-ONLY]` 180 BPM 7/8+5/8 실기기 체감 대기.
- **TR.05 `FALSE MEMORY` (+ PHANTOM)**: 전용 `false-memory/resync.js` (`fm-resync-v2-2f800e4dfaee2bb7`, 수축 링 16 hits→**0 hits**), F minor 검출 MIDI/보컬 커브, Abstract/PHANTOM 공통 `onResonance` 완료. **`[HUMAN-ONLY]` 음원/PHANTOM AI 12종 상업 권리 확인 전 `RELEASE_READY` 차단 유지**.
