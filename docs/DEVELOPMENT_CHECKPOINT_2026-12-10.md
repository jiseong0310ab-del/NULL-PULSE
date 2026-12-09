# NULL//PULSE — development checkpoint / 2026-12-10 JST
Owner requested pause, durable record and integration of current work. This is a development checkpoint, NOT a release declaration. Latest runtime merge baseline `06cf5dc444ee869116fcf5b99109342c1a4405eb`; documentation commit follows it. On resume fetch current main and open PRs; do not assume this SHA is forever latest.

## Integrated work / exact evidence
| PR | Scope | Merged SHA | Tested PR head |
|---|---|---|---|
| #20 | PHANTOM reference art, opt-in | a366064 (historical) | see PR |
| #21–22 | RE:FOUNDATION, all five V2, audio/visual core | 73f4d741755365844b14981be816127db60601df (#22) | see PR22 |
| #23 | RE:MASTER first evolution, 16-bar GRAVITY lab | 89cc1b7c37e20a8c8bc3e585c8a1bb5e7f65c689 | a561f4c7c3b5ac27e93dd820cc68877f3077973c |
| #24 | B01–B08 baseline | dcaa963d626b9dcf55c74738680eb3c2f59932d1 | 2693e369819286478559d6d04371998b909846f9 |
| #25 | TR01 LOST SIGNAL art remaster | 9bc84f88df70386f0546192294d06dbb2672d1ec | 7b01b00460e8da63565ab6d471e31cf26d43db48 |
| #26 | U01–U03 existing title/library | c4f7cf28c70d9f6ebc9041b8b65f5c35c26a1baa | 19090c8291ed49c3528a8fe1c879d86380811126 |
| #27 | CINEGRAPH C01–C03 lab | f3d3deb076e88250e1866a72a2c658658d0eb084 | 44abf920272e3c24839df2bb65fc9c67660d3641 |
| #28 | TITLE isolated real-time 3D Look Lab | 06cf5dc444ee869116fcf5b99109342c1a4405eb | 733b79e28ccad19a6ddf978a5a8a047e67d5584c |

[EXECUTED] #26 head fast/full/browser 48230780097 / 48230780095 / 48230780127 success. #27 fast/full/visual 48236747776 / 48236747954 / 48236747935 success, artifact 16252625734 (16 frames and contact sheet; not personally visually inspected). #28 fast/full/title visual/browser 48291344652 / 48291344577 / 48291344673 / 48291344491 success (browser retry after timeout). These are exact pre-merge heads; combined main CI must be checked separately. No manual production deployment requested or performed; check Vercel actual aliases/auto Git integration independently. Previous main preview dpl_FLEGjAorTk37GKSJR2jGqnhb6ziW exact 9bc84f8, title preview separate exact 733b79e. No access tokens persisted.

## Work-state summary
- Five playable tracks TR01 LOST SIGNAL, TR02 SYNAPTIC ERROR, TR03 AFTERLIGHT, TR04 ZERO DIVISION, TR05 FALSE MEMORY. Preserve original audio/chart/rules/records. TR06 GRAVITY WELL 16-bar/40-PULSE isolated prototype only, not registered. TR07–13 concepts. TR05 audio/art commercial rights unresolved (release blocker).
- B01–08 source integrated: handoff, lab pitch-locked sound routing, note cache, capture helper, minimal/musical SFX, sustain cleanup, scheduling evidence, finger clearance. Real ear/phone evidence pending.
- TR01 B1–48 visual carrier engraving, score-shaped scenes, album/result redesign. Owner liked album. T01D chart candidate not applied; T01F/remaining QA partial. Existing chart/audio versions untouched. T02–05 work still open. Never count task completion as visual maturity.
- U01–U03 legacy title accessibility and stale selection/preview race corrections integrated. U04 detail/difficulty, U05 HUD overlap, U06 result retry visibility, U07 integration QA pending. Do not redo legacy U02 as a separate final design; preserve behavior for new title.
- CINEGRAPH C01–03 native LDR image lab and real capture. C04 protected BG/MID production seam not implemented; preserve hazard/note/player/HUD, audio clock, hitboxes. See docs/cinegraph/README.md. New TITLE gfx may be reused after explicit comparison; not equivalent to gameplay integration. 
- TITLE: see [active contract](title/README.md) for decisions, source, evidence, tasks and resume prompt. Actual 3D preview opened by owner, positive overall feeling. Runtime title remains legacy Canvas, no title audio/controller/static master/game connection. Next stabilize/render review then sound master, music-driven edit, visual/UI polish, integration and human checks.
- Reels reference: prior chat screen recording review identified experimental graphic geometry, music-as-visual-editing, optical surfaces, camera space, typography/collage; do not treat as exact asset or audio evidence. Use original reference clip if needed. User wants each track treated as independent playable audiovisual work; no engine rewrites without demonstrated need.

## Plans and working rules
Historical planning branch `planning/chat-session-remaster` exact 5ea42e7cccf0630c5a20256fbfbea67044e4f29d, docs/re-master/chat-session/ (72 basic IDs) remains read-only reference; no duplicate plan merge. B8/8, T01 six task records incl partial D/F, U3/7, G/I/Q no recorded completed new-plan gates. **All historical 10-minute task caps are superseded by the owner's explicit no-time-limit decision.** Keep checkpoints, focused scope, one writer, actual evidence, avoid token waste. Upper model handles difficult music/graphics/architecture; GPT handles verification, integration, CI. No artificial size quota; device performance and release safety still matter. Store handoff each session; no unauthorized merge/deploy. Actual image reference/bytes before generation or upload; no fictional binaries.

## Historical open PRs intentionally not merged
#14 feat/phase-ix-0-audit-master-plan, head 93232589214837f1954eabef3e97dcdf00b4247f, 111 commits behind old main, merge conflict, no exact-head runs. Audit superseded by RE:FOUNDATION; retain branch/PR as historical evidence.
#18 lab/ix-1-ab-foundation, head 0f20e384313e1c5c86c0e93be77837dff1021763, 101 commits behind old main, merge conflict, old isolated input lab; prior CI success not current integration. Existing V2 foundation supersedes experiment as production direction. Preserve branch/PR without forced merge, close only if separately directed. No deletion or history rewrite. Owner requested all current work merged; these two old conflicting experiments excluded to protect current runtime.

## Resume order
Read AGENTS.md → this checkpoint → relevant active index. Start from latest main on new focused branch; TD-B03 stability + TD-E01–E05 sound are highest priority when resuming title. Existing gameplay can be separately maintained, no duplicate task. Do not resume all tracks simultaneously or treat prototype merge as release. Full current-head regression, actual capture inspection, human device/audio and rights remain distinct gates.
