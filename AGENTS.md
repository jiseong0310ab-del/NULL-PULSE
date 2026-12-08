# NULL//PULSE — agent working agreement

Read this before making changes. Owner priority: depth, evidence and quality over phase count. Do not assume any agent's previous design or test claims are correct. A phase is not one task.

## Start each session
1. Inspect main HEAD, open PRs and relevant branch HEAD. Compare changes since last handoff. Do not overwrite another agent's work.
2. Read docs/NEXT_GENERATION_PLAN.md and the specific linked work item if present. During IX-0, consult docs/audit/IX-0.1c_DECISION_LEDGER.md on the planning branch. Treat historical audit reports as evidence, not authoritative implementation instructions.
3. Identify one small, reviewable objective. Read the complete relevant functions, callers, tests and data contracts before writing. Record assumptions, competing approaches, selected design, scope and non-goals.
4. Preserve current playable tracks and historical record data. Do not begin tracks 06–13 before the owner-approved V2 foundation and reference track quality gates.

## Development discipline
- Work on a branch; narrow commits with clear purposes; no unrelated refactoring. Pin baseline, inspect diffs and verify resulting branch SHA. Keep recoverable progress if a session stops.
- Define input/output, timing units, state transitions, invariants, cancellation and failure behavior. Add positive, negative and boundary fixtures; cross-check rendering/physics/validator geometry. Change chart versions when gameplay content changes.
- Prefer existing vanilla ESM, audio clock, chart compiler and Canvas system. Do not add runtime dependencies, overwrite original media, remove legacy record keys or introduce speculative frameworks without a justified decision.
- Test changed logic before integration; full regression before production release. Use separate preview for experimental gameplay; no writes to existing player records from a lab. Do not promote a preview automatically.
- Always label evidence: SOURCE (inspected code), EXECUTED (actual command and exit), REPORTED (other author or historic log), HYPOTHESIS, HUMAN-ONLY. If a test could not run, say why. Zero failing tests does not prove enjoyment, real-device usability, music quality, rights or accessibility compliance.
- When network prevents checkout, GitHub connector can read/write text; use Actions for repository-integrated tests if authorized. Do not invent test success or replace binary assets through text-only APIs. Use minimal GitHub permissions; never store secrets in code.
- Inspect the full diff after implementation, including failure/cleanup/race paths. Fix regressions before advancing; avoid presenting unfinished work as complete.
- Every session ends with a durable handoff: exact branch, commit, PR, what changed, test commands/results/skip reasons, unresolved issues, and next smallest task. Maintain a separate status for source implementation, CI, preview, and human/device approval.

## Quality and release gates
- Rhythm judgments must use audio-aligned input timestamps; visual effects must not alter scoring. No new warp immunity by accident. Spatial difficulty and touch reach must be verified, not inferred from coordinate normalization alone.
- Preserve existing music and chart data; track external rights independently of technical gates. Unverified rights are a release blocker, not a legal verdict.
- Conservative flash design plus real general/red flash analysis; honor reduced-motion across CSS and canvas. Do not claim accessibility certification from a frequency cap or proxy detector.
- Automated playability is evidence of a model's reachable route, not human playability. User's iPhone playtest is a distinct decision gate. Broader devices and human checks remain release gates, not fabricated prerequisites already passed.
- Keep release checklist, engineering quality checks and subjective quality review separate. No destructive changes or broad feature changes just to pass checks.

## Working sequence
Analyze → alternatives → specification → smallest implementation → targeted tests → diff review → regression/preview → human feedback where applicable → handoff. Repeat if any quality gate fails. Only the owner or explicit evidence can settle open game-feel decisions.
