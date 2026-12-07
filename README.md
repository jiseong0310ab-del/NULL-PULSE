# NULL//PULSE

박자를 읽고 공격을 통과하는 모바일 세로형 리듬 액션 게임. 정적 웹으로 실행된다.

| 페이지 | 내용 |
|---|---|
| `/` | LOST SIGNAL의 NORMAL, HARD, EXPERT 스테이지와 섹션 연습 |
| `/preview.html` | 감상, 파형 탐색, 채보 큐, 메트로놈, 싱크 진단이 있는 개발 프리뷰 |
| `/preview.html?difficulty=hard` | HARD 채보 검증. `difficulty=expert`로 EXPERT 검증 |
| `/tools/frames.html` | 고정 시각 포스터 프레임 시트. 자동 조종이 채보를 플레이한 상태로 렌더러를 검수한다 |
| `/tools/posters.html` | 타이틀, 앨범 아트, 랭크별 결과 포스터 |
| `/tools/type-specimen.html` | NP GRID 디스플레이 서체 견본 |

드래그로 이동한다. 빠른 직선 플릭 또는 짧은 두 번 탭으로 대시한다. 공격이 격발되는 순간 대시로 관통하면 저스트 대시가 된다. 곡별·난이도별 최고 점수와 랭크는 같은 브라우저에 저장한다.

## 실행 및 검증

```bash
npm run serve
npm run art        # assets/art/*.svg를 렌더 코드에서 다시 생성
npm test
npm run validate
node tools/validate-chart.mjs expert
node tools/render-track.mjs lost-signal --no-mp3
```

`npm run serve`는 3000번 포트에서 실행한다. 웹사이트 배포에 빌드 단계나 외부 API가 필요 없다. WAV 전용 렌더는 다이내믹스 테스트용 파일을 만들며 배포용 MP3를 보존한다.

## 문서

- [기술 명세](docs/TECH_SPEC.md)
- [LOST SIGNAL 작곡 및 원본 NORMAL 채보 설계](docs/LOST_SIGNAL_COMPOSITION.md)
- [비주얼 시스템](docs/VISUAL_SYSTEM.md)
- [곡 로드맵](docs/TRACK_ROADMAP.md)
