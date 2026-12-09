// MUSIC LIBRARY — the album shelf (DOM + canvases). game.js owns tracks, audio and records; this
// module owns how the shelf is browsed:
//
// * albums sit on a horizontal scroll-snap shelf: swipe, tap a neighbour, use ←/→, or pick from the
//   index strip / INDEX dialog — every route ends in the same scroll position, so there is one
//   source of truth for the selection (the album at the centre of the shelf)
// * focus (the centred album) updates while the shelf moves; commit fires once it settles, so a
//   fast swipe across ten albums loads and previews only the one it stops on
// * only the selected album's art animates; neighbours show their settled frame, albums further
//   than two places away release their canvas (memory stays flat at 20+ tracks)
// * the screen behind the shelf is the selected track's backdrop, crossfaded on change
import { PosterStage } from './poster-stage.js';
import { ALBUM_ART, albumArt } from '../render/posters.js';
import { LIBRARY_BACKDROP } from '../render/library-backdrop.js';
import { nearest, duration } from './library-model.js';

const CROSSFADE = 0.45, KEEP = 2;

export class Library {
  /**
   * @param {object} o
   * @param {HTMLElement} o.root  #library
   * @param {object[]} o.shelf     playable registry entries
   * @param {object[]} o.production  IN PRODUCTION registry entries
   * @param {() => {beat:number, live:number, bass:number} | null} o.clock  preview position (null = idle)
   * @param {() => boolean} o.reduced
   * @param {() => boolean} o.low
   * @param {(i:number) => void} o.onFocus   the centred album changed (cheap: text, theme)
   * @param {(i:number) => void} o.onCommit  the shelf settled on an album (load, preview)
   * @param {(i:number) => void} o.onActivate  the selected album was tapped (toggle preview)
   */
  constructor(o) {
    Object.assign(this, o);
    this.$ = id => document.getElementById(id);
    this.track = this.$('shelf-track');
    this.focus = 0; this.committed = -1; this.settle = 0; this.entryFrame = 0;
    this.steering = null; // album a programmatic scroll is heading to (keys, taps, index)
    this.cards = []; this.stages = [];
    this.scene = { id: null, prev: null, changed: 0, idle: performance.now() };
    // adaptive quality: when frames keep running long here (a slow phone), the backdrop drops to
    // 30 fps at 1x for the rest of the session — the user's low-spec setting is left as it is
    this.pace = { last: 0, ema: 16.7, n: 0, slow: false };
    const lean = () => this.low() || this.pace.slow;
    this.backdrop = new PosterStage(this.$('library-backdrop'), (p, W, H) => this.paintBackdrop(p, W, H), {
      reduced: this.reduced, maxDpr: () => (lean() ? 1 : 1.5), interval: () => (lean() ? 33 : 0),
    });
    this.track.addEventListener('scroll', () => this.scrolled(), { passive: true });
    // a finger or wheel on the shelf takes over from any programmatic scroll
    for (const type of ['pointerdown', 'wheel', 'touchstart']) this.track.addEventListener(type, () => { this.steering = null; }, { passive: true });
    if ('onscrollend' in window) this.track.addEventListener('scrollend', () => { clearTimeout(this.settle); this.commit(); });
    this.track.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      this.select(this.focus + (e.key === 'ArrowRight' ? 1 : -1), { focusCard: true });
    });
    new ResizeObserver(() => { if (this.visible) this.centre(this.focus, true); }).observe(this.$('shelf'));
    this.render();
  }

  get visible() { return !this.root.hidden; }

  render() {
    this.cards = this.shelf.map((entry, i) => {
      const li = document.createElement('li'), button = document.createElement('button'), canvas = document.createElement('canvas');
      li.className = 'card'; li.dataset.track = entry.id;
      button.type = 'button'; button.className = 'album-card';
      canvas.className = 'poster'; canvas.setAttribute('aria-hidden', 'true');
      const code = document.createElement('span'); code.className = 'card-code'; code.setAttribute('aria-hidden', 'true');
      code.textContent = `TR.${entry.no}`;
      button.append(canvas, code);
      button.addEventListener('click', () => (i === this.focus ? this.onActivate(i) : this.select(i)));
      li.append(button);
      this.stages[i] = new PosterStage(canvas, (p, W, H, t) => (ALBUM_ART[entry.id] ?? albumArt)(p, W, t, i === this.focus ? this.art() : {}), { square: true, reduced: this.reduced, settleAfter: () => (this.low() ? 1.4 : null) });
      return li;
    });
    this.track.replaceChildren(...this.cards);
    // index strip: every playable album, then one door to the IN PRODUCTION list
    const strip = this.$('pager');
    this.ticks = this.shelf.map((entry, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'tick'; b.textContent = entry.no;
      b.setAttribute('aria-label', `TR.${entry.no} ${entry.title}`);
      b.addEventListener('click', () => this.select(i));
      return b;
    });
    const door = document.createElement('button');
    door.type = 'button'; door.className = 'door';
    door.setAttribute('aria-haspopup', 'dialog');
    const nos = this.production.length > 3 ? `+${String(this.production.length).padStart(2, '0')}` : this.production.map(e => e.no).join(' ');
    door.innerHTML = `<s aria-hidden="true">${nos}</s><span>IN PRODUCTION</span>`;
    door.setAttribute('aria-label', `제작 중인 곡 ${this.production.length}개 보기`);
    door.addEventListener('click', () => this.openIndex());
    door.hidden = !this.production.length;
    // the ticks scroll on their own (20+ albums never widen the page); the door stays put
    this.tickStrip = document.createElement('div');
    this.tickStrip.className = 'ticks';
    this.tickStrip.append(...this.ticks);
    strip.replaceChildren(this.tickStrip, door);
    this.renderIndex();
  }

  renderIndex() {
    const row = (entry, i, playable) => {
      const li = document.createElement('li'), el = document.createElement(playable ? 'button' : 'div');
      li.className = playable ? 'index-row' : 'index-row production';
      li.dataset.track = entry.id;
      li.dataset.act = entry.act ?? '';
      if (playable) { el.type = 'button'; el.addEventListener('click', () => { this.$('index').close(); this.select(i); }); }
      const t = entry.theme;
      const swatch = `<i class="swatch" style="--a:${t.accent};--b:${t.second ?? t.paper};--g:${t.ground === 'paper' ? t.paper : t.ink}"></i>`;
      const actLabel = entry.act === 'CODA' ? 'CODA' : `ACT ${entry.act ?? 'I'}`;
      const facts = playable
        ? `${entry.bpm} BPM · ${duration(entry.lengthSec)} · ${entry.genre}`
        : `${entry.bpm} BPM (계획) · ${entry.key}${entry.genre ? ` · ${entry.genre}` : ''}`;
      el.innerHTML = `<b class="no">${entry.no}</b>${swatch}<span class="name"></span><small class="facts"></small>` +
        `<span class="badges"><span class="act-tag">${actLabel}</span><span class="state">${playable ? 'PLAYABLE' : 'IN PRODUCTION'}</span></span>`;
      el.querySelector('.name').textContent = entry.title;
      el.querySelector('.facts').textContent = facts;
      li.append(el);
      return li;
    };
    this.$('index-playable').replaceChildren(...this.shelf.map((e, i) => row(e, i, true)));
    this.$('index-production').replaceChildren(...this.production.map((e, i) => row(e, i, false)));
    this.$('index-playable-count').textContent = String(this.shelf.length).padStart(2, '0');
    this.$('index-production-count').textContent = String(this.production.length).padStart(2, '0');
    const filterBar = this.$('index-acts');
    if (filterBar && !filterBar.dataset.bound) {
      filterBar.dataset.bound = '1';
      filterBar.addEventListener('click', e => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;
        this.filterIndexAct(btn.dataset.act);
      });
    }
  }

  filterIndexAct(act = 'ALL') {
    const filterBar = this.$('index-acts');
    if (filterBar) {
      for (const b of filterBar.querySelectorAll('button[data-act]')) {
        b.setAttribute('aria-pressed', String(b.dataset.act === act));
      }
    }
    let playableShown = 0, prodShown = 0;
    for (const li of this.$('index-playable').children) {
      const show = act === 'ALL' || li.dataset.act === act;
      li.hidden = !show;
      if (show) playableShown++;
    }
    for (const li of this.$('index-production').children) {
      const show = act === 'ALL' || li.dataset.act === act;
      li.hidden = !show;
      if (show) prodShown++;
    }
    this.$('index-playable-count').textContent = String(playableShown).padStart(2, '0');
    this.$('index-production-count').textContent = String(prodShown).padStart(2, '0');
  }

  openIndex() {
    this.filterIndexAct('ALL');
    for (const [i, li] of [...this.$('index-playable').children].entries()) li.firstChild.setAttribute('aria-current', String(i === this.focus));
    this.$('index').showModal();
  }

  /** Enter the screen with album `i` selected (instantly centred, then committed). */
  enter(i) {
    cancelAnimationFrame(this.entryFrame);
    clearTimeout(this.settle);
    this.focus = -1; this.committed = -1; this.steering = null;
    this.mark(i);
    this.entryFrame = requestAnimationFrame(() => {
      this.entryFrame = 0;
      if (!this.visible || this.focus !== i) return;
      this.centre(i, true); this.commit();
    });
    this.backdrop.play();
    // Synchronously paint frame 0 after sizing so { alpha: false } never flashes #000 on paper tracks
    this.backdrop.draw(1e9);
  }

  leave() {
    cancelAnimationFrame(this.entryFrame); this.entryFrame = 0;
    clearTimeout(this.settle); this.steering = null;
    this.backdrop.stop();
    for (const s of this.stages) s.stop();
  }

  resume() {
    if (!this.visible) return;
    this.backdrop.play();
    this.backdrop.draw(1e9);
    this.stages[this.focus]?.play();
  }

  /** Repaint the active album cover and backdrop immediately (e.g. PHANTOM pilot toggle / plate load). */
  repaintFocus() {
    if (!this.visible) return;
    this.backdrop.measure();
    this.backdrop.draw(1e9);
    const stage = this.stages[this.focus];
    if (stage) {
      stage.measure();
      stage.draw(1e9);
    }
  }

  /** Move the shelf to album `i` (wraps); the scroll handler commits when it arrives. */
  select(i, { instant = false, focusCard = false } = {}) {
    if (!this.visible || !this.cards.length) return;
    cancelAnimationFrame(this.entryFrame); this.entryFrame = 0;
    clearTimeout(this.settle); // never let a previous swipe settle a new smooth selection
    i = (i + this.cards.length) % this.cards.length;
    this.mark(i);
    const moved = this.centre(i, instant || this.reduced());
    this.steering = moved ? i : null;
    if (!moved) { clearTimeout(this.settle); this.commit(); }
    if (focusCard) this.cards[i].firstChild.focus({ preventScroll: true });
  }

  /** Scroll so card i sits at the centre. Returns false when it already does. */
  centre(i, instant) {
    const card = this.cards[i];
    if (!card) return false;
    const left = card.offsetLeft + card.offsetWidth / 2 - this.track.clientWidth / 2;
    if (Math.abs(this.track.scrollLeft - left) < 1) return false;
    this.track.scrollTo({ left, behavior: instant ? 'instant' : 'smooth' });
    return !instant;
  }

  scrolled() {
    if (!this.visible) return;
    clearTimeout(this.settle);
    this.settle = setTimeout(() => this.commit(), 160);
    if (this.steering != null) return; // heading somewhere on purpose: the passing albums are not selections
    const i = this.centred();
    if (i !== this.focus) this.mark(i);
  }

  centred() {
    const mid = this.track.scrollLeft + this.track.clientWidth / 2;
    return nearest(this.cards.map(c => c.offsetLeft + c.offsetWidth / 2), mid);
  }

  commit() {
    if (!this.visible) return;
    if (this.steering != null) {
      this.steering = null;
      const i = this.centred();
      if (i !== this.focus) this.mark(i); // the user interrupted the scroll somewhere else
    }
    if (this.focus < 0 || this.focus === this.committed) return;
    this.committed = this.focus;
    this.onCommit(this.focus);
  }

  /** A failed current bundle may be retried via its pager/index selection. */
  allowRetry(i) {
    if (i === this.focus && i === this.committed) this.committed = -1;
  }

  /** Visual selection: card states, art stages, index strip, backdrop. */
  mark(i) {
    const changed = i !== this.focus;
    if (changed) this.committed = -1; // an A → B → A round trip needs a fresh commit
    this.focus = i;
    this.cards.forEach((li, n) => {
      const d = n - i, button = li.firstChild;
      li.dataset.side = d < 0 ? 'before' : d > 0 ? 'after' : 'here';
      button.setAttribute('aria-current', String(d === 0));
      button.tabIndex = d === 0 ? 0 : -1;
      const entry = this.shelf[n];
      button.setAttribute('aria-label', d === 0 ? `TR.${entry.no} ${entry.title} — 선택됨, 눌러서 미리 듣기 켜기/끄기` : `TR.${entry.no} ${entry.title} 선택`);
      const stage = this.stages[n];
      if (d === 0) { if (changed || !stage.running) stage.play(); }
      else if (Math.abs(d) <= KEEP) { if (stage.running || !stage.idle) stage.still(); }
      else stage.release();
      li.toggleAttribute('data-released', Math.abs(d) > KEEP);
    });
    this.ticks.forEach((b, n) => b.setAttribute('aria-current', String(n === i)));
    const strip = this.tickStrip, tick = this.ticks[i];
    if (strip.scrollWidth > strip.clientWidth) {
      strip.scrollTo({ left: tick.offsetLeft + tick.offsetWidth / 2 - strip.clientWidth / 2, behavior: this.reduced() ? 'instant' : 'smooth' });
    }
    if (changed) {
      const id = this.shelf[i].id, s = this.scene;
      if (s.id !== id) { s.prev = s.id; s.id = id; s.changed = performance.now(); s.idle = performance.now(); }
      this.root.dataset.track = id;
      if (this.visible) this.backdrop.play();
      this.onFocus(i);
    }
  }

  /** Album art state for the selected card: the preview's bass. */
  art() { return { bass: this.clock()?.bass ?? 0 }; }

  /** Watch frame pacing while the backdrop runs at full rate; give up 60 fps if it is not being met. */
  pacing(now) {
    const pc = this.pace, dt = now - pc.last;
    pc.last = now;
    if (pc.slow || this.low() || dt <= 0 || dt > 200) return; // a gap (tab switch, scroll pause) is not a slow frame
    pc.ema += (dt - pc.ema) * 0.05;
    if (++pc.n > 90 && pc.ema > 22) {
      pc.slow = true;
      // shrink the backing store between frames and repaint at once (the backdrop keeps its own clock)
      requestAnimationFrame(() => { if (this.backdrop.measure()) this.backdrop.draw(1e9); });
    }
  }

  paintBackdrop(p, W, H) {
    this.onFrame?.();
    const s = this.scene, now = performance.now(), reduced = this.reduced();
    this.pacing(now);
    const entry = this.shelf.find(e => e.id === s.id), clock = this.clock();
    const idleBeat = entry ? (now - s.idle) / 1000 * entry.bpm / 60 : 0;
    const state = reduced ? { beat: 0, live: 0, bass: 0, enter: 1e9 }
      : clock ? { ...clock, enter: (now - s.changed) / 1000 } : { beat: idleBeat, live: 0.3, bass: 0, enter: (now - s.changed) / 1000 };
    const paint = LIBRARY_BACKDROP[s.id], k = reduced ? 1 : Math.min(1, (now - s.changed) / 1000 / CROSSFADE);
    if (k < 1 && LIBRARY_BACKDROP[s.prev]) {
      LIBRARY_BACKDROP[s.prev](p, W, H, 1e9, { ...state, enter: 1e9 });
      if (paint) p.group({ alpha: k }, q => paint(q, W, H, 1e9, state));
    } else if (paint) paint(p, W, H, 1e9, state);
    else p.rect(0, 0, W, H, { fill: '#09090B' });
  }
}
