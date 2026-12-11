// RE:BIRTH multi-touch contacts (card RB1-02, docs/re-birth/F_TECH_ARCHITECTURE.md §2.1 core/input).
//
// Raw touches/pointers → a single ordered stream of Contact events { id, phase, t, x, y }:
//   id     unique serial per contact lifetime (platform ids are reused, these never are)
//   phase  'down' | 'move' | 'up' | 'cancel'
//   t      song time in ms on the audio clock (taken from the event timestamp, never the frame)
//   x, y   normalized play-rect coordinates (core/playfield.js)
// There is no movement owner and no "core": every finger is an independent contact.
// ContactTracker is pure (Node-testable). bindContacts() is the thin DOM adapter.

export const MAX_CONTACTS = 10;

export class ContactTracker {
  /** @param {{max?:number, onContact?:(c:object)=>void}} [o] */
  constructor({ max = MAX_CONTACTS, onContact = null } = {}) {
    this.max = max; this.onContact = onContact;
    this.live = new Map();   // platform key → { id, x, y, t }
    this.serial = 0; this.lastT = -Infinity; this.log = [];
  }
  get size() { return this.live.size; }
  _emit(phase, rec, t, x, y) {
    // Contacts reach the judge in non-decreasing time. Platform timestamps can arrive a hair
    // out of order across touch lists; clamp instead of reordering history.
    const tt = Math.max(t, this.lastT); this.lastT = tt;
    const c = Object.freeze({ id: rec.id, phase, t: tt, x, y });
    rec.x = x; rec.y = y; rec.t = tt;
    this.log.push(c); this.onContact?.(c);
    return c;
  }
  _ok(t, x, y) { return [t, x, y].every(Number.isFinite); }
  /** A new finger. A second down for a live platform key first ends the stale contact. */
  down(key, t, x, y) {
    if (!this._ok(t, x, y)) return null;
    if (this.live.has(key)) this.cancel(key, t);
    if (this.live.size >= this.max) return null;
    const rec = { id: ++this.serial, x, y, t };
    this.live.set(key, rec);
    return this._emit('down', rec, t, x, y);
  }
  move(key, t, x, y) {
    const rec = this.live.get(key);
    if (!rec || !this._ok(t, x, y)) return null;
    if (x === rec.x && y === rec.y) return null;
    return this._emit('move', rec, t, x, y);
  }
  up(key, t, x, y) { return this._end(key, 'up', t, x, y); }
  cancel(key, t) { return this._end(key, 'cancel', t); }
  _end(key, phase, t, x, y) {
    const rec = this.live.get(key);
    if (!rec) return null;
    this.live.delete(key);
    const tt = Number.isFinite(t) ? t : this.lastT;
    const px = Number.isFinite(x) ? x : rec.x, py = Number.isFinite(y) ? y : rec.y;
    return this._emit(phase, rec, Number.isFinite(tt) ? tt : rec.t, px, py);
  }
  /** End every live contact (blur, visibility change, pause). */
  cancelAll(t) { const out = []; for (const key of [...this.live.keys()]) out.push(this.cancel(key, t)); return out; }
  /** Forget history and the clock floor between runs. Serials keep counting so ids stay unique. */
  reset() { this.live.clear(); this.lastT = -Infinity; this.log = []; }
}

/**
 * Bind a ContactTracker to an element.
 * @param {Element} el
 * @param {{ tracker: ContactTracker,
 *           songTime: (stamp:number)=>number|null,   // event.timeStamp → song ms on the audio clock, null = not playing
 *           toPlay: (clientX:number, clientY:number)=>[number,number] }} o
 * Touch input uses Touch Events (one timestamp per event, every changed touch), other pointers use
 * Pointer Events with capture, as the production adapter in src/engine/rhythm/input.js does.
 */
export function bindContacts(el, { tracker, songTime, toPlay }) {
  const doc = el.ownerDocument ?? globalThis.document, win = doc?.defaultView ?? globalThis.window;
  const off = [];
  const on = (target, type, fn, opts) => { if (!target?.addEventListener) return; target.addEventListener(type, fn, opts); off.push(() => target.removeEventListener(type, fn, opts)); };
  const tkey = id => `t${id}`, pkey = id => `p${id}`;
  const stamp = e => songTime(e.timeStamp);
  on(el, 'touchstart', e => {
    e.preventDefault();
    const t = stamp(e); if (t == null) return;
    for (const p of e.changedTouches) { const [x, y] = toPlay(p.clientX, p.clientY); tracker.down(tkey(p.identifier), t, x, y); }
  }, { passive: false });
  on(el, 'touchmove', e => {
    e.preventDefault();
    const t = stamp(e); if (t == null) return;
    for (const p of e.changedTouches) { const [x, y] = toPlay(p.clientX, p.clientY); tracker.move(tkey(p.identifier), t, x, y); }
  }, { passive: false });
  for (const [type, phase] of [['touchend', 'up'], ['touchcancel', 'cancel']]) on(el, type, e => {
    e.preventDefault();
    const t = stamp(e);
    for (const p of e.changedTouches) {
      const [x, y] = toPlay(p.clientX, p.clientY);
      if (phase === 'up' && t != null) tracker.up(tkey(p.identifier), t, x, y); else tracker.cancel(tkey(p.identifier), t ?? undefined);
    }
  }, { passive: false });
  on(el, 'pointerdown', e => {
    if (e.pointerType === 'touch' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    const t = stamp(e); if (t == null) return;
    const [x, y] = toPlay(e.clientX, e.clientY);
    if (tracker.down(pkey(e.pointerId), t, x, y)) { try { el.setPointerCapture(e.pointerId); } catch { /* not capturable */ } }
  });
  on(el, 'pointermove', e => {
    if (e.pointerType === 'touch') return;
    const t = stamp(e); if (t == null) return;
    const list = e.getCoalescedEvents?.() ?? [e];
    for (const p of list.length ? list : [e]) { const [x, y] = toPlay(p.clientX, p.clientY); tracker.move(pkey(e.pointerId), songTime(p.timeStamp) ?? t, x, y); }
  });
  for (const [type, phase] of [['pointerup', 'up'], ['pointercancel', 'cancel']]) on(el, type, e => {
    if (e.pointerType === 'touch') return;
    const t = stamp(e), [x, y] = toPlay(e.clientX, e.clientY);
    if (phase === 'up' && t != null) tracker.up(pkey(e.pointerId), t, x, y); else tracker.cancel(pkey(e.pointerId), t ?? undefined);
  });
  on(el, 'contextmenu', e => e.preventDefault());
  const drop = () => tracker.cancelAll();
  on(win, 'blur', drop);
  on(doc, 'visibilitychange', () => { if (doc.hidden) drop(); });
  return () => { while (off.length) off.pop()(); };
}
