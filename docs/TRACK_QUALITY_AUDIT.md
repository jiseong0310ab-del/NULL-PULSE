# NULL//PULSE — TRACK QUALITY & REPOSITORY AUDIT

> 기준 커밋: `origin/main` `a366064` (PR #19, PR #20 병합 후 상태)
> 증거 규율: `[SOURCE]` 직접 코드·메타 확인 · `[EXECUTED]` 실제 명령 실행 결과 · `[HYPOTHESIS]` 정적 구조 추론 · `[HUMAN-ONLY]` 청취/실기기/법적 확인 필요.

---

## 1. 문서 ↔ 실제 코드 불일치 감사 (`[SOURCE]`)

| 문서 / 주장 | 실제 `origin/main` (`a366064`) 구현 | 심각도 | 조치 |
|---|---|---|---|
| **`README.md`**: TR.01 `LOST SIGNAL`만 다루는 초기 안내 (`/` 설명, 구형 커맨드) | 13곡 체계 중 **TR.01–05 모두 `playable`**, RE:SYNC V2, `tracks:status`, `validate:all` 활성 | 높음 | `README.md` 현행화 |
| **`docs/DEVELOPMENT_PROGRESS.md`**: 최상단이 여전히 *"PHASE VIII — TRACK 05 PR 검토 대기"* / TR04 *"P1~P4 대기"* 표기 | PR #11/#12(TR04), PR #13(TR05), PR #19(RE:SYNC V2), PR #20(PHANTOM) 모두 `main` 병합 완료 | 높음 | `CURRENT_STATUS.md`로 대체 + 배너 추가 |
| **`docs/RESYNC_V2.md`**: "V2 opt-in, no production switch until gates pass" | `src/chart/resync-release.js`가 **TR01과 TR03** 2곡을 본편 V2(`resync-1`)로 활성화함 | 중간 | 현황을 `ARCHITECTURE.md`/`CURRENT_STATUS.md`에 명시 |
| **`docs/NEXT_GENERATION_PLAN.md`**: IX-0 기준선(`45d8929`)으로 향후 단계 미확정 기술 | PR #19/#20 병합 완료 및 RE:FOUNDATION 마스터 지침이 IX-0 계획을 대체 | 중간 | 이력 배너 추가 |
| **`docs/tracks/05-phantom-design.md`**: 5종 자산(`phantom-keyart` 등) 및 프리즘/쿠튀르 설정 명세 | PR #20(`05-phantom-reference-remaster.md`)에서 **12종 자산**과 레퍼런스 일치 아날로그 SF/폐역 톤으로 전면 교체 | 높음 | 구형 시트에 대체 안내 배너 추가 |
| **`docs/VISUAL_SYSTEM.md`**: "전곡 팔레트 = INK / PAPER / SIGNAL 3색뿐" | TR02 애시드 그린, TR03 골드/페일블루, TR04 일렉트릭 블루, TR05 페리윙클/민트/PHANTOM 회화 자산으로 이미 다층화 | 중간 | `DESIGN_BIBLE.md`의 `SIGNAL + ECHO + HUMAN`으로 통합 |
| **`docs/TRACK_PRODUCTION_STANDARD.md` ↔ `assets/audio/candidates/synaptic-error-neuro-v2.mp3`**: "모든 MP3 ≤ 3.5 MB (`MAX_AUDIO_BYTES = 3.5e6`)" | TR02 A/B 후보(`256 kbps`)는 **3,509,229 bytes (3.51 MB)** 로 기존 3.5 MB 기준 초과 | 낮음 | RE:FOUNDATION 예산 정책으로 전환 준비 |

---

## 2. 기술적 · 예술적 부채 목록 (우선순위 순)

1. **`[해결 착수 — RF-02 starter]` `src/app/game.js`의 트랙별 실험 코드 직접 결합 (`[SOURCE]`)**: `game.js`가 TR01/03/04 쇼케이스, TR02 `audio-candidate-meta.js`, TR05 `phantom.js`를 직접 import하고 저장 제외 조건이 문자열 하드코딩으로 흩어져 있었으며, PHANTOM 모드가 꺼져 있어도 `showEntry()`에서 플레이트를 프리로드했다. → **이번 PR에서 `src/app/experiments.js`로 완전 분리.**
2. **이중 엔진 공존 & `preview.html` V2 미지원 (`[SOURCE]`)**: TR01·03은 `RhythmV2`(`engine/rhythm/`), TR02·04·05 및 `preview.html`은 구형 `PulseSync`(`engine/pulse-sync.js`)로 동작한다. 개발 프리뷰가 V2 노트·제스처·`musical-sfx`를 테스트하지 못한다.
3. **TR01–03 내장 아트(`builtin`) vs TR04–05 플러그인(`module`) 분열 (`[SOURCE]`)**: TR01–03의 앨범/배경/테마/결과 포스터가 `src/render/{posters,library-backdrop,afterlight-plates,theme}.js`에 남아 있고, `src/chart/resync-release.js`도 TR01/TR03을 직접 import한다.
4. **오디오/타격 피드백 한계 (`[SOURCE]`)**: `musical-sfx.js`는 V2 스테이지에서만 호출되고 클래식(TR02/04/05)은 단순 `audio.tone()` 비프로 폴백한다. 또한 순수 오실레이터+60ms 노이즈 합성 기반이며, `GameAudio.sfx` 버스에 피크 리미터가 없었다(**이번 PR에서 `sfxLimiter` 추가**).
5. **TR01↔TR02 음향 재료 중복 및 TR01–04 편곡 골격 동질화 (`[SOURCE]`, `[HYPOTHESIS]`)**: `tools/render-synaptic-error.mjs`가 `tools/dsp/instruments.mjs`의 피아노·슈퍼소우·패드를 그대로 공유하며, 4곡 연속 동일한 6단계 편곡 흐름과 인트로 피아노 모티프 S 노출을 반복한다. (TR02 `neuro-v2` 후보가 대안으로 존재하나 사람 청취 미완료.)
6. **프로파일 기반 V2 후보의 위험 충돌 (`[EXECUTED]`)**: `node tools/validate-resync-catalog.mjs` 실행 결과 `afterlight`만 `hits: 0, missed: 0`(24/24)이고, `synaptic-error`(14 hits), `zero-division`(5 hits), `false-memory`(16 hits)는 자동 변환 후보 기준 충돌이 남아 있다.
7. **`RhythmV2` 핫패스 연산 (`[SOURCE]`)**: `src/engine/rhythm/engine.js`의 `settle()`이 매 판정마다 `this.notes` 전체를 순회해 콤보를 다시 계산하고, `visible(t)`가 매 프레임 새 객체 배열을 할당한다.
8. **미사용·아카이브 에셋 & 열린 구 PR (`[SOURCE]`)**: `assets/art/archive/phantom-b01-*.jpg` 잔류, PR #14(구 IX-0 감사)·PR #18(드래프트 A/B 랩) 정리 필요.
9. **상용 출시 법적/실기기 차단 조건 (`[HUMAN-ONLY]`)**: TR05 `false-memory.mp3`(Google GenAI C2PA, `license: 'unverified'`) 및 PHANTOM AI 이미지 12종의 상업 이용 권리 미확인; **5곡 모두 물리 iPhone Safari 실기기 플레이테스트 및 사람 청취 승인 미완료**.

---

## 3. 저장소 모듈 · 에셋 · PR 분류 표 (`KEEP` / `REFINE` / `REFACTOR` / `CONSOLIDATE` / `LIBRARY` / `ISOLATE` / `DEPRECATE` / `REMOVE`)

| 대상 | 분류 | 근거 및 조치 방향 |
|---|---|---|
| `src/engine/{conductor,audio-loader,sync-onset,tempo-map,anchor-tempo-map,stage}.js` | **`KEEP`** | 240Hz 시뮬레이션·디코더 보정·앵커 템포의 검증된 코어 |
| `src/engine/rhythm/*` | **`REFINE`** | V2 코어는 유지하되 `settle()` 증분 콤보·프레임 할당 최적화 + 입력/판정 감각 실기기 튜닝 |
| `src/engine/{pulse-sync,controls,scoring}.js` | **`DEPRECATE`** *(보존 유지)* | TR02/04/05 V2 이관 및 기록 마이그레이션 검증이 끝날 때까지 보존 후 단계적 은퇴 |
| `src/app/game.js` | **`REFACTOR`** | **RF-02 starter에서 실험 파일럿 분리 완료**; 후속으로 세션 상태 머신/DOM 바인딩 경량화 |
| `src/app/experiments.js` *(신규)* | **`ISOLATE`** | 쇼케이스·음원 A/B·시각 파일럿 단일 격리 게이트 및 `runRecordPolicy` 보유 |
| `src/app/audio.js` | **`REFINE`** | `sfxLimiter` 추가 완료; 후속으로 클래식/V2 공통 musical-sfx 확장 및 스템 재생 대비 |
| `src/app/musical-sfx.js`, `src/render/{pen,motifs,motion,lettering,track-art,poster-hud,arena-renderer,resync-notes}.js`, `src/chart/{macros,resync-authoring}.js` | **`LIBRARY`** | 3계층 중 **Shared Creative Library**의 핵심 자산으로 표준화 및 표현력 고도화 |
| `src/chart/resync-release.js` | **`REFACTOR`** | 트랙별 직접 import를 제거하고 트랙 번들 opt-in 계약으로 이관 |
| `src/render/{posters,library-backdrop,afterlight-plates,theme}.js` 내 TR01–03 코드 | **`REFACTOR`** | 점진적으로 각 트랙 `art.js` (`art: 'module'`) 및 매니페스트 테마로 이동 |
| `preview.html` | **`REFINE`** | `bindResync`, `resync-notes`, `musical-sfx` 연결로 V2 트랙·후보 채보도 실전 검증 |
| `docs/{DESIGN_BIBLE,ARCHITECTURE,QUALITY_STANDARD,CAPABILITY_REGISTRY,TRACK_QUALITY_AUDIT,CURRENT_STATUS,DECISION_LOG}.md` | **`CONSOLIDATE`** | 분산·상충하던 ~26개 문서를 8종 권위 문서 체계로 통합 |
| `docs/{DEVELOPMENT_PROGRESS,NEXT_GENERATION_PLAN,CREATIVE_DIRECTION}.md`, `docs/tracks/05-phantom-design.md` | **`DEPRECATE`** *(역사 보존)* | 상단 대체 배너 부착 후 참조 이력으로만 보존 |
| `assets/art/archive/phantom-b01-*.jpg` | **`DEPRECATE` / `REMOVE` 후보** | Git 이력에 이미 보존되어 있으므로 비교 기간 종료 후 작업트리에서 제거 가능 |
| `assets/audio/candidates/synaptic-error-neuro-v2.mp3` | **`ISOLATE`** | A/B 비교 전용 격리 유지; 소유자 청취 선택 후 정식 채택 또는 폐기 |
| `PR #14` (`feat/phase-ix-0-audit-master-plan`) | **`DEPRECATE` → 닫기 권고** | PR #19/#20 병합 및 RE:FOUNDATION 체계로 완전 대체됨 |
| `PR #18` (`lab/ix-1-ab-foundation`, draft) | **`ISOLATE` → 소유자 판단** | 초기 입력 A/B 연구 랩; 현 `main` V2 엔진이 해당 학습을 흡수했으므로 보관/종료 검토 |

---

## 4. 기존 5곡 (`TR.01`–`TR.05`) 개별 품질 감사 및 고도화 계획

> **공통 주의**: 자동 검증(`npm run tracks:status`)은 5곡 모두 `P0–P4 ✓`를 보고하지만(`[EXECUTED]`), RE:FOUNDATION 기준 현재 상태는 **`PLAYABLE`에 해당**하며, 5곡 모두 **`ARTISTIC_PASS` · `HUMAN_QA_PASSED` · `RELEASE_READY`는 미달성/대기**다.

### TR.01 — `LOST SIGNAL` (`130 BPM · Fm · 48마디 · RE:SYNC V2`)
- **현재 성숙도**: `TECHNICAL_IMPL ✓` · `PLAYABLE ✓` (V2 활성, `validate-resync-pilot` 24/24 `hits:0 missed:0` `[EXECUTED]`) · `ARTISTIC_PASS` 대기 · `HUMAN_QA_PASSED` 미수행.
- **ART**: INK/PAPER/SIGNAL 브랜드 원형. 다만 `posters.js`/`library-backdrop.js`의 초기 기하 그래픽에 머물러 있고 인게임 `ECHO` 공간 서사 깊이(신호 상실과 좌표 붕괴의 극적 호흡)는 TR04/05 대비 단순함 `[SOURCE]`.
- **MUSIC**: 모티프 S 원형 + 피아노·글리치 정체성은 유효하나 트루피크 +0.11 dBTP 보고 이력(`[REPORTED]`)과 초기 `instruments.mjs` 룸 리버브 한계가 있음. 음원 자체는 청취 평가 필요 `[HUMAN-ONLY]`.
- **GAME**: 유일한 전용 수작업 V2 채보(`src/tracks/lost-signal/resync.js` + BAR 13–28 쇼케이스)로 `PULSE`/`FLOW`/`TRACE`/`HOLD` 기준점. 다만 입문곡으로서 초반 몰입·튜토리얼 연동·타격 쾌감을 실기기에서 점검해야 함.
- **개선 계획**: ① 실기기 iPhone에서 V2 입문 손맛 확인 ② 마스터링 트루피크 ≤ −0.5 dBTP 점검 ③ `ECHO` 좌표 붕괴 인게임 연출의 구간별 명암 대비 강화 ④ `art.js` 모듈 분리.

### TR.02 — `SYNAPTIC ERROR` (`155 BPM · C#m→Dm · 68마디 · Classic`)
- **현재 성숙도**: `TECHNICAL_IMPL ✓` · `PLAYABLE ✓` (Classic만 본편 활성) · V2 카탈로그 후보 `14 hits` (`[EXECUTED]`) · `ARTISTIC_PASS` 미달 · `HUMAN_QA_PASSED` 미수행.
- **ART**: 신경망·Vectorheart·PAPER 반전(`SWITCH`) 콘셉트는 선명하나(`art: 'builtin'`), 공용 렌더러 결합 상태이며 인게임 과부하 시각 충격을 한 단계 끌어올릴 여지 큼.
- **MUSIC (최우선 개선 대상)**: `tools/render-synaptic-error.mjs`가 **TR01과 동일한 `tools/dsp/instruments.mjs` 피아노·슈퍼소우·패드를 직접 공유** `[SOURCE]` → 사용자가 지적한 **"재료 재사용 인상"** 의 가장 직접적 코드 근거 `[HYPOTHESIS]`. A/B 후보 `synaptic-error-neuro-v2.mp3`가 격리 구현되어 있으나 실제 청취 비교 전 `[HUMAN-ONLY]`.
- **GAME**: 본편은 구형 `PulseSync`(이동 수집 위주)에 머물러 RE:SYNC V2의 `PULSE` 순간이동·`TRACE` 쾌감이 없음. 큰 화면 필드(≥562px)에서 기준 플레이어 피격 이력 존재 (`[REPORTED]`, `DEVELOPMENT_PROGRESS.md`).
- **개선 계획**: ① **소유자 청취 비교**: 원곡 vs `NEURO V2` 후보 vs 추가 보완 방향 결정 ② 음원 확정 후 C#m→Dm 전조·브레이크비트 교차를 살린 **독립 V2 수작업 채보** 제작 (고속 신경망 교차 터치 문법) ③ `validate-resync` 충돌 0 + 큰 화면 공정성 해소.

### TR.03 — `AFTERLIGHT` (`146 BPM · B♭M · 64마디 · RE:SYNC V2`)
- **현재 성숙도**: `TECHNICAL_IMPL ✓` · `PLAYABLE ✓` (V2 활성, `validate-resync-catalog` 24/24 `hits:0 missed:0` `[EXECUTED]`) · `ARTISTIC_PASS` 부분 달성/평가 대기 · `HUMAN_QA_PASSED` 미수행.
- **ART**: 페이퍼 바탕·페일 블루/골드 팔레트, `afterlight-plates.js` 아날로그 라이트 릭, 48.12 1박 정적, BAR 45–56 쇼케이스(`HOLD → TRACE → FLOW`)까지 밀도가 높음 `[SOURCE]`. 다만 JPEG 라이트 플레이트(`afterlight-{horizon,prism,sky}.jpg`) 크기/질감이 소형(37–42 KB)으로 고해상도 디스플레이에서 선명도 확인 필요.
- **MUSIC**: 전용 DSP `tools/dsp/afterlight.mjs`를 사용하지만 TR01/02/04와 동일한 **"피아노 인트로→아르페지오/롤 빌드→드롭→피아노 브레이크→드롭2→피아노 아웃트로"** 골격 및 `effects.mjs` FDN 룸을 공유 `[SOURCE]`. 유리벨·합창 개성을 극대화했는지 청취 검증 필요 `[HUMAN-ONLY]`.
- **GAME**: 본편 V2가 `src/chart/resync-profiles.js` 기반 반자동 어댑터 산출물이므로, BAR 45–56 쇼케이스 수준의 **"의도된 멜로디 캐논 동선"** 이 곡 전체 구간에 살아있는지 사람 플레이 검수가 필수.
- **개선 계획**: ① 전곡 V2 채보를 프로파일 의존에서 수작업 프레이즈 큐레이션으로 보강 ② 밝은 바탕(`paper`) 가독성·광과민 실기기 검수 ③ 필요 시 `art: 'module'` 이관.

### TR.04 — `ZERO DIVISION` (`180 BPM · 4/4↔7/8·5/8 · Dm · 96마디 · Classic`)
- **현재 성숙도**: `TECHNICAL_IMPL ✓` · `PLAYABLE ✓` (Classic만 본편 활성, 테스트 활성화 상태) · V2 카탈로그 후보 `5 hits` (`[EXECUTED]`) · `ARTISTIC_PASS` 대기 · `HUMAN_QA_PASSED` 미수행.
- **ART**: `art: 'module'` 선도 트랙, E2 아레나 재귀 분할(`openCells`), 일렉트릭 블루 스텐실 미학이 뚜렷함 `[SOURCE]`. 다만 분할 경계·고속 180 BPM 변박에서의 시각 피로도 실기기 검수 필요.
- **MUSIC**: 결정적 `7/8 + 5/8` 변박은 자체 DSP의 독보적 강점(`[SOURCE]`). 다만 초반 피아노 S 분할 패턴과 공용 `effects.mjs` 공간감으로 인해 전작들과 인트로 결이 겹쳐 보일 여지 있음 `[HYPOTHESIS]`.
- **GAME**: V2 쇼케이스(BAR 49–58, 안전 칸 직행 `PULSE` 워프)가 본편에 미적용. 본편 Classic 차트는 큰 화면(≥562px)에서 기준 플레이어 피격 이력 존재(`[REPORTED]`).
- **개선 계획**: ① `7/8`·`5/8` 분할 공간의 안전 칸 직행 `PULSE` 워프를 본편 V2 수작업 채보로 완성 ② 큰 화면 이동 속도/정규화(`world.js`) 검증 통과 ③ 변박 박자 셀 및 메트로놈 체감 검수.

### TR.05 — `FALSE MEMORY` (`136 BPM · Fm · 80마디 · Classic + External Audio + PHANTOM Pilot`)
- **현재 성숙도**: `TECHNICAL_IMPL ✓` · `PLAYABLE ✓` (Classic만 본편 활성) · V2 카탈로그 후보 `16 hits` (`[EXECUTED]`) · `ARTISTIC_PASS` PHANTOM 평가 중 · **`RELEASE_READY` 법적 차단(`license: 'unverified'`)**.
- **ART (`PHANTOM` 레퍼런스 리마스터 PR #20 반영)**: 12종 독립 자산(`phantom-{keyart,stage,echo,vocal,poster,climax,room,room-recall,station,memory-01..03}`)과 보컬 진폭 연동/이중 노출 정합/EXPOSURE 후퇴(`alpha ≤ 0.048`)까지 구현 완료 `[SOURCE]`. 단, ① **`phantom-vocal.png` (2.55 MB) + `phantom-echo.png` (1.16 MB) 등 12장 동시 디코드/GPU 업로드가 모바일(iPhone Safari) 메모리·프레임에 미치는 실측 부하** 미검증 `[HUMAN-ONLY]` ② `keyart`/`stage`/`echo` 등 일부 목표 해상도(1536×2048 / 2048×2048) 미달 ③ 추상 모드 대비 다크 배경 플레이트의 지면 동화 점검 필요.
- **MUSIC & RIGHTS**: 외부 보컬 드림팝 음원(`assets/audio/false-memory.mp3`)은 앞 4곡과의 재사용 인상이 전혀 없는 독자적 품질 자원이지만, **Google GenAI C2PA / SynthID 포함 음원의 상업적 배포 권리가 미확인(`unverified`)** 이며 PHANTOM AI 이미지 12종의 상업 권리 역시 소유자 확인 전 출시 차단 조건이다 `[SOURCE]`.
- **GAME**: E3 RECALL(오기억 공격) 콘셉트가 좋으나 현재 본편이 Classic 엔진이라 보컬 프레이즈에 밀착한 RE:SYNC V2 `TRACE`/`PULSE` 손맛이 미적용.
- **개선 계획**: ① **법적 권리 확인(음원 + PHANTOM 이미지)** 우선 확정 ② 소유자 iPhone에서 PHANTOM 실기기 가독성·메모리·정합 쾌감 평가 ③ 권리 확정 후 `NO VOICE` EXPOSURE와 보컬 구간 대비를 극대화한 V2 수작업 채보 설계.
