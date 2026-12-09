# NULL//PULSE — agent working agreement

Read this before making changes. Owner priority: depth, evidence and quality over phase count. Do not assume any agent's previous design or test claims are correct. A phase is not one task. For owner-assigned upper-model creative work, follow the cost-efficient execution profile below.

## Upper-model creative execution profile (owner-approved)
Read the relevant section of [CREATIVE_DIRECTION.md](docs/CREATIVE_DIRECTION.md) (M01–M06) when delegated creative work requires it. For such work, this profile overrides the generic workflow below where it specifies different verification timing, Git responsibilities, reasoning depth or batching. All data safety, scope, release and user-approval gates remain in force.
- Spend reasoning and tokens on difficult design, graphics, music, charting and code. Resolve straightforward errors directly with proportionate investigation; hand off non-blocking issues. No redundant self-audits or exhaustive tests when GPT can verify later. Run only checks essential to unblock work; never claim unrun tests succeeded.
- Do not routinely create/manage/review/merge PRs, poll CI or deploy. Preserve recoverable commits on the approved branch and push if possible; hand off branch/SHA and concise changes, known issues and unverified work to GPT. Use an existing or platform-required PR; avoid duplicates. Exceptions: necessary branch integration/conflict resolution or explicit owner request. Production/main promotion remains separately authorized.
- Avoid excessive subagents. Delegate genuinely independent work with distinct file/module ownership and shared contracts; never assign multiple agents the same full-file analysis by default. One owner coordinates shared files and integration. Reuse analysis instead of replicating context.
- Analyze the complete approved multi-phase scope and dependencies before edits. Batch related changes to the same files, parallelize independent work and avoid phase-by-phase rereading or mechanical PR splits. A phase boundary is a quality/dependency gate, not a required session boundary. Preserve required human approvals, audio lock before final charts, five-track quality gate before tracks 06–13, and all release gates.
- Prompts specify objectives and constraints, not an exhaustive implementation ceiling. Autonomously improve or add compatible details that advance art, commercial value and fun. If an idea may materially alter core gameplay, controls, scoring, survival, identity or approved scope, preserve existing behavior, defer that change and briefly recommend alternatives with tradeoffs to the owner. Continue independent approved work.
- GPT owns batched technical verification, integration and routine PR/merge work. Report actual implementation and skipped checks separately from CI, preview and human approval. No implementation beyond the owner-approved scope.

## Start each session
1. Inspect main HEAD, open PRs and relevant branch HEAD. Compare changes since last handoff. Do not overwrite another agent's work.
2. Read the assigned current work index and task card only: CINEGRAPH tasks use docs/cinegraph/README.md; RE:MASTER tasks use the planning/chat-session-remaster task cards. Consult docs/NEXT_GENERATION_PLAN.md or historical audit/creative documents only when the task requires their contracts. Treat historical reports as evidence, not current instructions.
3. Identify the approved, reviewable objective(s), including related phases that can be batched under the creative execution profile. Read the complete relevant functions, callers, tests and data contracts before writing. Record assumptions, competing approaches, selected design, scope and non-goals.
4. Preserve current playable tracks and historical record data. Do not begin tracks 06–13 before the owner-approved V2 foundation and reference track quality gates.

## Development discipline
- Work on a branch; narrow commits with clear purposes; no unrelated refactoring. Pin baseline, inspect diffs and verify resulting branch SHA. Keep recoverable progress if a session stops.
- Define input/output, timing units, state transitions, invariants, cancellation and failure behavior. Add positive, negative and boundary fixtures; cross-check rendering/physics/validator geometry. Change chart versions when gameplay content changes.
- Prefer existing vanilla ESM, audio clock, chart compiler and Canvas system. Do not add runtime dependencies, overwrite original media, remove legacy record keys or introduce speculative frameworks without a justified decision.
- Test changed logic before integration; for delegated creative work GPT may perform batched checks before integration instead of the creative agent. Full regression remains required before production release. Use separate preview for experimental gameplay; no writes to existing player records from a lab. Do not promote a preview automatically.
- Always label evidence: SOURCE (inspected code), EXECUTED (actual command and exit), REPORTED (other author or historic log), HYPOTHESIS, HUMAN-ONLY. If a test could not run, say why. Zero failing tests does not prove enjoyment, real-device usability, music quality, rights or accessibility compliance.
- When network prevents checkout, GitHub connector can read/write text; use Actions for repository-integrated tests if authorized. Do not invent test success or replace binary assets through text-only APIs. Use minimal GitHub permissions; never store secrets in code.
- Inspect the full diff after implementation, including failure/cleanup/race paths; GPT may own this review for delegated creative work. Fix blocking defects or hand off known issues for GPT integration; avoid presenting unfinished work as complete.
- Every session ends with a durable handoff: exact branch, commit, existing PR if applicable, what changed, actual tests/results or skip reasons, unresolved issues, and next task(s). Maintain a separate status for source implementation, CI, preview, and human/device approval.

## Quality and release gates
- Rhythm judgments must use audio-aligned input timestamps; visual effects must not alter scoring. No new warp immunity by accident. Spatial difficulty and touch reach must be verified, not inferred from coordinate normalization alone.
- Preserve existing music and chart data; track external rights independently of technical gates. Unverified rights are a release blocker, not a legal verdict.
- Conservative flash design plus real general/red flash analysis; honor reduced-motion across CSS and canvas. Do not claim accessibility certification from a frequency cap or proxy detector.
- Automated playability is evidence of a model's reachable route, not human playability. User's iPhone playtest is a distinct decision gate. Broader devices and human checks remain release gates, not fabricated prerequisites already passed.
- Keep release checklist, engineering quality checks and subjective quality review separate. No destructive changes or broad feature changes just to pass checks.

## Working sequence
Generic workflow: analyze → alternatives → specification → reviewable implementation → targeted tests → diff review → regression/preview → human feedback where applicable → handoff. For delegated creative work, batch approved phases and hand off verification/PR duties as described above rather than repeating this loop per task. Only the owner or explicit evidence can settle open game-feel decisions.
