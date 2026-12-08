// Shared engine extensions (docs/ENGINE_EXTENSIONS.md) that are implemented and merged. A track whose
// manifest lists an extension that is not here cannot pass its P1 gate (tools/track-gate.mjs), so
// it can never become playable on an engine that does not support it. Add an entry only in the PR
// that implements the extension, with its regression tests: { E1: 'commit or PR that landed it' }.
export const IMPLEMENTED_EXTENSIONS = Object.freeze({
  E1: 'METER MAP — branch claude/engine-e1-e2-6rrigm (tests/meter-map.test.mjs)',
  E2: 'ZONE — branch claude/engine-e1-e2-6rrigm (tests/zone.test.mjs)',
  E3: 'CHART MACROS — Phase VIII, src/chart/macros.js (tests/chart-macros.test.mjs)',
  E8: 'EXTERNAL AUDIO — Phase VIII, anchor-tempo-map.js · audio-loader playbackGainDb · gate (tests/external-audio.test.mjs)',
});
