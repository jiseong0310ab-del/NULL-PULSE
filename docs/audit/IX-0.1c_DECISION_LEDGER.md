# IX-0.1c — Decision ledger (pre-prototype, 2026-12-08)

Baseline 45d8929. This is the implementation decision source for IX-0 and IX-1, not a declaration that V2 rules are finalized. Inputs: owner proposal (tap-to-warp + independent movement/dash), pasted Gemini audit, PR #14, IX-0.1a/b source reconciliation. A = accepted invariant; H = hypothesis requiring experiment; R = rejected as initial default; D = deferred.

| ID | State | Decision and why | Gate / owner evidence |
|---|---|---|---|
| D01 | A | Freeze new track production; retain 01–05 and current main until lab feedback. | No track 06 assets in IX-0/1. |
| D02 | A | Preserve Conductor audible/scheduler clocks, decoder onset, existing timeline and renderer, static ESM, 240Hz legacy simulation. | No changes to production in lab. |
| D03 | A | Rhythm and spatial action must be distinct state channels; survival must not overwrite rhythm grade. | Candidate rule matrix below; validate both channels. |
| D04 | H | A classic+ normalized move entry vs B direct tap warp vs C tap/hold/trace/slash vs D C plus explicitly marked solid barriers. | Same music/notes for A/B first; C/D separate paired trials. Actual iPhone owner feedback decides. |
| D05 | H | Logical warp immediately to note center for successful tap; visual trail independent. No new immunity, dash cooldown unaffected. | Test landing, repeated input, movement cancel, active dash overlap and simultaneous taps. |
| D06 | H | Default landing-only danger, optional solid blocker in D. Preserve rhythm grade on blocked warp; spatial consequence separate. | Check barrier telegraph, segment vs core radius, landing safety and recovery. Do not assume any block valid by default. |
| D07 | H | Hold pointer ownership separate from single physical core; trace follows actual pointer segment. | Cancel/lift/visibility cases; no echo hitbox initially. |
| D08 | R | Early touch outside the hit window immediately locks MISS; arbitrary 40ms per pointer debounce. | Ignore outside-window tap for initial trial, count extra inputs diagnostically; one note per down. |
| D09 | H | Normalized world metric with constrained playfield and explicit CSS hit target. | Uniform scaling invariance plus aspect-ratio/hand reach checks. Do not promise identical feel. |
| D10 | H | Initial score = chart-wide weighted accuracy, separate clear/NH/FC/AP. | Keep weights and windows in early comparison; decide sustain/phase/assist eligibility before production. |
| D11 | R | 92/5/3 or per-hit penalty as mandatory initial formula; mandatory NO HIT for FC/AP. | Compare only if user finds survival meaningless after lab; use combined NULL//SYNC medal. |
| D12 | H | A fixed K rating with provisional label or fixed denominator. | Verify monotonicity for unchanged rules and versions, deferred to mastery. |
| D13 | A | Preserve historical records; lab never writes production keys. | Tests for failed/practice/assist/old rules and migration. |
| D14 | A | Preserve brand typography/album art/visual language, not every layout. | Browser screenshots and user interaction before UI decisions. |
| D15 | A | Audio rights are a release requirement; TR05 remains unverified. | Evidence of actual rights and file usage scope. Never treat C2PA as permission. |
| D16 | A | Safety patch stream separate from game design. Existing motion CSS is partial; luminance proxy is not compliance. | Verify red/general regional flashes, motion settings, UI and all tracks. |
| D17 | A | CI before broad engine changes; existing coverage not reduced solely to accelerate. | Actual workflow status and measured timings; skip reasons. |
| D18 | H | Shared audio mastering target around -12.5 LUFS/-1 dBTP, not an inflexible genre/size gate. | Measure decoded and playback paths plus human listening. |
| D19 | D | WebGL replacement, new server/online ranks, monetization, cache overhaul, course/rating, full production skills. | Evidence of need after pilot; no speculative dependencies. |
| D20 | A | Pilot track 01 and 04 first; track 02/03/05 and new album later. | Stable prototype + owner decision; TR05 rights follow-up. |

## Open experiments (must not be decided by AI scorecards)
- E01: baseline A versus B using tap-only identical notes and same hazard geometry/audio, both no-fail lab.
- E02: B versus C using a second fixture with held/slide and slash input, equivalent musical event sequence; evaluate whether continuous control is musically meaningful.
- E03: C versus D with identical obstacles and exactly one changed barrier policy. Distinguish landing damage, intentional tactical obstruction, and missed rhythm events.
- E04: one/two-finger usability, finger occlusion, simultaneous inputs, late event delivery, safe reset; confirm on owner's iPhone, use other viewports as automated coverage not real-device evidence.
- E05: post-prototype scoring & survival incentive trial. No formal rating or production score changes beforehand.

## Deferred uncertainty
No sound listening, live interactive browser or human play happened during this review. PR14 has only three of twelve intended documents. Its arithmetic fixtures have been independently recalculated (IX-0.1b), but prior suite/QA results are attributed only. Keep #14 as evidence until review/merge decision. The lab spec and CI tasks may proceed on isolated branches, while final gameplay adoption remains gated.
