> **[HISTORICAL — SUPERSEDED BY RE:FOUNDATION]** 이 문서는 IX-0 초기 감사 시점(`45d8929`)의 계획서로 보존됩니다. 현재 최상위 철학과 실행 로드맵은 [DESIGN_BIBLE.md](DESIGN_BIBLE.md) 및 [CURRENT_STATUS.md](CURRENT_STATUS.md)를 참조하세요.

# NULL//PULSE next-generation plan — working baseline

Baseline main 45d8929 / production dpl_64H6CMNYrUxUQSF7q3PzevG3GbbD. Read AGENTS.md and docs/audit/IX-0.1c_DECISION_LEDGER.md first. This plan intentionally does not lock unresolved gameplay design. The owner chooses the core after playing the comparison.

## Phase map
| Stage | Scope | Gate |
|---|---|---|
| IX-0 | Audit reconciliation, work rules, experiment contract, CI bootstrap | Evidence and decision ledger; inspectable CI execution or documented blocker |
| IX-1 | Isolated gameplay lab | Same music comparison; reliable input/visual feedback, owner iPhone decision |
| IX-2 | Core engine V2 | Normalized geometry, event ordering, rhythm/action separation, scoring, compatibility and regression |
| IX-3 | Product design | Menu/library/HUD/result/settings/tutorial, accessible visual grammar, browser and owner QA |
| IX-4 | Reference tracks 01 + 04 | New chart, audio and art standards tested on low/high load reference |
| IX-5 | Mastery and records | Versioned storage, rating, practice, medals/challenges and course |
| IX-6 | 02/03/05 remaster | Consistency, rights for 05, audio and human/device checks |
| IX-7 | Production intelligence | On-demand skills, deterministic CLI, references, testable quality assets |
| X | Tracks 06–13 | Waves: 06; 07–09; 10–13, no new production earlier |
| XI | Release mastering | Device, timing, flash, rights, quality, migration, localization and distribution |

## IX-0 microtask sequence
- IX-0.1a baseline evidence: recorded in PR15.
- IX-0.1b arithmetic/logic review: 7 fixtures recalculated; no repo test execution.
- IX-0.1c decision ledger: accepted vs hypothesis vs rejected vs deferred.
- IX-0.2a working agreement: AGENTS.md and this plan.
- IX-0.2b experiment contract: docs/GAMEPLAY_LAB_SPEC.md; not final production rules.
- IX-0.3a inspect package, test dependencies, runner permissions; docs/CI_BOOTSTRAP.md.
- IX-0.3b fast workflow (separate PR), observe actual status, capture logs if failed.
- IX-0.3c full unit + unchanged chart coverage, separate job/matrix; verify skips, resource and runtime; no claim until executed.
- IX-0.3d browser smoke and flash test architecture: separate follow-on after basic CI, not bundled with the first workflow.

## IX-1 microtasks (split further at execution)
- 1.1a: map existing audio, track load, renderer, time and reset contracts.
- 1.1b: build standalone lab shell, accessible mode and segment selection, no production imports with side effects, no production localStorage.
- 1.1c: connect one track's Conductor and safe transport lifecycle; verify loading, count-in, pause/retry and cancellation. Actual audio required; silent prototype not equivalent.
- 1.1d: build immutable tap fixture from 01; same timed notes/hazards for A/B; document segment choice and boundary notes.
- 1.2a: pure candidate selection and grade module; unit tests for times, coordinate validity, ties, stale/duplicate input and exact boundaries.
- 1.2b: pointer router, event sequence, capture/cancel; unit and browser tests.
- 1.2c: A legacy-like normalized entry and B tap warp using same clock; logical vs visual position; warp landing, no immunity, cooldown.
- 1.2d: stage integration, deterministic ordering, metrics, paused/late events.
- 1.2e: safe visual/sound feedback; compare equivalent presentation; no flash enhancement.
- 1.3a: test B hold ownership and completion separately; don't conflate hold changes with base A/B.
- 1.3b: TRACE ordered links and pointer path interpolation.
- 1.3c: SLASH gesture crossing vs independent dash, cooldown, cancellation.
- 1.3d: C combined special notes; then D explicitly marked barrier policy; paired comparison and fair fallback.
- 1.4a: choose 04 variable-meter fixture; measure density and reach, telegraph and landing.
- 1.4b: 02/03 fixtures only if needed to test high-density and sustain.
- 1.5a: preview deployment pinned to lab branch; verify exact SHA, smoke, and no production data changes.
- 1.5b: owner's actual iPhone trials; record preference, failures, confusion, fatigue.
- 1.5c: fix reproducible defects, repeat trials and document final rule choice. Do not advance into production engine until the gate is met.

## Further phases: decomposition before implementation
IX-2: geometry metric/transform contracts; tempo elapsed-beat model; shared geometry call sites; input timestamp mapping; input ownership; deterministic sequencing; tap grade; warp/spatial outcomes; holds/trace/slash separately; survival & scoring scenarios; validators and legacy test compatibility; storage migration and app integration. Each gets its own review and tests. Preserve legacy until replacements pass.
IX-3: actual screen audit first; design tokens; menu and nav; track library; HUD; feedback/VFX; results and retry; tutorial; settings/accessibility/i18n; device QA. No wholesale redesign from prose only.
IX-4: decoded audio measurements, DSP mastering pipeline, TR01 audio/chart/art/QA separately; TR04 stress case similarly. Both reference gates before setting production skills.
IX-5: pure record schema/eligibility; migration/backup; difficulty metrics; fixed-version rating; records UI; medals/challenges; practice loop and playback clock; course after enough tracks.
IX-6: individual track reviews, independent chart, audio, art and actual QA. No automatic acceptance because 01/04 work.
IX-7: inventory validated assets, define CLI schemas, create one skill at a time, deterministic fixtures, independent AI-like dry run.
X/XI: split every track into existing P0–P4 and each gate's own microtasks. Release checks separate human and automated evidence.

## Parallel issues
Rights for TR05: license unverified; public asset exists. Owner must verify generation terms/account/date and rights; no assumed permission or legal violation. Do not treat track hiding as removal of asset exposure.
Safety: existing reduced-motion CSS incomplete, luminance checker averages regions and lacks red-flash analysis. Immediate design conservatism and separate measured safety fixes; never certify from proxy frequency alone.
CI: no tracked workflows at baseline. Vercel READY only means build/deploy ready. Local checkout blocked in assistant runtime; use GitHub Actions or report permissions blockage. Keep legacy regression intact.

## Checkpoint rule
Record commit, PR, actual commands/result, unresolved defects and next smallest task. Any user/device gate is genuinely blocking for the corresponding design decision; other independent safe work can continue. Do not claim asynchronous work or skip design review just to advance the phase.
