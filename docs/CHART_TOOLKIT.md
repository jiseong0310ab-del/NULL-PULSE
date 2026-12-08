# RE:SYNC technical chart toolkit
Read-only CLI: no changes to tracked audio, artwork or legacy charts. Candidate conversion is not a remaster.
```sh
npm run chart:events -- afterlight --bars 17:32 --parts piano,bell
npm run chart:inspect -- zero-division hard --bars 49:64
npm run chart:validate -- zero-division hard
npm run chart:compile -- afterlight normal --input draft.json
npm run chart:validate -- afterlight normal --input draft.json --strict
```
Authored draft JSON: array (or {units:[...]}) of {id,type,beat,warnBeats,x,y,group?,sourceId?,sustain?}. Beat is absolute quarter-note beat from song start, x/y 0..1. Use type pulse, flow, trace (head), trace-point (subsequent checkpoint). Trace group needs ≥2 ordered units and cannot overlap other scored units. Hold is same-position trace with sustain:true on its tail. SourceId refers to an extracted event when available. Compilation validates and sorts; does not invent music notes, revoice, or delete hazards. JSON output is stdout; redirect using node tools/chart/cli.mjs directly for clean JSON. inspect outputs note counts, peak density, review flags, landing conflict and path diagnostics. validate runs reference routes across four fields, with/without original hazards; --strict exits nonzero on misses/hits. A successful route is not evidence of human comfort or musical quality. Events are authored score-grid data for tracks 01–04 and analysis-derived estimates for 05; no acoustic precision claim. Actual remaster choices remain with creative model/owner.
