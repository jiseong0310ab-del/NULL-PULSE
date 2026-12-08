# IX-0.1b — Numeric evidence and proposed mechanics review

Baseline main 45d8929; PR #14 9323258. This review independently recalculates the seven fixtures in docs/audit/evidence/score-sim.mjs in a JavaScript evaluation environment. It does not execute the actual repository test suite, chart-stats script or real game. The owner's pasted integrated report is a separate input with different formulas.

## 1. Reproduction of the seven arithmetic fixtures

All three numeric columns reproduced exactly. N=200, phase count=7, integrity=4, no holds. Current weights 1/.8/.5/0; proposal weights 1/.7/.3/0 with 15,000 per hit.

| Fixture | Accuracy (current weights) | Current | Pure | PR14 penalty model |
|---|---:|---:|---:|---:|
| P1 | .987 | 767200 B | 987000 | 936000 |
| P2 | .765 | 859000 A | 765000 | 705000 |
| P3 | .935 | 886000 A | 935000 | 899000 |
| P4 | 1 | 1000000 S | 1000000 | 1000000 |
| P5 | .515 | 709000 B | 515000 | 340000 |
| P6 | .587 (whole chart) | 430771 F | 587000 | 521000 |
| P7 | .85 | 910000 A | 850000 | 805000 |

P6 only judges 120 of 200 notes. Calling its .587 value played-section accuracy would be wrong: the played-section value is 117.4/120 ≈97.83%. The current ScoreKeeper.finish calls PulseSync.finish to settle unplayed notes. This is why denominator and eligibility must be explicit.

The legacy model genuinely rewards avoiding damage over some very large accuracy differences. At full progress, one hit costs 75,000, equivalent to 25 misses on a 200-node all-perfect chart under the legacy 60% weighting. The new 15,000 penalty still reverses close skill rankings: e.g. perfect + one hit scores 985,000, while 99% + no hit scores 990,000 under equal accuracy weights. That is a design choice, not an arithmetic fix. The script also changes judgment weights when comparing proposals, so the isolated hit-penalty effect requires keeping weights constant.

## 2. Counterexamples / constraints

- Pure rhythm score should use chart-wide total maximum weight, not judged-only denominator; live accuracy can be separate. Failed runs may display earned score but should not overwrite eligible cleared bests. Practice/assist must be tagged independently.
- FC and AP cannot simply be determined by onset MISS/PERFECT counts when HOLD early release exists. Current PulseSync preserves entry combo after RELEASE. New rules must specify whether FC requires all sustains and all chain links; AP must require all required segments and phases to succeed.
- A single score+rank plus hit penalty is not fully dual-axis. Keep pure rhythm score and independent completion/action status as initial hypothesis. Do not change production scoring now.
- Critical count must be a separate tie-break field if advertised maximum is 1,000,000. Adding raw critical count to displayed score means max varies by chart note count.
- Top-K nondecreasing claim fails with changing K (12,11 => 11.5; add 9 and K=3 => 10.6667). It can also fail with fixed K when averaging only existing records below K. Fixed denominator with explicit empty slots or a provisional rating until K qualifying records, plus separate rating seasons, are candidates. Do not lock rating weights yet.
- Hitbox non-overlap for every pair within 260 ms is too rigid: at 180 BPM, eighth notes are 166.7 ms apart; repeated-position notes are legitimate. Test ambiguity resolution, ordered streams, actual finger reach and pair spacing rather than blindly convert every overlap to TRACE.
- Pointer IDs can be reused; a per-ID 40 ms debounce is not robust protection against alternated pointers and may reject legitimate inputs. Use event sequence/ownership and chart one-shot consumption first. Do not use punitive early MISS in initial experiment.
- Visual warp interpolation must not determine simulation arrival. Instant logical position and an independent cosmetic trail are the initial candidate. Only explicitly telegraphed solid barriers are candidates for the D variant, and obstruction must not silently change a valid rhythm grade.
- HOLD input ownership, pointer cancellation, simultaneous tap ordering and dash resource use need precise contracts. Do not add multiple damageable cores or queued warps in the first experiment.
- 13-track 858 simulation count follows 13*3*11*2; it is invocation count, not measured wall time. Proposed 156 runs reduces coverage, and theoretical 95% wall-time reduction is not established. Parallelize unchanged coverage first; measure and verify equivalence before pruning.
- Smaller normalized coordinates do not automatically make a tablet equally playable by one hand; actual finger reach and aspect ratio need testing.
- PR14 reports TR01 +0.11 dBTP with zero clipped samples (not proof of sample clipping); TR05 source +0.85 dBTP / 168 clipped samples per prior measurement. Need remeasure actual decoded/playback signal; no new audio measurements were performed here.
- A 2Hz internal flash target alone is not proof of safety; assess red/general flash magnitude, region, repeated patterns, and reduced motion in separate safety work.

## 3. Evidence boundaries

PR14 reports a 291 pass / 6 skipped / 0 fail unit run, and incomplete validate:all; source/measurement claims in missing 04–11 documents cannot be treated as verified. chart-stats evidence is a read-only console report, not an assertion suite; no successful execution claimed here. Counts of hazards alone do not rank difficulty (duration, overlap, warning, required input and spatial pressure matter). All star ratings, human fun, audio taste, estimated weeks and device performance are hypotheses, not test results.

Local git ls-remote failed DNS resolution in the current execution container. GitHub connector reads/writes work; remote CI and device preview are needed. Next: decision ledger and explicit experimental spec. No runtime files changed.
