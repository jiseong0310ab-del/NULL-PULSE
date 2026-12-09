// TRANSFORMING POSTER — the DOM half of the title. Typography and the touch target are real,
// accessible DOM (crisp SVG NP GRID, focusable button, screen-reader text); the 3D canvas behind is
// decoration. The activator ring is positioned on the organism every frame, so the player touches
// the PULSE itself.
import { letter } from '../app/lettering-dom.js';

const NS = 'http://www.w3.org/2000/svg';

function ringSvg() {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-50 -50 100 100');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('tgl-ring');
  const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); svg.append(e); return e; };
  el('circle', { r: 46, class: 'tgl-ring-outer' });
  el('circle', { r: 40, class: 'tgl-ring-dash' });
  el('circle', { r: 46, class: 'tgl-ring-progress', pathLength: 100 });
  // four ticks: registration marks around the signal
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    el('line', { x1: Math.cos(a) * 49, y1: Math.sin(a) * 49, x2: Math.cos(a) * 43, y2: Math.sin(a) * 43, class: 'tgl-tick' });
  }
  return svg;
}

export class TitleUI {
  /**
   * @param {HTMLElement} host  element that receives the overlay (the #title section)
   * @param {{onActivate:Function, onSkip:Function, soundOn:()=>boolean}} o
   */
  constructor(host, { onActivate, onSkip, soundOn = () => true } = {}) {
    this.host = host;
    const root = this.root = document.createElement('div');
    root.className = 'title-gl-ui';
    root.dataset.phase = 'opening';

    this.nullMark = document.createElement('div'); this.nullMark.className = 'tgl-word tgl-null';
    letter(this.nullMark, 'NULL', { mode: 'fill', label: 'NULL' });
    this.pulseMark = document.createElement('div'); this.pulseMark.className = 'tgl-word tgl-pulse';
    letter(this.pulseMark, 'PULSE', { mode: 'fill', label: 'PULSE' });
    // the slash pair is the sculpture; screen readers still hear the full name
    this.nullMark.setAttribute('aria-hidden', 'true'); this.pulseMark.setAttribute('aria-hidden', 'true');

    this.meta = document.createElement('p'); this.meta.className = 'tgl-meta'; this.meta.setAttribute('aria-hidden', 'true');
    this.meta.innerHTML = '<span>NOT CONNECTED</span><span>RHYTHM ACTION · TR.01—13</span>';

    const button = this.button = document.createElement('button');
    button.type = 'button';
    button.className = 'tgl-activator';
    button.setAttribute('aria-label', 'SYNCHRONIZE — 신호를 연결하고 곡 선택으로 들어갑니다');
    button.append(ringSvg());
    const label = document.createElement('span'); label.className = 'tgl-sync'; label.textContent = 'SYNCHRONIZE';
    label.setAttribute('aria-hidden', 'true');
    button.append(label);
    button.addEventListener('click', e => { e.preventDefault(); onActivate?.('pointer'); });

    this.hint = document.createElement('p'); this.hint.className = 'tgl-hint';
    this.updateSound(soundOn());

    this.skip = document.createElement('button');
    this.skip.type = 'button'; this.skip.className = 'tgl-skip quiet short';
    this.skip.textContent = 'SKIP'; this.skip.setAttribute('aria-label', '오프닝 건너뛰기');
    this.skip.addEventListener('click', e => { e.stopPropagation(); onSkip?.(); });

    root.append(this.nullMark, this.meta, this.pulseMark, button, this.hint, this.skip);
    host.append(root);
    this.last = {};
  }

  updateSound(on) {
    this.hint.innerHTML = `<span aria-hidden="true">TOUCH THE SIGNAL</span><span class="tgl-sound">${on ? '소리와 함께 시작합니다' : '소리 꺼짐 · 설정에서 켤 수 있습니다'}</span>`;
  }

  /** Per-frame update from the Director's ui state and the core's screen position. */
  update(ui, core) {
    const r = this.root, s = r.style;
    if (this.last.phase !== ui.phase) { r.dataset.phase = ui.phase; this.last.phase = ui.phase; }
    const reveal = Math.round(ui.reveal * 100) / 100, act = Math.round(ui.activator * 100) / 100;
    if (this.last.reveal !== reveal) { s.setProperty('--reveal', reveal); this.last.reveal = reveal; }
    if (this.last.act !== act) { s.setProperty('--activator', act); this.last.act = act; }
    if (core) {
      const x = (core.x * 100).toFixed(2), y = (core.y * 100).toFixed(2);
      if (this.last.x !== x || this.last.y !== y) { s.setProperty('--core-x', `${x}%`); s.setProperty('--core-y', `${y}%`); this.last.x = x; this.last.y = y; }
      // ring diameter follows the organism, never below a comfortable 88 px touch target
      const h = this.root.clientHeight || 600;
      if (this.last.h !== h || this.last.w !== this.root.clientWidth) {
        this.last.h = h; this.last.w = this.root.clientWidth;
        s.setProperty('--null-h', `${this.nullMark.offsetHeight}px`);
        s.setProperty('--pulse-h', `${this.pulseMark.offsetHeight}px`);
      }
      const d = Math.round(Math.max(88, Math.min(h * 0.36, core.r * h * 2.5)));
      if (this.last.d !== d) { s.setProperty('--core-d', `${d}px`); this.last.d = d; }
    }
    const interactive = ui.phase === 'standby';
    if (this.last.interactive !== interactive) {
      this.button.disabled = !interactive && ui.phase === 'sync';
      this.button.tabIndex = interactive ? 0 : -1;
      this.skip.hidden = ui.phase !== 'opening';
      this.last.interactive = interactive;
    }
  }

  focus() { this.button.focus({ preventScroll: true }); }
  dispose() { this.root.remove(); }
}
