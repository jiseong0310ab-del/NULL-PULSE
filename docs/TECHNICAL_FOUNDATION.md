# Technical foundation — owner-approved scope (2026-12-08)
Baseline main 9366a1374563b6d6a551eac55980310eb054ba9d; integrated preview 11bdd6993f38ce71ad2f4d8fd29beee54dde0fdb; PR 19. All three baseline CI runs succeeded (47991632881/813/891). No production promotion. Design, art, original audio and authored classic charts frozen; creative remaster and TR05 rights are separate owner gates.
## Execution order and evidence
T0 pin baseline, inventory, decision ledger and fast/full/browser gates.
T1 input contact state, time mapping, drag handoff, cancellation, mixed contact regression.
T2 continuous TRACE/HOLD coverage, FLOW edge and dense entries, explicit timing/score rules. Changes affecting scoring get distinct versioned record keys. Do not assume human acceptance from reference-player success.
T3 common coordinate and beat geometry contracts; collision/render/validator parity.
T4 records integrity, practice and scoring APIs; no new visual screens.
T5 deterministic chart inspect/compile/validate/diff; no automatic creative remaster or removal of hazards to pass.
T6 reuse audio-intel and DSP score sources; no audio modification.
T7 performance, real-browser regression, versioned handoff and preview.
## First input audit (SOURCE)
input.js drops the first displacement when a tap becomes a drag; idle contacts never become eligible after an owner lifts; false traceMove conflates expired group and stale time. Refactor pure contact state with explicit monotonic times, single motion owner, cancellation, stable contact IDs. Keep native touch path and coherent audible snapshot. Preserve existing PULSE timing and no warp immunity. No event queue speculation before evidence of need.
## Gates
Unit fixtures, actual CI execution, real browser tests and diagnostic routes; iPhone feel and graphics/remaster remain human/creative gates. Do not treat 64/64 tests or existing route probes as completion of this plan.
