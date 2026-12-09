// The single import point for Three.js. Pinned to r187 and vendored (MIT, see vendor/three/r187/LICENSE):
// no CDN, no build step, works on the existing static hosting. Upgrade by adding a new vendor folder
// and changing this one line after a visual A/B (tools/capture-title.mjs).
export * from '../../vendor/three/r187/three.module.js';
export const THREE_REVISION = 'r187';
