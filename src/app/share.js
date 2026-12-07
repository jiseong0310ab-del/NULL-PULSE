// Result poster as a real image: rendered off-screen at print size (1080×1350, 4:5) and either
// handed to the system share sheet (Web Share API Level 2, files) or saved as a PNG download.
//
// The PNG is rendered as soon as the result screen opens, so the click handler can call
// navigator.share() synchronously inside the user gesture (Safari drops the gesture across
// an await of canvas.toBlob).
import { CanvasPen } from '../render/pen.js';

export const EXPORT_W = 1080, EXPORT_H = 1350;

/** Render a poster function to a PNG Blob. paint(pen, W, H, t) */
export function renderPoster(paint, W = EXPORT_W, H = EXPORT_H) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });
  paint(new CanvasPen(ctx, 1), W, H, 1e9);
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'));
}

/** File name: nullpulse-01-lost-signal-hard-S-20261207.png */
export function posterName({ no, title, difficulty, rank, practice, score }, date = new Date()) {
  const slug = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const day = date.toISOString().slice(0, 10).replace(/-/g, '');
  // the score keeps two runs of the same chart on the same day apart
  const run = practice ? 'practice' : [rank, Number.isFinite(score) ? String(score).padStart(7, '0') : null].filter(Boolean).join('-');
  return ['nullpulse', no, slug(title), slug(difficulty), run, day].filter(Boolean).join('-') + '.png';
}

/** Can this browser share image files? (iOS Safari 15+, Android Chrome; not most desktops.) */
export function canShareFiles(file) {
  try { return !!navigator.canShare?.({ files: [file] }); } catch { return false; }
}

export function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Share sheet with the file when possible, else download. Resolves 'shared' | 'saved' | 'cancelled'. */
export async function sharePoster(file, text) {
  if (canShareFiles(file)) {
    try { await navigator.share({ files: [file], title: 'NULL//PULSE', text }); return 'shared'; }
    catch (error) { if (error?.name === 'AbortError') return 'cancelled'; }
  }
  download(file, file.name);
  return 'saved';
}
