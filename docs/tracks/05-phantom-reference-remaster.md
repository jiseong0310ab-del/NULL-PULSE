# PHANTOM — reference-aligned art remaster

Status: preview candidate, NOT final production art. Baseline main 191053b4. Owner supplied two Chapter 05 visual reference sheets, superseding the previous prism/couture visual direction for this experiment only.

## Fixed visual language
- Melancholic analog sci-fi, abandoned railway platforms at twilight, remembered rooms, moonlight, wet reflective pavement, film grain, petals, glass and photographic fragments.
- Same character across assets: long windblown smoky lavender hair, two silver hair clips, headphones around the neck, oversized asymmetric gray techwear jacket, dark trousers and boots. Restrained expression, fine linework, dusty purple/rose-gray color grading. No prism prop or bright neon fantasy styling.
- Generate artwork individually at its intended aspect ratio; do not reuse one composition across stages or use a contact sheet as a final asset. No text, logos, UI or checkerboard pixels in transparent art.
- Preserve the existing opt-in PHANTOM toggle, original abstract mode, chart and audio, score/record behavior and note/hazard legibility. Hot-pink danger graphics remain distinct. Do not change other tracks' common graphics or scoring as part of the art pass.

## Initial preview candidates
All six PHANTOM plates now use individually generated art rather than contact-sheet crops. The final upscale targets below remain reference sizes; the current files are not artificially enlarged. Physical iPhone review is pending.

| Path under assets/art | Candidate dimensions | Final target |
|---|---:|---:|
| phantom-keyart.jpg | 1254×1254 (independent) | 2048×2048 |
| phantom-stage.jpg | 1086×1448 (independent) | 1536×2048 |
| phantom-echo.png | 1086×1448 RGBA (independent) | 1536×2048 true alpha |
| phantom-vocal.png | 1086×1448 RGBA (independent) | 1536×2048 true alpha |
| phantom-poster.jpg | 1120×1400 (independent) | 1600×2000 |
| phantom-climax.jpg | 1086×1448 (independent) | 1536×2048 |

## Next production pass
Independently render key art, full-body stage, divergent eyes-closed transparent echo, vocal close-up, reconstruction/climax and poster. Add dedicated room, recall room, station, and memory fragment scenes only after defining their section usage in the current renderer. Test texture boundaries, alpha, mobile load/memory, visibility and reduced-motion behavior. Existing light-paper stage palette may clash with the new dark atmospheric plates; tune scene compositing only after screenshot and playtest review. Preserve old artwork via Git history. No production merge until owner review.

## Independent art pass 01
- Keyart: original 1254×1254 RGB artwork, encoded as JPEG quality 93, 4:4:4, 671570 bytes. Same character, dusk rail platform, moon, film-grain palette; no baked-in title/UI. The 2048 target has not been achieved natively.
- The attempted stage generation returned another contact sheet, so it was rejected. Stage, echo, poster and climax remain the prior preview assets.

## Independent art pass 02
- Stage: original 1086×1448 RGB (exact 3:4), JPEG quality 93, 4:4:4, 518310 bytes. Independent full-figure twilight station composition; character follows keyart reference. No collage, text or UI. Native target 1536×2048 remains unmet; no artificial upscaling.
- Verified Git blob SHA `d9cd4499fdb9d20d1a0cab5ab4d587af5483be88` against locally encoded JPEG. Existing `drawPhantomStage` loads this path and draws it at 3:4; no renderer or gameplay changes required for replacement. Device playtest remains pending.
- Next independent asset: phantom-echo.png (true alpha).

