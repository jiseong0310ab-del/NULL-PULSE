# NULL//PULSE

음악을 시각화하고 그 모션 그래픽 자체를 플레이하는 모바일 세로형 리듬 액션 게임. 순수 ESM 정적 웹으로 실행된다.

현재 **TR.01–05**(`LOST SIGNAL`, `SYNAPTIC ERROR`, `AFTERLIGHT`, `ZERO DIVISION`, `FALSE MEMORY`)가 플레이 가능하며, 13곡 콘셉트 앨범(`TR.06–13`은 `concept` 단계)으로 확장 중이다.

| 페이지 | 내용 |
|---|---|
| `/` | 13곡 라이브러리 및 TR.01–05 본편 스테이지 (`RE:SYNC V2`: TR.01/03 · `Classic`: TR.02/04/05), 섹션 연습·쇼케이스·캘리브레이션 |
| `/preview.html` | `?track=<id>&difficulty=<id>`로 플레이 가능한 곡의 오디오·파형·채보 큐·싱크 진단 프리뷰(현재 Classic 조작 기반, V2 통합 예정) |
| `/tools/frames.html` | 고정 시각 포스터 프레임 시트 및 렌더러 검수 |
| `/tools/posters.html` | 타이틀, 앨범 아트, 랭크별 결과 포스터 |
| `/tools/luminance.html` | 광과민(초당 3회 미만 점멸) 진단 도구 |
| `/tools/type-specimen.html` | NP GRID 디스플레이 서체 견본 |

- **RE:SYNC V2 (`TR.01`, `TR.03`)**: `PULSE`(직접 터치+워프), `FLOW`(드래그 통과), `TRACE/HOLD`(궤적 추적) + 자유 회피/`DASH` 보조.
- **Classic (`TR.02`, `TR.04`, `TR.05`)**: 드래그 이동 + 플릭/더블탭 대시 + 저스트 대시 관통.
- 곡별·난이도별 기록은 `localStorage`에 버전별 키(`nullpulse.resync.v1.best.*`, `nullpulse.stage.v3.best.*`)로 분리 보존된다.

## 실행 및 검증

```bash
npm run serve                 # http://127.0.0.1:3000 정적 서버
npm run art                   # assets/art/*.svg 재생성
npm test                      # 전체 Node 테스트 스위트 실행
npm run tracks:status         # 13곡 P0–P4 자동 게이트 현황
npm run validate:all          # 플레이 가능 전곡 채보 도달성 검증
node tools/validate-resync-pilot.mjs
node tools/validate-resync-catalog.mjs
```

웹사이트 배포에 빌드 단계나 외부 API가 필요 없다. 오디오 디코드 검증 테스트는 `ffmpeg`가 설치되어 있을 때 활성화된다.

## 권위 문서 (RE:FOUNDATION)

- [설계 철학 (DESIGN BIBLE)](docs/DESIGN_BIBLE.md)
- [3계층 아키텍처 (ARCHITECTURE)](docs/ARCHITECTURE.md)
- [품질 기준 & 5단계 성숙도 (QUALITY STANDARD)](docs/QUALITY_STANDARD.md)
- [재사용 역량 등록부 (CAPABILITY REGISTRY)](docs/CAPABILITY_REGISTRY.md)
- [트랙 제작 표준 — 12단계 + P0–P4 게이트](docs/TRACK_PRODUCTION_STANDARD.md)
- [5곡 품질 감사 & 저장소 분류표 (TRACK QUALITY AUDIT)](docs/TRACK_QUALITY_AUDIT.md)
- [현재 현황 & 로드맵 (CURRENT STATUS)](docs/CURRENT_STATUS.md)
- [설계 결정 기록 (DECISION LOG)](docs/DECISION_LOG.md)

