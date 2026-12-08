# NULL//PULSE — ARCHITECTURE & DESIGN DECISION LOG

> 상태: **AUTHORITATIVE (`RE:FOUNDATION`)**
> 목적: 주요 설계 결정, 대안 비교, 근거 및 되돌림 비용을 기록한다.

---

### `RF-ADR-01` — 구형 인위적 제약(단일 용량 상한·코드 전용 아트·속도 우선) 해제
- **결정**: 3.5 MB 고정 상한 중심 사고, 코드 전용 그래픽 고집, 에셋/라이브러리 무조건 배제, 테스트 수치 = 완성 관행을 폐기하고 `ART / MUSIC / GAME` 완성도를 최우선 기준으로 삼는다. 단, 모바일 실제 메모리·로딩 안정성·프레임 예산을 실질적 상한으로 둔다.
- **대안**: 기존 Phase I–VI 규칙(코드 전용 그림 + ≤3.5 MB 엄격 제한) 고수 — 이 경우 TR05 PHANTOM 고해상도 플레이트나 고비트레이트 스템/음원 경쟁력이 막힌다.
- **영향**: `tools/track-gate.mjs`의 `MAX_AUDIO_BYTES = 3.5e6`은 호환성을 위해 당분간 유지하되 `RF-02 Phase 2`에서 경고/프로파일 기반 예산으로 전환한다.

### `RF-ADR-02` — 3계층 누적 아키텍처 점진적 리팩터링
- **결정**: 대규모 디렉터리 일괄 이동이나 전면 재작성 대신 **`UNIVERSAL CORE` → `SHARED CREATIVE LIBRARY` → `TRACK-SPECIFIC CONTENT`** 의 3계층 의존 규칙을 세우고, 경계 위반을 안전한 작은 PR 단위로 해소한다.
- **근거**: 현재 5곡과 41개 이상의 테스트 스위트가 안정 동작 중이므로, 한 번에 폴더를 뒤집으면 회귀와 머지 충돌 위험만 커진다.
- **실행**: 본 PR(`RF-02 starter`)에서 `src/app/game.js`의 트랙별 직접 import 5종을 `src/app/experiments.js`로 분리하는 첫 단계를 완료했다.

### `RF-ADR-03` — 5단계 분리 성숙도 모델 및 증거 표기 강제
- **결정**: 모든 트랙·시스템 상태를 `TECHNICAL_IMPL` / `PLAYABLE` / `ARTISTIC_PASS` / `HUMAN_QA_PASSED` / `RELEASE_READY` 5단계로 분리하고, 모든 문서와 보고에 `[SOURCE]` / `[EXECUTED]` / `[REPORTED]` / `[HYPOTHESIS]` / `[HUMAN-ONLY]` 태그를 적용한다.
- **근거**: 과거 `tracks:status`의 `done` 표시나 헤드리스 Chromium 통과가 "음악이 좋고 손맛이 검증됐다"는 착시를 유발했다.

### `RF-ADR-04` — 실험 파일럿 단일 격리 (`src/app/experiments.js`) 및 기록 정책 단일화
- **결정**: 쇼케이스(TR01/03/04), 음원 A/B(TR02 `neuro-v2`), 시각 파일럿(TR05 `PHANTOM`)의 상태·URL 쿼리·사전 로딩·비저장 규칙(`runRecordPolicy`)을 `src/app/experiments.js` 한 모듈에 캡슐화한다.
- **효과**: ① `src/app/game.js`가 특정 트랙 내부 파일에 의존하지 않음 ② `?phantom=0`일 때 불필요한 대용량 PNG/JPG 프리로드 방지 ③ 실험 모드 플레이가 정식 v3/RE:SYNC 기록을 오염시킬 위험 제거.

### `RF-ADR-05` — 이중 엔진 공존 및 게이트 통과 기반 RE:SYNC V2 승격
- **결정**: TR01·TR03은 현 `RE:SYNC V2` 상태를 유지하고, TR02·TR04·TR05의 본편 전환은 **독자 수작업 V2 채보 + 경로 진단 충돌 0 + 큰 화면 검증 + 사람/실기기 확인** 을 통과한 뒤 개별 승격한다. 기존 클래식 채보 및 v3/v2 플레이어 기록 키는 보존한다.
- **근거**: `[EXECUTED]` `validate-resync-catalog.mjs` 결과 프로파일 기반 자동 변환 후보는 TR02(14 hits), TR04(5 hits), TR05(16 hits)에서 기준 경로 충돌이 발생하므로 그대로 본편 스위치를 켜면 공정성을 해친다.

