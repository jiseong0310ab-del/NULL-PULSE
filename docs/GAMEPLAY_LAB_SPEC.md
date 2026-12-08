# IX-0.2b — Gameplay laboratory experiment contract (draft v1)

Purpose: compare actual rhythm feel and action interaction without mutating the five existing tracks or production records. Baseline 45d8929. This document defines only the experimental contract, not the final V2 engine.

## Experiment separation
| Trial | Control | Treatment | Keep constant |
|---|---|---|---|
| E01 | A: normalized move-to-hit | B: pointerdown tap warp | Tap-only notes, times, hazard geometry, audio, speed, hit windows, feedback style, no-fail |
| E02 | B: individually tapped musical events | C: tap + hold/trace/slash | Same musical events, hazard schedule, settings; show explicit gesture cues |
| E03 | C: landing-only collision | D: selected solid barriers block warp | Same notes and gestures, same hazard schedule; only solid barrier policy changes |

TR01 first 20–30 s suitable musical phrase, chosen from actual chart and score after inspection, not arbitrary seconds. TR04 later for divided-space and meter stress. TR02 and TR03 optional for high-density/hold only. Do not demand simultaneous implementation of every mode: A/B must become playable first. An original production route remains a separate reference.

## Time / transport
- Reuse GameAudio and Conductor after inspecting their public contracts. Audio unlock is called from a user gesture. Use audibleTime() for visual/run time and event.timeStamp mapped to that clock for judgment. Distinguish event time from committed spatial simulation time. Never use Date.now() as music time.
- Legacy stage has 240Hz physics and refuses gaps >120ms. For lab, preserve equivalent gap guard. Pending event queue orders by (audioTime, seq); timestamp values finite, monotonic sequence per run; if an event arrives behind already simulated time, grade at captured event time if still eligible, commit spatial change at current tick and record late delivery. No rewind of damage or double adjudication. Define bounded miss-finalization grace after testing; initial proposed ≤100ms aligned with current inputTime lag cap; do not confuse grace with a wider judgment window.
- Every run has generation token; restart/cancel clears pointer states, input queue, audio/scheduled feedback, visual effects and metrics. Pause/hidden/resize interrupts stop accepting input; resume uses fresh pointers and count-in. No background catch-up damage.
- Segment fixture stores start/end in song seconds, stable note IDs, at/warnAt/type/x/y/endAt, and source track/chart version. Exclude partial holds/phase crossings at boundaries or explicitly include them with pre-roll. Start with empty state at segment start. Finish after last judgment/grace; no-fail allows comparison, no ranked records.

## Coordinate contract
- Canvas CSS pixels are input coordinates, DPR only affects drawing. Transform through getBoundingClientRect to actual drawable field, not full window. Reject non-finite/outside coordinates.
- Chart coordinates are 0..1 fractions; test a fixed-aspect world mapped uniformly into the view, or a documented short-side metric variant. No independent x/y distortion of circles or movement. Same geometry for hit detection and draw. Measure physical reach independently on iPhone.
- Proposed visual radius ~.042 * short side with sensible CSS cap; hit radius candidate ≥26 CSS px, tested against overlap; these are tunable not locked. Ensure hit targets/visual boundaries honest. Choose deterministic candidate by absolute timing error then distance then stable ID initially; compare earliest-time priority only if overlap trial exposes problems.
- A/B comparison same chart note coordinates, approach cues and judgment windows (45/85/130ms; weights 1/.8/.5/0). A's entry radius matches visual target; B's larger touch target is recorded as part of accessibility difference. Evaluate alternative matched-radius sensitivity if necessary.

## A/B input and outcome
1. On pointerdown in B, choose at most one unresolved eligible TAP with hit-test and timing window. Atomically consume ID; judge once. Out-of-window tap ignored for score; diagnostic counter only. Do not auto-MISS early. Pointer that hits a TAP can transition to drag only after defined motion threshold, no unintended dash. A uses existing entry semantics with normalized physics and explicit HELD comparison (legacy vs removal reported, not hidden).
2. Successful tap: move logical core to note center immediately at commit time; update previous/target coordinates and clear pending motion so no old movement drags it back. Visual trail is cosmetic; no warp i-frames. Landing hazard checks use current simulation state. Record separate rhythm grade and action outcome. A consumed note cannot trigger second warp, including multi-pointer same timestamp.
3. Empty-space drag controls one designated motion pointer; no hit penalty for starting it. Simultaneous pointers may own different notes but at most one motion owner. Dash input separate (initial explicit button or well-defined flick; experiment with ergonomics). Do not implement both ambiguous double tap and tap rhythm as default.
4. If tapping during an active dash, initial B contract allows rhythm judgment but defers/denies spatial warp until dash ends (test both; choose explicit feedback). Never inherit dash immunity on a free warp; no invisible cooldown reset. For simultaneous successful taps, evaluate both grades; order spatial commits deterministically by seq and inspect fairness; no production simultaneous notes until tested.

## C/D features (only after A/B gate)
- HOLD owner pointer is assigned by head tap. Separate one physical core from contact state; sustain checks pointer inside defined region, cancellation/lift early produces RELEASE; completion judged once. First trial does not spawn damageable Echo Core; test whether movement is allowed or held core fixed as separate options.
- TRACE links are ordered, consume each once, pointer crossing timestamp interpolated within coalesced events. Never award a chain by standing indefinitely. Need rules for dense consecutive links and finger lift/re-entry, plus reachable spacing; no universal conversion from gap alone.
- SLASH candidate uses actual gesture crossing and timestamp at a defined crossing/start event; explicit cue and cooldown behavior; separate ordinary dash. Verify direction, minimum displacement, cancellation and moving beam geometry.
- D: only tagged solid walls can stop a warp, telegraph before active, compute segment/core-expanded intersection, never silently downgrade correct rhythm timing. Collision vs blocked travel separate, clear feedback. Other hazards landing-only. Test that valid intended routes exist throughout timing window, with alternative recovery after misses.

## Metrics and player decision
Store local in-memory anonymous per-run records: mode/fixture/version, viewport actual field, counts by grade, chart-wide earned/max, judged-only accuracy, signed errors mean/SD, miss count, ignored/ambiguous inputs, pointer cancellations, late deliveries, hits and their causes, dash/warp attempts, blocked landings, completion, run duration. No production record writes; optional JSON export. Do not collect touch logs remotely by default. A/B run order alternate; one familiarization run each then repeat with same settings. Owner rates rhythm feel, clarity, movement fun, retry desire and fatigue, with free comments. A baseline iPhone preference is sufficient to guide prototyping, not broad release certification.

## Acceptance for first vertical slice
- Pure judgment tests: ±45/85/130ms inclusive edges and outside; overlap resolution, one input one note, duplicate rejection, finite inputs, cancellation. Two identical event logs produce identical grades/order. No effect on old scoring modules.
- Spatial tests: landing-only hit, no free immunity or dash recharge, target reset, scale transform round-trip, resize interruption, late event no rollback.
- Browser smoke (if execution available): start/stop/retry, audio unlock, background pause, resizing, touch/click, no JS errors; assert same note count/times across A/B. Reduced-motion and no large flash by design. Browser smoke is not human play.
- Preview branch deployment exact SHA; iPhone owner test before production design. C/D are distinct follow-ups, not required to finish first A/B vertical slice. Full production engine/record/track rewrite is explicitly out of scope.
