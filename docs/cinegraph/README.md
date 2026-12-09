# CINEGRAPH — active work index (2026-12-09)
Baseline main 9bc84f88df70386f0546192294d06dbb2672d1ec; existing RE:MASTER remains valid, PR26 UI is independent. Owner approved starting CINEGRAPH. Do not resume T02–T05 Canvas-only stage art until optical prototype decision; UI and isolated music work may continue. Original five tracks, scores, input geometry, clock, record keys, assets, NP GRID and PHANTOM opt-in preserved. TR05 rights unverified; never claim release-ready. No automatic merge or production deployment.

## Session contract
Read AGENTS.md, this index, only the assigned card, previous CINEGRAPH handoff and exact code/callers/tests. Historical docs remain accessible but not required reading. 10-minute maximum target: 1 min context, 2 min source, 5 min implementation, 2 min remote commit/handoff; cut scope early, preserve coherent progress. One session one change; separate image/transport/apply. Follow QUALITY_STANDARD evidence labels; test source vs actual pixels vs ear vs iPhone separately. Work on existing branch/PR or new approved batch from latest main; verify ref and write with lease; never reset another session. Log docs/cinegraph/log/Cxx.md, final remote SHA in report. 
## Architecture decision
C02 proves native WebGL2 in an isolated lab with an existing image. Not a production renderer or proof Three.js is unnecessary. No new dependencies until C04 explicitly compares native fullscreen passes vs pinned Three.js/postprocessing build/import path; choose one pipeline and keep static hosting. Do not copy full 2D composite into a GPU effect: BG/MID only; unchanged hazard, note, player and HUD foreground. Current ArenaRenderer has a BG/MID offscreen canvas only in rich mode; later C04 must prove no foreground changes and no extra copy on fallback. Use existing audio clock (already latency compensated) and PlayerFeedbackEvent; no double offset, no new scoring, no synthesized vocal pitch from uncertain data. GPU visual layer is optional and falls back on capability failure, low/reduced, context loss and allocation failure. No WebGPU requirement, HDR optional, no universal bloom, no safety claim without real tests. No image or font downloads by default; preserve original and licensing.

## Work cards (each independent session unless suffixed)
C01 — Active index and concise AGENTS pointer; retain old docs and all gates, do not move/delete histories. Verify latest main and PR26.
C02 — Isolated WebGL2 image lab with explicit fixed-time rendering, no real gameplay/audio/records; one existing PHANTOM plate, capability probe and visible fallback on disabled/unsupported/lost context. No HDR claim. Keep code independent of production.
C03 — Actual headless lab captures at 16 explicit times; verify GPU path, nonflat pixels, fixed-time determinism, fallback, reduced and context loss; use explicit software WebGL flags on trusted local fixture only. Upload contact sheet + frames + manifest via read-only CI. CI pixel output not iPhone or real gameplay.
C04 — Build protected BG/MID integration seam in ArenaRenderer; first compare raw WebGL2 vs pinned Three/postprocessing (deployment/import impact); opt-in TR05 only, no production setting by default. Pixel A/B for all other tracks and foreground; split C04a decision, C04b seam if needed.
C05 — Context loss, resize, pause/seek, retry, detach, low/reduced fallback and disposal contract. Test failure and allocation bounds; confirm no retained textures/RAF. Keep game alive.
C06 — Probe renderable half-float FBO, framebuffer completeness, bounded memory, linear color decode, LDR fallback; choose one final tone mapping/output conversion, no double gamma.
C07 — Separate emissive source, half/quarter-resolution bounded mip bloom; compare no-bloom, capture and profile. No note/hazard/HUD blur.
C08 — Subtle luminance-threshold halation, controlled tint/strength; no full-field red flash.
C09 — Deterministic grain/color grade, restrained exposure, clean reduced mode; compare actual frames.
C10 — One existing station or room plate depth map; inspect actual image, verify aligned grayscale binary and license, preserve originals. Split brief/generation/transfer per IMAGE rules; no fabricated depth maps or blanket AI tool claims.
C11 — UV displacement with depth map, cover/edge bounds, occlusion artifact checks, small amplitude, reduced static; use color plate fallback. Depth is relative, not metric.
C12 — Read actual TR05 analysis maps, create interpolation/section cue sampler with confidence and anchor-tempo tests; visual clock only. No fake waveform data.
C13 — Actual section choreography: begin DÉJÀ VU B17–24 and LATENT IMAGE B25–35 (one subtask each), respect B36 2/4 pickup; choose 2–3 existing plates, grade and frame. Extend after owner review.
C14 — Bounded ping-pong FBO feedback only in isolated optical layer, reset on seek/pause/context loss, dt clamp, reduced off. No unbounded bright accumulation.
C15 — Connect judged PULSE to localized light impulse, same timestamp/coordinate/grade; reject duplicate impulses; no latency or score change. 
C16 — TRACE/HOLD path continuity, actual sustain lifecycle, no foreground distortion; separate gesture cases if necessary.
C17 — Recollection progression driven by real judged actions; misses only affect decor, not visibility or score; reset by session/seek, no persistent writes.
C18 — Spatial lettering trial using existing NP GRID or justified licensed display face, no dependency unless measured benefit; protect HUD legibility.
C19 — Actual TR05 foreground/hazard contrast capture, reduced motion, dense parts, three difficulties, meter boundary; do not enlarge hitboxes or remove essential HUD.
C20 — iPhone-first resource budget, measured resize/render memory proxies, repeated retries/background and fallback, actual device thermal/FPS pending owner. KTX2/video only on evidence and license, not required.
C21 — Actual stage capture, paired baseline/candidate at section and judged-event anchors; compare static and motion separately; no claim from mock or lab only. CI may render with SwiftShader but cannot measure phone FPS.
C22 — With owner approval deploy exact candidate preview; owner iPhone/ear play and go/no-go before promotion. Preserve Canvas if rejected. Remaining tracks share technology only, not art direction. 
## First milestone
C01–C03 draft PR; actual lab capture and review gate before C04. No 60fps or HDR claim. Reference reels not accessible here; owner may supply frames/clip separately. Vercel preview existing project retained; no hosting migration.
