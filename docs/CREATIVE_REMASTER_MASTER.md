# NULL//PULSE — CREATIVE REMASTER MASTER BRIEF (BATCH 01)

> 기준 브랜치: `feature/resync-v2` (PR #19, 기술 기준 `a12a5e0`)
> 목적: **ARTISTRY(감상) · VALUE(소장) · GAMEPLAY(재플레이)** 세 가치를 동등하게 끌어올리는 통합 크리에이티브 디렉션, 5곡 음악·재사용 진단 및 Gemini 후보 가이드, 기존 5곡 리마스터 설계 카드, 본편 13곡 차별화 비전.
>
> 원칙: 본 문서는 실제 저장소 코드·악보(`score.js`)·DSP(`tools/dsp/*.mjs`)·외부 분석(`src/tracks/false-memory/analysis/`)에 근거한다. 이 환경에서는 음원을 직접 청취할 수 없으므로 청취한 것처럼 주장하지 않는다.

---

## 1. 통합 크리에이티브 디렉션 (PHASE 01)

### 1.1 핵심 한 문장과 세계관 진화

> **"음악을 연주하고, 공간을 돌파하며, 무너진 신호의 세계를 재구성한다."**

기존 앨범 마스터 플랜의 핵심 서사 — **응답 없는 신호(4음 모티프 S: F–A♭–C–B♭)의 발견 → 과부하 → 잔광 → 분할 → 왜곡된 기억 → 붕괴 → 침묵 → 최종 응답(B♭ → A♭)** — 는 4막 + 코다 구조와 13곡 제목을 그대로 존중한다. 다만 기존 구현이 "차가운 시스템 진단 인터페이스"에 머물던 지점에서 한 걸음 더 나아가, **플레이어의 손끝이 곧 세계를 복원하는 연주이자 공간 돌파가 되는 서정적·감각적 아트워크**로 발전시킨다.

### 1.2 혼합 아트 디렉션 — `SIGNAL + ECHO + HUMAN` (D10)

기계적 비율 없이 역할로 결합한다.

| 계층 | 담당 영역 | 시각 문법 | 절대 불변 규칙 |
|---|---|---|---|
| **SIGNAL** | 브랜드, 타이틀, 공통 UI, 노트/코어/위험, 판정 타이포, 데이터 포스터 | NP GRID, NP Mono, 스위스 에디토리얼 그리드, 코어 `//`, 핫핑크 위험 패턴(사선 + 이중 외곽선) | 조작의 의미는 13곡 전부 동일. 장식은 위험 패턴 금지. |
| **ECHO** | 각 곡의 고유한 초현실 공간, 빛, 질감, 기억, 감정, 자켓/배경/무대 | 곡별 독자 오브제(좌표 아크, 신경망, 35mm 아날로그 콜라주, 재귀 분할, 이중 노출 인화지 등) + 팔레트 + 음악 반응형 공간 | 색상만 바꾼 재사용 금지. 위험 밀도가 높으면 `st.calm`으로 자동 후퇴. |
| **HUMAN** | 인간적 감정과 절제된 서브컬처 감성 | **우선 TR05 `FALSE MEMORY`의 `PHANTOM` 파일럿에만 적용.** | 능력치·스킬·가챠·전곡 자동 확장 금지. 노트/위험보다 우선 금지. 기존 추상형 보존. |

### 1.3 "음악의 모션"과 "플레이어의 손맛" 분리 원칙

기존 인게임 연출은 `score.js`에 의해 자동으로 움직이는 모션 그래픽(배경 장면)의 완성도는 높았으나, **플레이어 입력이 만드는 감각적 보답**은 단순 사인파 비프와 작은 사각 파티클에 그쳤다. 리마스터에서는 두 계층을 명확히 분리한다:

1. **World Motion (음악이 만드는 무대)**: 킥 바디, 스네어 글리치, 섹션 마스크 전환, 공간 호흡. 실패해도 음악과 핵심 장면은 무너지지 않는다.
2. **Player Resonance (성공 입력이 세계를 완성하는 반응)**:
   - `PULSE`: 즉각 워프 궤적 + 스텝 잔상 + 착지 충격파 + 악기/음정 맞춤 타격음.
   - `FLOW`: 마름모 통과 시 유려한 빛의 궤적과 필터링된 하모닉 스윕.
   - `TRACE / HOLD`: 누르고 따라가는 동안 레일이 악센트 색으로 점등되며 공명 음색이 선율을 이어감.
   - `PHANTOM (TR05 파일럿)`: 타격 성공 시 어긋난 이중 노출이 순간적으로 정합(register)되고, 클라이맥스에서 인물 형상이 선명해짐.

---

## 2. 기존 5곡 음악 비교 분석 & 재사용 인상의 실제 원인 (D04 / D05)

사용자는 기존 음악의 전반적 품질에는 만족하지만 **"결이 비슷한 정도를 넘어 일부 재료가 재사용된 인상"** 을 지적했다. 실제 악보(`score.js`)와 합성 파이프라인(`tools/dsp/*.mjs`, `tools/render-*.mjs`)을 정적 비교한 결과, 청각적 재사용 인상의 **구체적 코드 근거 4가지**가 확인되었다(실제 청취 미수행 — 코드·분석 근거):

### 2.1 곡별 음악 DNA 비교표 [SOURCE]

| 곡 | BPM / 박자 | 조성 | 소스 | 핵심 DSP 모듈 | 섹션 골격 |
|---|---|---|---|---|---|
| 01 `LOST SIGNAL` | 130 · 4/4 | Fm | 자체 DSP | `instruments.mjs` (piano, superSaw, pad, pluck, sub, kick/snare/hat) + `effects.mjs` (fdnReverb, pingPong, stutter) | INTRO(피아노) → BUILD(아르페지오+롤) → DROP → BREAK(피아노) → FINAL → OUTRO |
| 02 `SYNAPTIC ERROR` | 155 · 4/4 | C#m → Dm | 자체 DSP | **`instruments.mjs` 그대로 공유** + `dnb.mjs`(reese, breakKick/Snare, ride, tapeStop) + `effects.mjs` | INTRO(피아노) → BUILD(아르페지오+롤) → DROP A → SWITCH → BREAK(피아노) → DROP B → OUTRO |
| 03 `AFTERLIGHT` | 146 · 4/4 | B♭M (차용 B♭m) | 자체 DSP | 전용 `afterlight.mjs` (feltPiano, glassBell, bowedPad, formantChoir, luminousLead, swung break) + `effects.mjs` | DAWN(피아노) → GLOW(아르페지오+브레이크) → LIGHT A → AFTERIMAGE → ASCENT(롤) → LIGHT B → FADE |
| 04 `ZERO DIVISION` | 180 · 4/4→7/8·5/8 | Dm (D Dorian) | 자체 DSP | 전용 `zero-division.mjs` (glitchPiano, divisionLead, hardcoreKick, reeseBass, pwmPad, glassArp, lightBell) + `effects.mjs` | INIT(피아노) → QUOTIENT → REMAINDER(아르페지오+롤) → DIVIDE → DIVISION(변박) → NULL → ZERO → OUTRO |
| 05 `FALSE MEMORY` | 136 · 4/4 (bar 36 2/4) | Fm | 외부 MP3 (Google GenAI C2PA, 권리 미확인) | 외부 완성 음원 (보컬 + 드림팝 키/패드 + 하프타임 브레이크) | REWIND → ROOM → DÉJÀ VU → LATENT IMAGE → EXPOSURE → FADE → FALSE MEMORY → STOP |

### 2.2 재사용 인상의 4대 원인

1. **TR01 ↔ TR02의 동일 악기 합성기 직접 공유**: `tools/render-synaptic-error.mjs`가 `tools/dsp/instruments.mjs`의 피아노·슈퍼소우 리드·패드·플럭·크래시·라이저를 그대로 가져다 쓴다. BPM만 130→155로 빨라졌을 뿐 피아노와 슈퍼소우 훅의 질감이 사실상 동일하다.
2. **4곡 연속 동일한 편곡 아키텍처**: TR01~04 전부 *"단독 피아노 인트로 → 16분 아르페지오+스네어 롤 빌드 → 피아노+신스 리드 드롭 → 단독 피아노 브레이크 → 강화된 드롭 2 → 단음 피아노 아웃트로"* 골격을 반복한다.
3. **모티프 S의 과도한 노출 방식**: 앨범 전체를 관통하는 `1–♭3–5–4` 4음 모티프 자체는 훌륭한 콘셉트지만, 01·02·03·04 네 곡 모두 초반 인트로 피아노가 S를 정면으로 제시해 *"같은 곡의 리믹스 4개"* 처럼 들릴 위험이 크다. **예술적 연결(서사적 인용)은 숨겨진 화성·클라이맥스 한 순간의 회상·이음새 한 음으로 절제**하고, 각 곡의 주 멜로디는 완전히 독립된 곡선이어야 한다.
4. **공통 DSP 공간감(`polyblep` + `fdnReverb` + `pingPong`)의 질감 수렴**: 03과 04가 전용 DSP 모듈을 썼음에도 동일 오실레이터·동일 FDN 리버브 구조 때문에 "비슷한 신스 룸" 인상이 남는다. 반면 외부 보컬 음원인 05는 음향적 질감이 확연히 달라 대비가 크다.

### 2.3 곡별 음원 처리 권고 (임의 교체 금지 — 사용자 청취 비교 후 결정)

| 곡 | 권고 | 근거 |
|---|---|---|
| 01 `LOST SIGNAL` | **원곡 보존 우선 (선택적 마스터링 보정 검토)** | 브랜드 시그니처이자 모티프 S 원형. 피아노+글리치 정체성이 가장 선명. (단, 트루피크 +0.11 dBTP는 출시 전 보정 검토) |
| 02 `SYNAPTIC ERROR` | **1순위 차별화/후보 비교 대상 (편곡·음색 개편 또는 Gemini 후보 비교)** | TR01과 동일 `instruments.mjs` 공유가 재사용 인상의 최대 원인. 피아노 전면 의존을 줄이고 뉴로/글리치 D&B의 거친 어택·보컬 찹·브레이크 정체성을 독립시켜야 함. |
| 03 `AFTERLIGHT` | **원곡 보존 + 선택적 공간감/다이내믹 개선 후보 비교** | 전용 펠트 피아노·유리 벨·합창·장조 화성으로 개성이 강함. 다만 146 BPM 아트코어 골격이 01/02와 겹쳐 들릴 여지가 있으면 어쿠스틱/앰비언트 브레이크 색채를 강화하는 후보와 비교 가능. |
| 04 `ZERO DIVISION` | **원곡 보존 우선 (7/8·5/8 변박 정밀성 유지)** | 외부 생성 모델은 7/8 + 5/8 교대 변박과 16분 분할 구조를 안정적으로 뽑기 어렵다. 자체 DSP의 결정적 변박 제어가 강력한 무기. 대신 피아노 비중을 줄이고 모듈러/인더스트리얼 텍스처를 강조하는 부분 리마스터 권장. |
| 05 `FALSE MEMORY` | **외부 음원 유지 + 출시 전 권리 확인 필수** | 보컬 드림팝의 독보적 질감과 PHANTOM 실험의 핵심. 단, 원본 MP3 클리핑(168샘플, +0.85 dBTP)과 **상업적 라이선스 미확인**은 출시 차단 조건. 필요 시 동일 무드의 권리 확보 후보로 교체 비교. |

### 2.4 Gemini / Lyria 음악 생성 후보 프롬프트 (비교 테스트용)

> 사용자는 먼저 **TR02 `SYNAPTIC ERROR`** (최우선)와 선택적으로 **TR03 `AFTERLIGHT`** 의 2~3개 후보를 생성해 기존 DSP 원곡과 감상·채보 적합성을 비교할 것을 권장한다. (실제 생성 후 `tools/audio-intel/analyze.py`로 BPM·박자·온셋을 실측한 뒤 채보에 착수한다.)

#### 후보 A — TRACK 02 `SYNAPTIC ERROR` (재사용 인상 해소용 최우선 후보)
```text
Genre: Futuristic Liquid-Neuro Drum & Bass / High-tech Glitch Breaks (NO generic piano-led EDM intro).
Tempo & Structure: Around 170–174 BPM (or sharp 156–160 BPM double-time breakbeat), 1:45–2:00 duration, clear 4/4 grid for rhythm game charting.
Key & Mood: C# minor modulating up to D minor in the final third; frantic neural overload, urgent cybernetic tension, electric clarity, razor-sharp precision.
Instrumentation: Crisp acoustic-hybrid chopped Amen/think breakbeats with punchy tight snare, growling modulated Reese bass with mid-range movement, dry percussive FM plucks, staccato metallic synth stabs, chopped glitch micro-vocal textures (non-lexical), minimal glassy electric piano ONLY in a brief 8-bar halftime switch/breakdown.
Arrangement Arc:
- 0:00–0:15: Immediate filtered breakbeat & glitch static pulse (skip slow solo piano intro) building into rising tension.
- 0:15–0:45: Explosive Drop 1 with tight syncopated snare interplay, kinetic bass groove, and a memorable sharp synth-pluck hook.
- 0:45–1:02: Dramatic halftime switch (heavy sub + sparse resonant clicks + brief harmonic tension pivoting up +1 semitone).
- 1:02–1:38: Drop 2 lifted in D minor with relentless polyrhythmic hi-hat/snare bursts and soaring counter-lead.
- 1:38–1:50: Abrupt tape-stop overload collapsing into a single dry resonant tone.
Mixing & Clarity: Clean transients, distinct kick/snare/lead separation, no muddy wall-of-sound compression, clear ending. No copyrighted melodies or artist imitations.
```

#### 후보 B — TRACK 03 `AFTERLIGHT` (감성적 공간감 극대화 비교 후보)
```text
Genre: Cinematic Emotional Artcore / Sunlit Acoustic-Electronic Post-Classical Breaks.
Tempo & Structure: Around 142–148 BPM, 1:45–2:00 duration, crisp 4/4 groove with gentle swing feel, clear phrasing for rhythm gameplay.
Key & Mood: Bb major with wistful borrowed Bb minor shadows (Ebmaj9, Ebm6, Gbmaj7); radiant golden-hour nostalgia, sunlit glass refraction, bittersweet liberation.
Instrumentation: Intimate close-mic felt piano with audible soft hammer texture, crystalline celesta/glass bells in cascading canons, warm expressive solo cello and lush chamber strings, airy wordless ethereal vocalise choir pad, delicate brushed/acoustic-electronic swung breakbeat, warm round analog sub.
Arrangement Arc:
- 0:00–0:18: Luminous solo felt piano motif bathed in warm sunlit air, joined by cello swell.
- 0:18–0:36: Gently filtered swung drums and twinkling glass-bell arpeggios lifting open.
- 0:36–1:02: Radiant Chorus 1 — soaring melodic piano + string hook with sparkling bell echoes.
- 1:02–1:22: Reflective shadow bridge in borrowed minor (sparse rim clicks, reversed glass shimmer, swelling choir) ending in a sudden dramatic 1-beat total silence.
- 1:22–1:46: Cathartic final chorus with soaring counter-melody and triumphant harmonic lift.
- 1:46–1:56: Gentle acoustic decay leaving one bittersweet unresolved high bell harmonic.
Mixing & Clarity: Wide transparent stereo field, natural dynamic range (quiet verses vs radiant chorus), clear rhythmic transients without harsh supersaw EDM distortion.
```

#### 후보 C — TRACK 05 `FALSE MEMORY` (권리 확보 대체가 필요할 경우의 백업 후보)
```text
Genre: Ethereal Indie Dream Pop / Half-time Glitch-Electronic Vocal Ballad.
Tempo & Structure: Around 132–138 BPM (felt in dreamy half-time groove), 2:05–2:25 duration, clean beat grid.
Key & Mood: F minor; bittersweet nostalgia for a room that never existed, faded 35mm photography, fragile human memory, quiet longing.
Instrumentation: Delicate breathy female English or wordless-lyrical vocal with intimate close tone, warm tape-wobbled Rhodes/upright keys, dusty subtle vinyl/film crackle, muted deep half-time kick and crispy rim/snare, airy periwinkle synth pads, expressive emotive bassline, instrumental glitch-chopped drop section without vocals before the final vocal climax.
Arrangement Arc:
- Intimate tape-rewind keys + fragile first vocal verse → half-time drum groove enters → nostalgic pre-chorus vocal swell → vocal-free shimmering electronic instrumental drop (chopped textures & clean beats) → fading stripped-down vocal bridge → grand emotional final chorus where vocal and shimmering synths unite → gentle tape-slowdown ending.
Mixing & Clarity: Vocal sits clearly above the mix, warm analog highs (no harsh digital clipping), crisp headroom, clean transient attacks for rhythm charting.
```

---

## 3. 기존 5곡 리마스터 선행 설계 카드 (PHASE 05)

> 모든 곡은 **RE:SYNC V2의 3대 노트(`PULSE` · `FLOW` · `TRACE`) + 자유 이동/회피** 공통 문법을 공유하되, 곡마다 완전히 다른 음악적 역할·공간·패턴 문법·타격음 팔레트를 갖는다. 음원 확정 전 전곡 최종 채보는 보류하며, 아래 카드는 승인 및 P02 평가 이후 본격 리마스터의 설계 기준이다.

### TRACK 01 — `LOST SIGNAL` *(Act I · Signal Acquisition)*
- **음악적 정체성**: 130 BPM · Fm · Piano Glitch. 모티프 S(`F–A♭–C–B♭`)의 원형 제시와 붕괴.
- **메인 스토리 역할**: 무너진 디지털 좌표계 속에서 처음 "응답 없는 신호"를 포착하는 출발점.
- **대표 시각 공간/오브제**: 찢어지는 스위스 좌표 격자 + 피아노 음마다 조립되는 거대한 신호 호(Signal Arc) + BREAKDOWN의 흑백 `PAPER VOID`.
- **곡만의 패턴 문법**: **정교한 PULSE 순간이동으로 선율의 3+3+2 엇박을 찍고**, 빌드업과 스네어 롤에서 **FLOW 마름모로 회피 회랑을 훑으며**, 16.10 픽업 런과 HOOK B 상승선에서 **TRACE로 신호 호를 직접 그려내는** 균형형 기준곡.
- **타격감·효과음 팔레트 (`lost-signal`)**: 맑은 유리 피아노-클릭 어택 + 원곡 음정에 공명하는 크리스털 하모닉 + 킥 타격의 단단한 위상 락(Phase Lock) 저역 펄스.
- **긴장과 해소**: Bar 15–16 수렴 스네어 롤 → Bar 16.14 `SIGNAL FOUND` 2스텝 정적 → Bar 17.0 십자 임팩트와 안전 포켓으로의 즉각 PULSE 워프.
- **기억에 남는 대표 장면**: Bar 16.10–16.13의 4연속 상승 픽업(`B♭4→C5→D♭5→E5`)을 손가락 TRACE로 긋고 정적 뒤 Drop 1 첫 음 `F5`로 순간이동하는 순간(→ **PHASE 02 실험 구간에 실제 구현 완료**).
- **난이도 발전**: NORMAL(정박 피아노 중심 + 여유로운 PULSE 워프 & 기본 FLOW) → HARD(3+3+2 모티프 당김음 + 교차 빔 사이 워프 + 픽업/상승 TRACE) → EXPERT(드롭 폴리리듬 & 양손 교대 고속 PULSE + 좁은 안전 포켓 회피 동선).
- **다시 플레이할 이유**: "음악을 직접 연주하며 빔 사이를 순간이동하는" 가장 순수하고 투명한 스코어 어택 기준곡.

### TRACK 02 — `SYNAPTIC ERROR` *(Act I · Neural Overload)*
- **음악적 정체성**: 155–174 BPM · C#m → Dm (+1 반음 전조) · High-tech Glitch D&B. *(§2.4 후보 A 비교 우선 대상)*
- **메인 스토리 역할**: 포착한 신호가 회로를 과열시키며 신경망이 폭주하는 첫 위기.
- **대표 시각 공간/오브제**: 맥동하는 36노드 신경망 메시 + 애시드 그린 벡터하트 + SWITCH 구간의 반전 페이퍼 하프타임.
- **곡만의 패턴 문법**: **고속 교차 PULSE(좌우 스네어/킥 핑퐁 워프)** + 수축 링 틈을 빠져나오는 **짧고 날카로운 FLOW 슬라이드** + DROP B 전조 시 신경망 간선을 따라 달리는 고속 지그재그 TRACE.
- **타격감·효과음 팔레트 (`synaptic-error`)**: 건조하고 날카로운 디지털 글리치 스냅 + 금속성 브레이크 클릭 + 전조 시 근음이 C#→D로 반음 상승하는 전기적 스파크.
- **긴장과 해소**: DROP A의 끊임없는 2스텝 압박 → Bar 33 `SWITCH` 하프타임의 급격한 감속과 무게감 → Bar 49 반음 전조와 함께 이중 메시 폭발.
- **기억에 남는 대표 장면**: `SWITCH` 구간에서 빠른 연타가 멎고 묵직한 리스 베이스를 따라 거대한 반원 FLOW를 그리다, Bar 49 반음 전조 첫 박에 중앙으로 워프하며 벡터하트가 점화되는 순간.
- **난이도 발전**: NORMAL(2스텝 킥/스네어 중심 교차 PULSE) → HARD(수축 링 틈을 통과하는 FLOW + 8분 스네어 연타) → EXPERT(양손 교대 16분 신스/브레이크 핑퐁 + 회전 링 회피 중 짧은 워프 연쇄).
- **다시 플레이할 이유**: 빠른 교차 타격과 링 돌파의 아드레날린, 전조 구간의 콤보 유지 쾌감.

### TRACK 03 — `AFTERLIGHT` *(Act I Finale · Radiant Nostalgia)*
- **음악적 정체성**: 146 BPM · B♭M (차용 B♭m) · Emotional Artcore.
- **메인 스토리 역할**: 과열 뒤 찾아오는 1막의 해방. 깨진 신호가 여름날의 잔광과 그리움으로 번지는 안도의 정점.
- **대표 시각 공간/오브제**: 주간 종이 바탕(`#F7F8F6`) + 35mm 아날로그 하늘/프리즘/수평선 콜라주 플레이트 + 9분절 금빛 태양 + 유리 벨 별자리.
- **곡만의 패턴 문법**: **유려하고 긴 선율 TRACE(펠트 피아노 지속음과 아르페지오 곡선)** + 유리 벨 카논 메아리를 순차적으로 줍는 **아치형 FLOW 궤적** + 최소한의 정밀 PULSE.
- **타격감·효과음 팔레트 (`afterlight`)**: 맑고 긴 유리 벨 공명 + 부드러운 펠트 해머 어택 + TRACE 중 따뜻하게 번지는 시머 하모닉.
- **긴장과 해소**: `AFTERIMAGE` 차용 단조의 그림자 → `ASCENT` 합창 상승 → Bar 48.12의 **1박 완전 정적** → `LIGHT B` 황금빛 만다라 개방.
- **기억에 남는 대표 장면**: Bar 48.12 모든 소리와 탄막이 1박 동안 완전히 멈춘 정적 속에서 단 하나의 정지 HOLD TRACE를 품고 있다가 `LIGHT B` 첫 박에 찬란한 유리 벨 아치를 그리는 순간.
- **난이도 발전**: NORMAL(느긋한 HOLD와 넓은 선율 TRACE 중심) → HARD(유리 벨 에코 FLOW + 잔상 레이저 회피) → EXPERT(긴 복합 곡선 TRACE 직후 잔상 회랑을 가로지르는 정밀 워프 + 카운터 멜로디 연주).
- **다시 플레이할 이유**: 탄막 압박보다 "빛과 선율을 손으로 그리는" 감성적 카타르시스와 기억 복원 포스터(`18/18`) 수집.

### TRACK 04 — `ZERO DIVISION` *(Act II · Recursive Fracture)*
- **음악적 정체성**: 180 BPM · Dm (D Dorian 클라이맥스) · Glitch Hardcore / 7/8 + 5/8 변박.
- **메인 스토리 역할**: 2막의 시작. 세계의 규칙 자체가 0으로 나뉘며 공간과 박자가 재귀적으로 쪼개지는 충격.
- **대표 시각 공간/오브제**: 일렉트릭 블루 `÷` 심볼 + 아레나를 2·4·8칸으로 가르는 재귀 분할 구역(`DIVISION ZONE`) + `NULL`의 1샘플 붕괴 공간.
- **곡만의 패턴 문법**: **안전 칸(`OPEN CELL`) 안팎을 정확히 점프하는 전술적 PULSE 워프** + 7/8(`3+2+2`)·5/8(`3+2`) 홀수 박자 강세를 그대로 체감하는 비대칭 타격 리듬 + 분할 직전 경계를 미끄러지는 FLOW.
- **타격감·효과음 팔레트 (`zero-division`)**: 날카롭고 건조한 인더스트리얼 릴레이 클릭 + 금속 절단 트랜지언트 + `ZERO` D Dorian 재조립 구간에서만 열리는 맑은 벨 공명.
- **긴장과 해소**: `DIVISION` 16마디 연속 변박·분할 압박 → `NULL` 8마디의 극단적 비움과 고요한 틱 → `ZERO`에서 쪼개졌던 S가 하나의 옥타브로 재결합.
- **기억에 남는 대표 장면**: 7/8과 5/8이 교대하며 화면이 사분할·팔분할되는 가운데, 매 다운비트마다 새로 열리는 `OPEN` 칸으로 정확히 PULSE 워프하며 생존과 리듬이 하나로 맞아떨어지는 쾌감.
- **난이도 발전**: NORMAL(2·4분할 + 정박 안전 칸 워프) → HARD(7/8·5/8 비대칭 강세 PULSE + 스네어 반격 분할) → EXPERT(이동하는 안전 구역을 추적하는 FLOW + 고속 분할 사이 양손 정밀 워프).
- **다시 플레이할 이유**: 변박자의 중독적인 그루브와 공간 퍼즐적 쾌감을 동시에 정복하는 고난도 마스터피스.

### TRACK 05 — `FALSE MEMORY` *(Act II · Double Exposure & PHANTOM Pilot)*
- **음악적 정체성**: 136 BPM (bar 36 2/4) · Fm · Vocal Dream Pop / Half-time Breaks *(외부 음원 — 권리 확인 필수)*.
- **메인 스토리 역할**: 깨진 세계가 "존재하지 않았던 방과 목소리"라는 달콤하고 씁쓸한 거짓 기억으로 덮이는 서사적 전환점.
- **대표 시각 공간/오브제**: 아날로그 사진 인화지(`#F3EEE6`) + 4° 어긋난 이중 노출 방 + 콘택트 시트 + **PHANTOM 파일럿(인물 이중 노출 및 클라이맥스 정합)**.
- **곡만의 패턴 문법**: **보컬 프레이즈의 호흡을 가리지 않는 절제된 TRACE·PULSE** + `EXPOSURE`(무보컬 드롭)에서는 공간 액션과 `RECALL` 기억 예고(라벤더 점선과 실제 위치의 미세한 어긋남)를 읽는 심리전 + 클라이맥스 보컬 정점에서 어긋난 좌표를 정렬시키는 정밀 타격.
- **타격감·효과음 팔레트 (`false-memory`)**: 아날로그 테이프 필터가 걸린 따뜻한 목관/필름 셔터 클릭 + 잔향 짧은 파스텔 공명(보컬 대역 1–4 kHz를 비워 목소리를 절대 가리지 않음).
- **긴장과 해소**: `LATENT IMAGE` 보컬 절정 → `EXPOSURE` 보컬이 사라진 35mm 필름 드롭(인물 후퇴, 순수 리듬 액션 전면) → `FADE` 역재생 표백 → `FALSE MEMORY` 보컬과 드롭이 합쳐지며 두 인화가 마침내 하나로 겹침.
- **기억에 남는 대표 장면**: `FALSE MEMORY` 클라이맥스 첫 보컬 고음에서 어긋나 있던 두 장의 PHANTOM 인화가 플레이어의 타격과 함께 단 1픽셀 오차도 없이 정합되는 순간.
- **난이도 발전**: NORMAL(보컬 주요 호흡 + 단순 RECALL 1종) → HARD(보컬 뉘앙스 TRACE + 이동 RECALL 예고 읽기) → EXPERT(EXPOSURE 드롭의 고속 필름 프레임 워프 + 페이크/이동 RECALL 속 정확한 공간 판단).
- **다시 플레이할 이유**: 음악·서사·감정·인물(PHANTOM)이 가장 깊이 결합된 "소장하고 반복 감상하고 싶은" 대표 작품.

---

## 4. 본편 13곡 전체 발전 방향 (PHASE 01 / 08 — 신규 제작 미착수)

> 06~13번은 현재 코드 제작을 시작하지 않는다. 5곡 리마스터 품질 게이트 통과 이후, **"팔레트·속도만 바꾼 반복 0건"** 을 원칙으로 4막 + 코다의 장르·공간·플레이 경험을 아래와 같이 확장한다.

| 막 | 곡 | 음악 색채 차별화 (01~05와 겹치지 않게) | 핵심 플레이 경험 (공통 3노트 조합) | 아트 방향 (`SIGNAL + ECHO`) |
|---|---|---|---|---|
| **I. SIGNAL** | 01~03 | Piano Glitch / Glitch D&B / Sunlit Artcore | 기준 워프 · 교차 고속 · 선율 TRACE | 좌표 격자 · 신경망 · 아날로그 하늘 콜라주 |
| **II. FRACTURE** | 04~05 | Odd-meter Hardcore / Vocal Dream Pop | 공간 분할 · 기억 예고 & PHANTOM 파일럿 | 재귀 분할 · 이중 노출 인화지 |
| **II Finale** | **06 `GRAVITY WELL`** | 165 BPM · Cm · 다크 일렉트로닉 / 셰퍼드 하강 신스(피아노 최소화, 무거운 아날로그 브라스·드론) | **무게와 끌림**: 중심 인력에 저항하며 바깥 FLOW 궤도를 유지하고, 임계점에서 중심으로 과감히 PULSE 다이브 | 심흑 + 소듐 옐로 휘어진 중력 우물, 타원 궤도 렌즈 왜곡 |
| **III. PERCEPTION** | **07 `CHROMATIC VEIL`** | 174 BPM · EM · 재즈 아트코어(워킹 베이스, 스윙 라이드, 색소폰/일렉트릭 피아노 재화성) | **스윙과 유희**: 탄력 있는 셔플 PULSE 리듬 + 변화하는 아레나 프레임을 따라 경쾌하게 꺾이는 FLOW | 벨벳 다크 + 틸/사프란 반투명 색면 무대(로스코+바우하우스) |
| **III** | **08 `PARADOX`** | 190 BPM · G#m · 뉴로펑크(회문 구조, 리버스 퍼커션, 날카로운 신경 베이스) | **시간차와 회문**: 앞 프레이즈의 동선을 정확히 역재생으로 되짚는 대칭 TRACE와 시간차 폭발 회피 | 흑/백 반분 거울 공간 + 울트라바이올렛 `⇄` |
| **III Finale** | **09 `SILENT BLUE`** | 110 BPM · D♭ Lydian · 미니멀 앰비언트 피아노 & 수면 필드 리코딩 | **침묵과 극도의 정밀**: 노트 수는 극도로 적지만, 고요한 수면 위 단 한 점의 완벽한 타이밍과 흔들림 없는 HOLD TRACE | 깊은 남색 수면 + 아이스 블루 파문, 압도적 여백 |
| **IV. ASCENT** | **10 `GOD COMPLEX`** | 200 BPM · B♭m→Cm · 오케스트럴 하드코어(팀파니, 현악 오스티나토, 금관 팡파르, 파이프 오르간) | **스케일과 장엄함**: 거대한 회전 기하 구조 사이를 넓은 대각선 워프와 웅장한 합주 동선으로 돌파 | 대리석 아이보리 + 제국 보라/금박 동심 만다라 건축 |
| **IV** | **11 `EVENT HORIZON`** | 210 BPM · C Phrygian · 스피드코어 / 익스트림 브레이크 | **수축하는 극한 생존**: 아레나가 점차 좁아지며 이동 반경이 압축되는 가운데 펼쳐지는 극한 PULSE 연타와 찰나의 대시 | 순백에서 칠흑으로 잠식되는 사건의 지평선 + 포톤 에메랄드 고리 |
| **IV Finale** | **12 `NULL//PULSE`** | 222 BPM · Fm(으뜸음 유보) · 익스페리멘털 아트코어(01~11의 파편 콜라주) | **모든 어휘의 집대성**: 01~11의 대표 패턴 문법이 무채색 공간 안에서 빠르게 교차·재해석되는 최종 시련 | 완전 무채색(잉크+백색) + 찰나의 기억 색 섬광 + 거대 `//` |
| **CODA** | **13 `AFTER THE END`** | 145 BPM · Fm → A♭M · 시네마틱 아트코어(모티프 S의 **최초 B♭→A♭ 해결**) | **귀환과 응답**: 과도한 실패 압박 대신, 01의 찢어졌던 격자를 플레이어의 TRACE와 PULSE로 한 조각씩 다시 이어 붙이는 감동의 피날레 | 재빛 종이 바탕 위 다시 그려지는 핫핑크 신호 호(01의 완전한 대칭) |

---

## 5. 핵심 게임성 보류 제안 (M02 — 구현 보류, 사용자 검토용)

창작 작업 중 발견했으나 **핵심 조작/규칙/판정에 영향을 주므로 이번 배치에서 구현하지 않고 보류한 제안** 2건:

1. **보류 제안 A — `PULSE` 워프 중 짧은 경로 회피 감각 vs 무적 금지 유지**:
   - *현재 규칙*: 워프 착지 즉시 충돌 검사, 이동 경로 스윕 없음, 무적 없음(`TECHNICAL_FOUNDATION.md`).
   - *관찰*: 현재 규칙이 공정하고 악용 여지가 없어 **유지를 추천**한다. 대신 시각적으로만 워프 궤적과 착지 충격파를 강화해 타격감을 확보했다(이번 배치에 구현).
2. **보류 제안 B — `EXPERT` 난이도 전용 동시 입력(2-finger PULSE chord) 및 `RE:SYNC` 랭크 세분화(`S+` / `AA`)**:
   - *기대효과*: 고난도 채보의 표현력 확대 및 상위권 스코어 어택 변별력 상승.
   - *위험*: `rhythm-v2-schema.js`·`score.js`·`record-identity.js` 변경 및 기존 V2 기록 세대 분리 필요.
   - *추천*: P02 대표 구간 사용자(iPhone) 체감 평가가 끝난 뒤 P05 착수 시점에 별도 승인 받아 결정.

---

## 6. BATCH 02 업데이트 — 음원 차별화 실구현, 3곡 대표 쇼케이스 및 고도화 기준

> 작성 기준: BATCH 02 (브랜치 `feature/resync-v2`, 원본 음원·클래식 채보·기존 기록 100% 보존, 고품질 무손실/고비트레이트 우선).
> 본 환경에서는 오디오를 직접 청취할 수 없으므로 음향 설계와 검증은 DSP 코드·실측 피크/RMS·온셋 계측(`[SOURCE]`/`[EXECUTED]`)을 근거로 하며, 최종 음원 선택은 사용자 직접 청취(`[HUMAN-ONLY]`) 후 확정한다.

### 6.1 TRACK 02 `SYNAPTIC ERROR` 독립 Neuro/Glitch D&B 후보 실구현 (Task C)
- **비파괴 후보 경로**: `assets/audio/candidates/synaptic-error-neuro-v2.mp3` (256 kbps, 3.51 MB, `src/tracks/synaptic-error/audio-candidate-meta.js`). 기존 `assets/audio/synaptic-error.mp3` 및 `audio-meta.js`는 1바이트도 수정하지 않았다.
- **독립 DSP 신스 뱅크 (`tools/dsp/synaptic-remaster.mjs`, `tools/render-synaptic-candidate.mjs`)**:
  - `LOST SIGNAL`과 공유하던 `instruments.mjs`의 어쿠스틱 피아노·슈퍼소우 리드·패드·플럭을 **전면 제거**했다.
  - 신규 음색: `fmCyberLead`(2-op FM + 웨이브폴더), `neuroBass`(모노 서브 + 이동 노치/밴드패스 스테레오 리스), `formantChop`(3-포먼트 합성 비언어 보컬 찹 스탭), `acidPluck`(공명 303/FM 아르페지오), `rhodesTine`(SWITCH/BREAK/CODA 전용 글래시 로즈), `glassHollowPad`, `neuroHat`.
  - **편곡 차별화**: 마디 1–8의 `LOST SIGNAL`식 단독 피아노 인트로를 폐지하고 **필터드 브레이크비트 + FM 애시드 펄스 + 포먼트 찹**으로 1마디부터 즉시 고밀도 뉴로 D&B 정체성을 각인시킨다. 155 BPM · 68마디 · C#m→Dm 타임라인은 1:1 유지해 앱 내 라이브러리 TR02 A/B 토글(`ORIGINAL` / `NEURO V2`) 또는 `?audio-candidate=1`으로 즉시 비교 청취·플레이가 가능하다.
  - **실측 계측 (`[EXECUTED]`)**: `peak -1.80 dBFS`, `syncOnsetSec 0.5018s` (리드인 `0.500s` 대비 1.8ms 오차), 구간 RMS `INTRO -18.4 | BUILD -14.0 | DROP A -13.4 | SWITCH -13.1 | BREAK -16.7 | DROP B -13.2 | OUTRO -16.7`.

### 6.2 고도화된 외부 생성 음원 후보 프롬프트 (TR04 인더스트리얼 리마스터 후보 추가)
- 기존 §2.4의 후보 A(TR02), 후보 B(TR03), 후보 C(TR05)를 유지하되, TR04 `ZERO DIVISION`의 자체 변박 DSP(7/8 + 5/8)를 외부 생성 음원과 비교할 필요가 있을 경우를 위한 참고 명세:
  - **TR04 권장 전략**: 7/8 + 5/8 교대 변박과 16분 분할 동기화는 외부 생성 모델보다 자체 DSP(`tools/dsp/zero-division.mjs`)의 결정적 제어가 압도적으로 유리하다. 따라서 TR04는 **원곡 보존 + 추후 믹스 리마스터(피아노 비중 축소·모듈러 릴레이/인더스트리얼 서브 강화)** 를 최우선으로 권장한다.

### 6.3 3곡 대표 게임성 실험 쇼케이스 매트릭스 (Task D & Task F — 전원 연습 전용·기록 미저장)

| 곡 | 쇼케이스 구간 | 핵심 독자 문법 | 검증 상태 (`[EXECUTED]`) |
|---|---|---|---|
| **01 `LOST SIGNAL`** | Bars 13–28 (29.5s · 73유닛) | 3+3+2 PULSE 워프 삼각측량 · 게이트 통과 FLOW · 회전빔 서핑 TRACE | `cli.mjs validate --strict` **73/73 PERFECT, 0 hits, 0 misses (8/8 라우트)** |
| **03 `AFTERLIGHT`** | Bars 45–56 (19.7s · 53유닛) | 펠트 피아노 긴 선율 TRACE · 유리 벨 상공 FLOW 아치 · **48.12 1박 완전 정적 HOLD → LIGHT B 개방** | `cli.mjs validate --strict` **53/53 PERFECT, 0 hits, 0 misses (8/8 라우트)** |
| **04 `ZERO DIVISION`** | Bars 49–58 (10.0s · 35유닛 · **7/8+5/8**) | 매 7/8 다운비트 8분할 오픈 셀 직행 PULSE 워프 · 오픈 셀 간 대각 순간이동 · 5/8 수직 절단선 회피 FLOW/TRACE | Bars 49–58 구간 **35/35 PERFECT, 0 in-window hits, 0 misses (8/8 라우트)** *(참고: `cli.mjs` 전곡 시뮬레이션은 `t=0` 시작 특성상 구간 외 Bar 13/21에서 2회 접촉)* |

> 위 3종 쇼케이스는 모두 **사용자 iPhone 실기기 평가 전 실험 후보**이며, 최종 채보 기준이나 정규 난이도로 확정되지 않았다. 기존 `lostSignalV2` 파일럿과 전곡 클래식 채보는 100% 보존된다.
