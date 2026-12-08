# NULL//PULSE — CURRENT STATUS & RE:FOUNDATION ROADMAP

> 기준선: `origin/main` = `a366064` · 작업 브랜치: `re-foundation/rf-00-02`
> 원칙: 소스 구현 상태, 자동 검증(CI/로컬), 프리뷰 배포, 사람·실기기·권리 승인을 **절대 혼합하지 않고 분리 보고**한다.

---

## 1. 영역별 현황 대시보드

### A. 소스 구현 상태 (`[SOURCE]`)
| 항목 | 현재 상태 | 비고 |
|---|---|---|
| **플레이 가능 트랙 (TR01–05)** | **5곡 전부 `playable`** | TR01/03 = RE:SYNC V2 (`resync-1`), TR02/04/05 = Classic (`PulseSync`) |
| **신규 트랙 (TR06–13)** | **`concept` (`stage: 'P0'`) 동결** | `TR01–05` 품질 게이트 전 제작 착수 금지 |
| **문서 체계 (`RF-00`~`RF-01`)** | **RE:FOUNDATION 8종 권위 문서 정립** | `DESIGN_BIBLE`, `ARCHITECTURE`, `QUALITY_STANDARD`, `CAPABILITY_REGISTRY`, `TRACK_PRODUCTION_STANDARD`(개정), `TRACK_QUALITY_AUDIT`, `CURRENT_STATUS`, `DECISION_LOG` |
| **코어 경계 정리 (`RF-02 starter`)** | **실험 파일럿 분리 & SFX 리미터 적용** | `src/app/game.js`의 트랙 직접 import 제거 → `src/app/experiments.js` 단일 격리 + `GameAudio.sfxLimiter` 추가 |
| **TR05 `PHANTOM` 파일럿** | **12종 레퍼런스 자산 구현 완료 (`?phantom=1`/토글)** | PR #20 병합 완료; 기본 비활성(추상 모드 보존) |
| **TR02 `NEURO V2` 음원 후보** | **A/B 파일럿 격리 구현 (`?audio-candidate=1`/토글)** | 원곡 MP3 100% 보존; 기록 저장 자동 차단 |

### B. 자동 검증 · CI 상태 (`[REPORTED]` + `[EXECUTED]`)
| 검증 항목 | 상태 | 근거 |
|---|---|---|
| **`npm run tracks:status`** | **PASS (`playable 5`, 13/13 스키마 일치)** | `[EXECUTED]` `origin/main` `a366064` 및 본 PR 최종 검증에서 확인 |
| **`node tools/validate-resync-pilot.mjs`** | **PASS (TR01 V2: 24/24 `hits:0, missed:0`)** | `[EXECUTED]` 4개 필드 × 3난이도 × 유/무 위험 |
| **`node tools/validate-resync-catalog.mjs`** | **진단 완료** (`afterlight` 0 hits · `se` 14 · `zd` 5 · `fm` 16) | `[EXECUTED]` TR02/04/05는 V2 본편 전환 전 채보 수작업 보완 필요 |
| **`npm test` / 신규 `tests/experiments-isolation.test.mjs`** | **본 PR 통합 실행 결과 별도 기재** | `[EXECUTED]` 결과는 PR 본문 및 최종 인계에 정확한 수치 표기 |
| **Playwright 브라우저 스모크 (`resync-browser.yml`)** | **로컬 미실행 (node_modules 미포함) / PR CI 자동 검증 대기** | `[REPORTED]` `main` 이전 커밋(`911cedb`) 성공 이력; 본 PR 푸시 시 GitHub Actions 실행 |

### C. 프리뷰 / 운영 배포 상태
- **Production (`main` / Vercel)**: PR #19·#20 기준 `a366064` 상태. 본 PR(`re-foundation/rf-00-02`)은 아직 검토 전이므로 **자동 병합/운영 배포 금지**.

### D. 사람 · 실기기 · 권리 게이트 (`[HUMAN-ONLY]` — **미완료**)
- **물리 iPhone Safari 플레이테스트**: `TR.01`–`TR.05`, RE:SYNC 터치/HOLD/TRACE/DASH 손맛, PHANTOM 12종 메모리·가독성 — **전부 미수행**.
- **소유자 음악 청취 평가**: `TR.01`–`TR.05` 원곡 vs 재사용 인상 vs `TR.02 NEURO V2` 후보 A/B — **미수행**.
- **상업적 권리 확인 (출시 차단)**: `assets/audio/false-memory.mp3` (Google GenAI C2PA) 및 `assets/art/phantom-*` AI 생성 자산 — **미확인**.

---

