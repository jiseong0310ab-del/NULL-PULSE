# IX-1.1a — Lab integration contract from baseline source

Work on isolated lab branch while full-regression PR17 is running; no production integration or mechanism selection before gates. Baseline runtime unchanged from 45d8929.

## Source contracts
- src/tracks/lost-signal/track.js exports TRACK and three difficulty bundles with compiled chart, rhythm, tempo and audio.url. src/chart/rhythm-data.js reconstructs absolute at/warnAt/endAt from baked beat positions. Do not regenerate or mutate originals. Track 01 audio hash 5fa3f49e86a14308, normal baked chart key 73a88ae7d923ded9.
- Exact baked note inventory calculated from generated JSON: bars 1–12 (0–48 quarter beats, 22.153846s at BPM130): NORMAL 22 node + 4 chain + 1 phase; HARD 29 node + 6 chain; EXPERT 36 node + 12 chain. First trial NORMAL 26 tap events (chain links converted individually, phase excluded explicitly); HARD 35 as stress follow-up. Same audio and hazard source for both variants. These counts were inspected directly in baked data, not a playability proof.
- Use a fixed 390×664 virtual arena mapped uniformly to actual canvas CSS rectangle for first comparison. Existing arenaRect and geometry compute in virtual px; transform pointer CSS coords back to world. Letterboxing makes visual metric and physical movement comparable under uniform scaling; actual thumb reach still variable. Avoid changing production geometry for experiment.
- GameAudio in src/app/audio.js can be imported without starting app: unlock from gesture, load(track) returns decoded buffer and offset, attach(track,decoded,{interrupt,end}) returns Conductor. stop() disposes conductor and cancels scheduled tones, retains LRU. No game.js import: it initializes UI, persists records/settings and installs global listeners.
- Conductor.play(from) asynchronously schedules at context margin; audibleTime includes userOffsetSec and output latency. Count-in before song time zero supported; current game calls play(from-userOffsetSec). Guard all async transitions with generation token and release stale work. A nonzero segment requires pre-roll from actual beat map. Stop at end manually (Conductor normally plays whole source).
- StageRun.advance refuses gaps above .12s; uses 240Hz fixed simulation, immutable chart timeline. A can reuse legacy StageRun with normalized virtual world and existing entry/HELD. Explicitly label A as classic baseline; changing HELD separately would confound A/B. B may compose same spatial simulation with empty legacy rhythm and independent tap judge. Never let legacy entry logic consume B notes. Reuse ScoreKeeper hazard semantics without reading old mixed score. No-fail lab metrics only; no records.put.
- ArenaRenderer.draw expects compiled chart on track, optional notes/resolved/player/hud and settings; uses original NODE_RADIUS=14 and some spb(0) paths. Fixed world solves metric for this constant-tempo trial. For first lab, reduced/low and flash off, no legacy resolved feedback; draw a shared clear, low-motion touch target overlay if required. Keep hazard renderer/collision same, don't let art alter actual geometry.
- chartTimeline is indexed by array identity and returns bucket candidates, not exact time membership: filter by tHit<=t<tEnd. Do not reconstruct chart every frame.

## Implementation order refinement
1. Immutable fixture (with tests); fixed-world transform; no app side effects.
2. Pure tap judge and tests, including miss grace vs timing window. No transport or spatial side effects.
3. Pointer router and world transform, explicit event timestamps/duplicate/cancel.
4. Lab shell + audio transport, then A/B same-fixture stage integration and safe visual feedback.
5. Browser smoke and owner device preview. C/D after A/B evidence.

These independent testable foundations may be developed while baseline CI is running; do not mark IX-0 or IX-1 complete before their own gates.
