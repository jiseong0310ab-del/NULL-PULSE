# NULL//PULSE

음악·공간·공격 패턴이 하나의 시간축 위에서 움직이는 모바일 세로형 리듬 액션 게임. 정적 웹(빌드 없음)으로 동작한다.

| 페이지 | 내용 |
|---|---|
| `index.html` | 기존 130 BPM 무한 회피 모드 (변경 없음) |
| `preview.html` | **TRACK 01 — LOST SIGNAL** 오디오 + 채보 프리뷰. WATCH(감상) / PRACTICE(드래그 이동, 플릭·더블 탭 대시) |

## 실행

```bash
python3 -m http.server 8080
# http://localhost:8080/preview.html
```

ES 모듈을 쓰므로 `file://`로 열지 말고 정적 서버(또는 GitHub Pages)로 연다.

## 개발

```bash
npm test            # 39개 테스트 (작곡 구조, 화성, 모티프, 채보 싱크·공정성, 오디오 자산, 엔진)
npm run validate    # 채보 리포트: 싱크 / 예고 / 5개 화면 생존 경로 / 탈출 가능성 / 밀도
npm run render      # score.js → assets/audio/lost-signal.mp3 + audio-meta.js 재생성 (ffmpeg 필요)
```

의존성 없음(Node 22 내장 기능만 사용). `tools/analyze-audio.py`는 선택 사항(numpy/scipy/matplotlib).

## 문서

- [`docs/TECH_SPEC.md`](docs/TECH_SPEC.md) — 시간 모델, 데이터 포맷, 판정·랭크, `index.html` 통합 단계 (후속 구현용)
- [`docs/LOST_SIGNAL_COMPOSITION.md`](docs/LOST_SIGNAL_COMPOSITION.md) — 작곡·사운드·채보 설계 결정과 측정값
- [`docs/TRACK_ROADMAP.md`](docs/TRACK_ROADMAP.md) — TRACK 01–04 구조와 콘셉트

## 디자인 규칙

배경 `#09090B`, UI·플레이어 `#FFFFFF`, 위험 `#FF1E56`. 직각 UI, 날카로운 벡터, 모노스페이스 타이포. 네온 발광·그라데이션·이모지 금지. 곡마다 색이 아니라 공간 구조·움직임·타이포그래피로 차별화한다.