## 2. 누적 개선 로드맵 (`RF-00` → `RF-05`)

| 단계 | 목표 | 핵심 작업 | 완료 게이트 |
|---|---|---|---|
| **`RF-00`** | 기준선 정리 & 문서 아키텍처 | `origin/main` 불일치 감사, 8종 권위 문서 체계 구축, 구형 문서 정리 **(본 PR 완료)** | `git` 기준선·문서 일관성 검증 |
| **`RF-01`** | 역량 인벤토리 & 5곡 감사 | `CAPABILITY_REGISTRY` & `TR01–05` ART/MUSIC/GAME 감사 완료 **(본 PR 완료)** | 증거 기반 감사·분류표 확정 |
| **`RF-02`** | 3계층 구조 정비 & 도구 정합 | **Phase 1 (본 PR)**: `experiments.js` 분리 + `sfxLimiter` + 경계 테스트.<br>**Phase 2 (다음)**: ① `preview.html`에 V2(`bindResync`, `resync-notes`, `musical-sfx`) 연결 ② `resync-release.js`의 트랙 직접 import 제거 ③ `RhythmV2.settle()`/`visible()` 핫패스 최적화 ④ TR01–03 아트를 `art: 'module'`로 점진 이관 ⑤ `track-gate.mjs` 모바일 예산 기준 현실화 | 코어→트랙 역참조 0, 프리뷰에서 V2/클래식 모두 테스트 가능, 전체 회귀 GREEN |
| **`RF-03`** | 게임성·사운드·시각 표현력 도약 | ① 클래식→V2 전환 준비 + `musical-sfx` 전 트랙/프리뷰 공용화 및 음색 믹스 업그레이드(스템/레이어 옵션 검토) ② 노트 타격 VFX/코어 공명 표현 고도화 ③ 큰 화면(데스크톱/iPad) 공정성·시인성 보강 | 내부 플레이감·시청각 피드백 루프 대폭 향상 |
| **`RF-04`** | 기존 5곡(`TR01–05`) 집중 리마스터 & 실기기 게이트 | ① 소유자 청취 비교(특히 TR02 원곡 vs `neuro-v2`) 후 음원 확정 ② TR02/04/05 수작업 V2 채보 완성(TR04 7/8·5/8 칸 직행, TR05 보컬 밀착) ③ `validate-resync` 전곡 `0 hits` ④ TR05 PHANTOM 모바일 메모리/가독성 튜닝 ⑤ **소유자 iPhone 실기기 QA 통과** | 5곡 전부 `ARTISTIC_PASS` + `HUMAN_QA_PASSED` |
| **`RF-05`** | `TR06–13` 제작 재개 & 상용 출시 준비 | Wave별 제작(`06` → `07–09` → `10–13`), 13곡 서사 완결, **TR05·PHANTOM 권리 해소/대체**, 다국어·접근성·결제·배포 마스터링 | 13곡 `RELEASE_READY` |

---

## 3. 열린 기존 PR 처리 권고

| PR | 브랜치 / 제목 | 현재 상태 | 권고 조치 |
|---|---|---|---|
| **#14** | `feat/phase-ix-0-audit-master-plan` (`Feat/phase ix 0 audit master plan`) | Open (non-draft, 2026-12-08) | **Close 권고** — PR #19/#20 병합 및 RE:FOUNDATION 문서 체계로 완전히 대체됨 |
| **#18** | `lab/ix-1-ab-foundation` (`IX-1 E01 — isolated A/B input lab`) | Open (draft, 2026-12-08) | **Archive / Close 검토** — PR #19에서 V2 입력·스테이지가 이미 통합되었으므로 실험 보관 목적만 남았는지 소유자 결정 필요 |

---

## 4. 바로 이어서 수행할 다음 작업 (`RF-02 Phase 2`)

1. **`preview.html` RE:SYNC V2 + `musical-sfx` 통합**: TR01·TR03 및 쇼케이스/후보 채보를 개발 프리뷰에서 바로 연주·파형 탐색·SFX 테스트할 수 있게 연결 (`preview.html`의 `invertAt` 크래시 재발 방지 포함).
2. **`src/chart/resync-release.js` 탈결합 & `RhythmV2` 핫패스 최적화**: `resync-release.js`가 특정 트랙 파일을 하드코딩 import하지 않도록 트랙 메타/번들 계약으로 넘기고, `RhythmV2`의 프레임당 할당과 `settle()` 전체 스캔 제거.
3. **소유자 청취 & iPhone 실기기 세션 준비**: TR02 원곡 vs `NEURO V2` 음원 비교 및 TR05 PHANTOM 실기기 메모리/시인성 체크리스트 진행.