## Independent art pass 03
- Echo: original 1086×1448 RGBA PNG (3:4), 1157435 bytes. Independent eyes-closed full-figure memory echo; same hair clips, headphones and asymmetric jacket. No background plate or baked-in checkerboard. Alpha histogram verified: 1096549 fully transparent pixels, 475367 partially transparent pixels, 612 opaque pixels; all four corners alpha 0. Existing renderer controls the final overlay opacity; device legibility still needs review.
- Verified original PNG SHA-256 `1203e7a3e42ef210d4700cac36692058a5f423c5408ed7eab30915911e1166f8` and Git blob `95ce1287ff1eff85f3cd94f0c5052b2b05e9d094`. Native 1536×2048 target remains unmet; no upscaling. Existing echo loading path retained; no gameplay changes.
- Next independent asset: phantom-vocal.png; new renderer integration required.

## Independent art pass 04
- Vocal: original 1086×1448 RGBA PNG, 2553697 bytes; independent emotional upper-body portrait with the two hair clips and neck headphones. Alpha histogram: 414298 fully transparent, 1158151 partially transparent and 79 opaque pixels. Native resolution target remains unmet; no upscale.
- Verified original SHA-256 `5009b82ec602e01737797cb39590c25655ec5aec5bf0aaebb986e2c347ac3c39` and Git blob `37bae2aabc31db139ee52646178a50e4de380788`.
- Renderer: load vocal plate and blend it within the existing stage alpha budget during analyzed vocal phrases in ROOM, DEJA-VU and LATENT only, with 350ms phrase attack/release. No vocal drawing in low-quality or EXPOSURE mode. Existing stage fallback, note/hazard layering and scoring/audio unchanged. JS syntax smoke check (module imports and import.meta adapted for parser) passed; real browser/mobile visual and performance tests pending.
- Next independent asset: phantom-climax.jpg.

## Independent art pass 05–06
- Climax: independent 1086×1448 (3:4) JPEG, 360490 bytes, blob `f1fbf84e02c8f4c608a9abff14ed0c80e2aae70c`. PHANTOM reaches for a shard reflecting the empty platform; the existing climax layer loads this plate.
- Poster: independent 1120×1400 (4:5) JPEG, 247359 bytes, blob `1cf8fd2ec3e8a2385e8f7ee9531f1c913fc71c4c`. A quiet train-window composition for the existing result print.
- Same keyart character reference for both. Exact aspect ratios, JPEG decoding, and Git blob hashes verified; no upscaling. No renderer, gameplay, chart, audio, or other track changes.
- Additional room, recall room, station, and memory-fragment plates are not part of this replacement; map them to renderer sections before production. Do not merge until visual review.

## Independent location and memory plates
- `phantom-station.jpg` → REWIND. Empty rain-wet platform, before the remembered room appears.
- `phantom-room.jpg` → ROOM. Empty chair, curtained window, and late light.
- `phantom-room-recall.jpg` → DÉJÀ VU. Same camera, chair, frame and window, with paler light and a doubled reflection.
- `phantom-memory-01.jpg` to `phantom-memory-03.jpg` → the three existing library contact-strip cells and the LATENT IMAGE vocal-phrase prints. Bench, chair, and a reflection in a wet carriage window.
- Six standalone originals, downsampled to 1280×720 (locations) and 720×480 (memory prints) for mobile. Existing keyart, stage, echo, vocal, climax and poster untouched.
- Behind existing scene drawing only. Location fill caps at 13% alpha and fits without stretching; memory prints reuse existing frames. Additional gameplay images are opt-in PHANTOM only, omitted in low-quality mode and retain the existing motion settings. Audio, timing, notes, hazards, scoring, other tracks and shared graphics are unchanged.
- Fixed the standalone preview's assumption that every track supplies an inversion point; FALSE MEMORY intentionally has none.
- Actual iPhone visual approval and the external audio rights check remain release gates. No main merge.
- Local 390×844 Chromium smoke: main library renders all three new prints. Standalone preview draws REWIND, ROOM, DÉJÀ VU, LATENT IMAGE and climax on the Canvas; classic preview draws no PHANTOM plates. No uncaught page errors in the tested paths. This was not physical iPhone Safari.
