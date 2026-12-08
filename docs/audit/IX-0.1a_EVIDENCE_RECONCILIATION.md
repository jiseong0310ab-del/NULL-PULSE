# Phase IX-0.1a — 감사 근거 정합성 검토 / Audit evidence reconciliation

- Baseline: main `45d8929ed765b3752e8d5b98d58b1632dd03ba12` (2026-12-08).
- Pre-overhaul production baseline: Vercel `dpl_64H6CMNYrUxUQSF7q3PzevG3GbbD`, READY, same SHA. This is a development comparison build, not a release-quality or rights approval.
- Audit input A: owner's pasted integrated Gemini report (archive-based, no .git; reported no browser execution).
- Audit input B: PR #14, head `93232589214837f1954eabef3e97dcdf00b4247f`. It contains three audit documents (01–03) and two evidence scripts. These are different reports: do not conflate their scoring proposals, test results or verification environments.
- This subtask is read-only with respect to the game. No test run, listening, device play or browser runtime certification was performed by this reviewer.

## Verified findings at the baseline

| ID | Status | Evidence | Decision |
|---|---|---|---|
| R01 | Confirmed | src/engine/stage.js:8,131; src/chart/geometry.js:4; src/engine/pulse-sync.js fixed node radius | Pixel-based physical constraints and normalized chart placement need a cross-device experiment. Exact difficulty ratios remain model estimates, not measured player outcomes. |
| R02 | Confirmed | src/engine/pulse-sync.js:139–187 | Ordinary rhythm notes are judged on core entry, not pointerdown. Compare direct tap and movement independently before migrating charts. |
| R03 | Corrected | src/engine/pulse-sync.js:17,25–27 | GREAT is 0.085 s, not 0.85 s. Duplicate constants/literals remain a maintainability issue. |
| R04 | Corrected | src/app/game.css:358 | A prefers-reduced-motion media rule exists (animation-duration only). Review transitions, app settings and animation delays separately. Do not report complete absence. |
| R05 | Corrected | src/engine/scoring.js:63,133–134; src/engine/pulse-sync.js:75 | ScoreKeeper graze combo and PulseSync rhythm combo are separate. A hit resets the former, not directly the latter. Verify hold-release and failed-run medal semantics separately. |
| R06 | Confirmed | src/engine/scoring.js:113–119,21–31 | 60/30/10 mix and zero-hit S condition can rank lower rhythm accuracy above higher accuracy. Separate rhythm score, clear status and action medals as an experiment, not a locked final formula. |
| R07 | Confirmed | src/engine/stage.js:27; src/chart/geometry.js:24–42 | Fixed beatSec controls moving hazard progress. For variable tempo, compute elapsed musical beats as tempo.secToBeat(t) minus tempo.secToBeat(tWarn); substituting instantaneous spb alone is insufficient. All consumers (render, collision, validation) must agree. |
| R08 | Confirmed limitation | tools/luminance.html:17–20,80–115 | Luminance averages and flash counting alone do not establish red-flash or regional flash compliance. Existing reports cannot certify accessibility. Improve methodology before claiming safety. |
| R09 | Confirmed unresolved | src/tracks/false-memory/manifest.js:12,18 | Track is playable, source external, license unverified. No conclusion of infringement or commercial permission from metadata. Confirm rights before release; disabling selection alone does not remove public repository exposure. |
| R10 | Confirmed capability | src/app/library-model.js:72,91,103 | Sorting/filtering/grouping functions exist. UI integration should be assessed in the separate product audit. |
| R11 | Confirmed tree fact | Git tree of baseline, recursive; no .github/workflows path | No tracked workflow at baseline. CI permission, cost and runtime remain untested. Vercel deploy success is not test success. |

## Evidence and proposals not yet approved

- The PR #14 audit reports 291 pass, 6 skip, 0 fail out of 297 and 251.1 seconds for npm test; a 10-minute validate:all attempt was incomplete. These are attributed prior executions, not new reviewer results. Older Phase VIII counts differ and are not interchangeable.
- The pasted report's proposed Vector Tether/Echo Core and 92/5/3 scoring differ from PR #14 TRACE/warp-blocking and hit-penalty scoring. Neither is the canonical design. Compare isolated A classic+, B tap warp, C hybrid, D selective solid-wall blocking. Start with equal note timings and existing windows.
- Pure tap warp needs landing-only collision as an initial experiment; no invulnerability grant; test path restrictions separately. A rejected early tap should not automatically be locked into MISS in the initial variant. HOLD pointer ownership must not introduce ambiguous multiple damageable cores.
- Keep pure rhythm accuracy and survival medals as candidate design. Define completed vs incomplete holds, failed runs, assist eligibility, deterministic simultaneous inputs and chart/rules versions before finalizing score/rating.
- Top-K rating with K growing as catalog grows can decrease. No nondecreasing guarantee without a revised formula.
- A true-peak overshoot is not itself proof of actual sample clipping; remeasure decoded output, loudness and listening separately. No universal 3 MB or 6 LU requirement is approved.
- Red flash safety, device timing, human playability, browser UI, audio rights, actual performance and music quality remain separate validation items. Do not shrink validation coverage solely for speed.
- PR #14 has missing planned documents 00 and 04–11; retain as partial source, not final roadmap.

## Next microtasks (not completed by this commit)

1. IX-0.1b: compare all three existing PR documents and evidence scripts line by line; reconcile numerical simulations and unverified claims.
2. IX-0.1c: inventory missing evidence and resolve which decisions require experiments; freeze a decision ledger (accepted / hypothesis / rejected / deferred).
3. IX-0.2a: write granular implementation workflow and handoff rules; no assumption that a phase can be completed in one session.
4. IX-0.2b: write experimental game rules and acceptance criteria, keeping legacy game intact.
5. IX-0.3: inspect package scripts and workflow permissions, then introduce fast and full CI in separate reviewed steps.

Every microtask must distinguish observed code, prior reports, newly executed tests, hypotheses and human-only checks. Keep branch changes narrow; record exact SHA, changed files, commands and outstanding failures. Never mark a whole phase complete from a document or a successful deployment.