### `RF-ADR-06` — `GameAudio.sfx` 버스 투명 피크 리미터 도입
- **결정**: `src/app/audio.js`의 `GameAudio.unlock()`에서 `this.sfx` 출력을 빠른 어택/릴리스 `DynamicsCompressorNode`(`threshold -8 dB, ratio 10, attack 2 ms, release 60 ms`)를 거쳐 `destination`으로 연결한다(미지원 환경은 직접 연결 폴백).
- **근거**: 빠른 16분음표 연속 타격 시 다성부 `musical-sfx` 오실레이터+노이즈 트랜지언트가 합산되어 디지털 클리핑을 유발하는 위험을 방지하며, 오디오 클록(`Conductor`)이나 원곡 음악 버스에는 일절 간섭하지 않는다.

### `RF-ADR-07` — TR05 외부 음원 및 PHANTOM AI 자산 권리의 출시 차단 투명화
- **결정**: `assets/audio/false-memory.mp3`(Google GenAI C2PA / SynthID)와 `assets/art/phantom-*` 자산은 기술적 완성도·예술성과 별개로 **상업 배포 권리가 확인될 때까지 `RELEASE_READY` 차단 조건** 으로 명시 유지한다.
- **근거**: 출처(provenance) 메타데이터는 상업적 라이선스가 아니며, 소유자의 계정/약관/권리 확인 또는 권리 확보 자산으로의 교체가 필수다.

### `RF-ADR-08` — 공통 기반 안정 후 기존 5곡 고도화와 TR06–13 제작 병행 (소유자 정책 수정)
- **결정**: "TR01–05의 모든 검수가 끝날 때까지 TR06–13 제작 전면 금지" 선형 동결 정책을 폐기하고, 공통 코어 및 창작 라이브러리 안정화 후 **기존 5곡 리마스터와 신곡 제작을 누적형으로 병행**한다. 신곡에서 개발된 기술/표현은 공유 라이브러리로 승격해 기존 곡에도 역적용한다.
- **근거**: `2.2` 소유자 최종 결정.

### `RF-ADR-09` — 공용 코어 계약 (`src/core/contracts.js`) 및 `AssetLifecycleManager` 도입
- **결정**: 오디오 클록·입력·판정·음악·노트 식별·플레이어 공명 피드백·렌더 스냅샷·트랙 역량(`TrackCapability`)·자산 수명주기(`ASSET_STATES`) 9개 계약을 `src/core/contracts.js`에 통합하고, `resync-release.js`의 하드코딩된 트랙 직접 의존성을 `TRACK.resync` 능력 플러그인으로 이관한다.
- **효과**: 새 트랙과 실험 모드가 공용 엔진/앱을 수정하지 않고 V2/아트/사운드를 선언·실행할 수 있다.

### `RF-ADR-10` — 실측 기반 모바일 리소스 예산 정책 (`3.5 MB` 인위 상한 대체)
- **결정**: `tools/track-gate.mjs`의 `3.5 MB` 하드 실패를 폐기하고, `AUDIO_WARN_BYTES = 4.5 MB`(권고) + `AUDIO_HARD_CEILING_BYTES = 12 MB`(모바일 OOM 방지 안전 상한) + `AssetLifecycleManager` LRU 메모리 관리를 적용한다.
- **근거**: `2.1` 소유자 최종 결정 — 고품질 음원/샘플/고해상도 아트를 위해 용량 집착을 버리고 실제 모바일 로딩·메모리 안정성으로 관리한다.

### `RF-ADR-11` — TR02·TR04·TR05 RE:SYNC V2 전환의 무결성 게이트 (위험 삭제 절대 금지)
- **결정**: 기존 TR02(14 hits)·TR04(5 hits)·TR05(16 hits) V2 후보의 피격 원인은 **수축 링 내부·이동 레이저 스위프 직후 착지**로 확인(`track-646`). 공격을 삭제하지 않고 각 곡 전용 `resync.js`의 착지 후 탈출 안전 구간(`+260ms`) 및 링/레이어 회피 안무로 해결하며, 3난이도 × 4필드 전수 검증 `0 hits / 0 misses`를 통과한 곡만 정식 RE:SYNC V2를 활성화한다(기존 클래식 채보·`?engine=classic`·기존 v3 기록 보존).
