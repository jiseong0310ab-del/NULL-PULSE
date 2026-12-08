# IX-0.3a — CI bootstrap and validation strategy

Baseline main 45d8929. No tracked .github/workflows paths in baseline Git tree. GitHub Actions runs endpoint reports zero runs at inspection. Repository is public. Connector can read and write ordinary files, but workflow write permission must be proven by actual write. Local git ls-remote failed DNS in the assistant container. Node v22.16.0 is installed locally but there is no complete checkout or binary access via GitHub text connector.

## Existing commands inspected
- npm test = node --test tests/*.test.mjs (not a build step). Prior PR14 report: 297 tests, 291 passed / 6 skipped / 0 failed, 251.1s in its VM. Not a new measurement.
- npm run tracks:status / track:gate = tools/track-gate.mjs. Exits nonzero if a manifest claiming playable fails an automated gate; does not certify legal rights or actual human play.
- npm run validate:all = serial shell loop over playable IDs from track-gate --playable, running validate-chart.mjs. Existing validation = 11 fields × 2 speeds × 3 difficulties per track. Prior 10min run incomplete; actual current runner performance unknown.
- tools/validate-chart.mjs accepts track ID and optional NORMAL/HARD/EXPERT. It returns exit code 1 for failures. No coverage reduction is approved.
- Audio test files use ffmpeg when available and skip render-only tests if build WAV absent. Record these explicit skips; no claim of decoded or rendered audio checks if prerequisites missing.

## Bootstrap stages
1. Fast CI job: GitHub-hosted Ubuntu + Node 22, dependency-free; node --test tests/engine.test.mjs tests/pulse-sync.test.mjs tests/chart-macros.test.mjs tests/audio-cache.test.mjs tests/registry.test.mjs; then npm run tracks:status. These were inspected for dependencies. This is a selected smoke/unit subset only (not full QA). Read-only token; no deploy, secrets, or write permissions. Actions pinned to reviewed release commits. Verify PR job status and logs.
2. Full npm test job: preserve all original tests; ensure ffmpeg installed, report version and skips. Measure duration; do not label 291/297 as current until observed. Use timeout based on observed baseline with room for variance.
3. Full chart validation: use one job per playable track (or track+diff if measured necessary) with identical existing fields/speeds. Verify matrix covers actual registry playable IDs, not silently skip new songs. Compare results with prior coverage; parallel jobs are not a claim of speedup before measurement. Separate expensive validation from fast feedback, and keep full check before production changes.
4. Browser and flash checks: separately design reproducible browser runner, safe red/general region analyzer fixtures, screenshots and input interaction; do not bolt on an unverified dependency or treat proxy as compliance. Add after CI works.
5. Deployment gate and branch protection may require administrative settings; no production deploy in CI without owner authorization. Vercel READY is independent of test and human approval.

## First-run completion criteria
Workflow file committed to isolated CI branch, PR created, GitHub Actions run identified with correct SHA, actual step result reported. If workflow permission or runner is blocked, preserve attempted evidence and report it; do not mark CI operational. Full regression and chart coverage are independent microtasks and must be observed separately.
