// Lab settings (RB1-05/06). Lab-only storage key: never touches player records or game settings.
export const LAB_STORAGE_KEY = 'np.rebirth.lab.v1';
export const LAB_OPTIONS = Object.freeze({
  chart: [0, 1, 2, 3],                         // 3 = CUT experiment (X-07)
  approach: ['bracket', 'ring'],               // X-01
  ticks: ['marker', 'judged'],                 // X-02
  showBad: [false, true],                      // X-03 show would-be-BAD touches in results
  connector: ['none', 'all', 'hand'],          // X-04
  motion: ['still', 'mid', 'strong'],          // X-05
  radius: [8, 9, 10],                          // X-06 (% of play height)
  plate: ['dark', 'light'],
  speed: [700, 900, 1200],                     // approach time ms
  lowStim: [false, true],
});
export const LAB_DEFAULTS = Object.freeze({
  chart: 0, approach: 'bracket', ticks: 'marker', showBad: true, connector: 'none', motion: 'mid', radius: 9,
  plate: 'dark', speed: 900, lowStim: false, audioOffset: 0, visualOffset: 0, calibratedAt: null,
});
const clampMs = v => Number.isFinite(v) ? Math.max(-300, Math.min(300, Math.round(v))) : 0;
export function sanitizeSettings(raw) {
  const s = { ...LAB_DEFAULTS };
  if (raw && typeof raw === 'object') {
    for (const [k, opts] of Object.entries(LAB_OPTIONS)) if (opts.includes(raw[k])) s[k] = raw[k];
    s.audioOffset = clampMs(raw.audioOffset); s.visualOffset = clampMs(raw.visualOffset);
    if (typeof raw.calibratedAt === 'string') s.calibratedAt = raw.calibratedAt.slice(0, 40);
  }
  return s;
}
export function loadSettings(storage) {
  try { return sanitizeSettings(JSON.parse(storage?.getItem(LAB_STORAGE_KEY) ?? 'null')); } catch { return { ...LAB_DEFAULTS }; }
}
export function saveSettings(storage, s) {
  try { storage?.setItem(LAB_STORAGE_KEY, JSON.stringify(sanitizeSettings(s))); return true; } catch { return false; }
}
