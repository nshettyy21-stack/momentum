/* Gesture recognizer for MOMO. Pointer Events only, so mouse, pen and touch share one path.
   Recognizes: tap, double tap, long press, drag (+ shake while dragging), pet (slow strokes),
   tickle (fast back-and-forth), and hover-petting with a mouse. Also optional device shake. */
(function (M) {
  'use strict';

  const TAP_MS = 300, DOUBLE_MS = 290, LONG_MS = 560, DRAG_PX = 22, STROKE_PX = 7;

  class MomoGestures {
    /**
     * @param {MomoCharacter} momo
     * @param {object} h  handlers: tap, doubleTap, longPress, pet, tickle, dragStart, dragMove, dragEnd, shake
     */
    constructor(momo, h) {
      this.momo = momo; this.h = h || {};
      this.el = momo.r.hit;
      this.st = null; this.lastTap = 0; this.hover = null; this.enabled = true;
      this._down = this.down.bind(this); this._move = this.move.bind(this); this._up = this.up.bind(this);
      this._hover = this.hoverMove.bind(this);
      this.el.addEventListener('pointerdown', this._down);
      this.el.addEventListener('pointermove', this._hover);
      window.addEventListener('pointermove', this._move);
      window.addEventListener('pointerup', this._up);
      window.addEventListener('pointercancel', this._up);
      this.el.addEventListener('contextmenu', e => e.preventDefault());
      // keyboard access: focusable MOMO, Enter = tap, Space = pet
      momo.svg.setAttribute('tabindex', '0');
      momo.svg.addEventListener('keydown', e => {
        if (!this.enabled) return;
        if (e.key === 'Enter') { e.preventDefault(); this.fire('tap', {}); }
        if (e.key === ' ') { e.preventDefault(); this.fire('pet', {}); }
      });
    }

    fire(name, data) { if (this.enabled && this.h[name]) this.h[name](data || {}); }

    region(e) {
      const p = this.momo.toLocal(e.clientX, e.clientY);
      return p.y < 112 ? 'head' : 'belly';
    }

    down(e) {
      if (!this.enabled || (e.button !== undefined && e.button > 0)) return;
      e.preventDefault();
      M.Sound.unlock();
      try { this.el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      const now = performance.now();
      this.st = {
        id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: now, lx: e.clientX, lt: now, ldir: 0, seg: 0,
        flips: [], path: 0, max: 0, mode: null, region: this.region(e), shakes: [], shaken: false, lastFire: 0, vx: 0, vy: 0
      };
      this.st.long = setTimeout(() => {
        if (this.st && !this.st.mode && this.st.max < 10) { this.st.mode = 'long'; this.fire('longPress', { region: this.st.region }); }
      }, LONG_MS);
    }

    move(e) {
      const s = this.st;
      if (!s || e.pointerId !== s.id) return;
      const now = performance.now();
      const dx = e.clientX - s.lx, dt = Math.max(1, now - s.lt);
      s.path += Math.abs(dx) + Math.abs(e.clientY - (s.ly || s.y0));
      s.max = Math.max(s.max, Math.hypot(e.clientX - s.x0, e.clientY - s.y0));
      s.vx = dx / dt; s.vy = (e.clientY - (s.ly || s.y0)) / dt;
      // direction flips along x make strokes (pet/tickle) and shakes
      const dir = Math.sign(dx);
      if (dir) {
        if (dir === s.ldir) s.seg += Math.abs(dx);
        else { if (s.seg > STROKE_PX && s.ldir) s.flips.push(now); s.ldir = dir; s.seg = Math.abs(dx); }
      }
      s.flips = s.flips.filter(t => now - t < 1300);
      s.lx = e.clientX; s.ly = e.clientY; s.lt = now;

      if (!s.mode) {
        const net = Math.hypot(e.clientX - s.x0, e.clientY - s.y0);
        if (s.flips.length >= 3) {
          const speed = s.path / Math.max(1, now - s.t0);
          s.mode = speed > 0.85 ? 'tickle' : 'pet';
          s.lastFire = now; clearTimeout(s.long);
          this.fire(s.mode, { region: s.region });
        } else if (net > DRAG_PX && s.flips.length < 2) {
          s.mode = 'drag'; clearTimeout(s.long);
          this.fire('dragStart', { x: e.clientX, y: e.clientY, ox: s.x0, oy: s.y0 });
        }
      } else if (s.mode === 'drag') {
        this.fire('dragMove', { x: e.clientX, y: e.clientY, vx: s.vx, vy: s.vy });
        if (Math.abs(s.vx) > 1.1 && dir && dir !== s.shakeDir) { s.shakes.push(now); s.shakeDir = dir; }
        s.shakes = s.shakes.filter(t => now - t < 1000);
        if (!s.shaken && s.shakes.length >= 5) { s.shaken = true; this.fire('shake', { during: 'drag' }); }
      } else if ((s.mode === 'pet' || s.mode === 'tickle') && s.flips.length >= 2 && now - s.lastFire > 1300) {
        s.lastFire = now;
        this.fire(s.mode, { region: s.region, repeat: true });
      }
    }

    up(e) {
      const s = this.st;
      if (!s || (e.pointerId !== undefined && e.pointerId !== s.id)) return;
      clearTimeout(s.long);
      const now = performance.now();
      if (!s.mode && s.max < 12 && now - s.t0 < TAP_MS) {
        if (now - this.lastTap < DOUBLE_MS) { this.lastTap = 0; this.fire('doubleTap', { region: s.region }); }
        else { this.lastTap = now; this.fire('tap', { region: s.region }); }
      } else if (s.mode === 'drag') {
        this.fire('dragEnd', { x: e.clientX, y: e.clientY, shaken: s.shaken, vx: s.vx, vy: s.vy });
      } else if (s.mode === 'long') {
        this.fire('longPressEnd', {});
      }
      this.st = null;
    }

    /** Mouse-only: stroking MOMO's head without clicking counts as petting. */
    hoverMove(e) {
      if (!this.enabled || e.pointerType !== 'mouse' || e.buttons || this.st) return;
      const now = performance.now();
      const hv = this.hover || (this.hover = { lx: e.clientX, ldir: 0, seg: 0, flips: [], last: 0 });
      const dx = e.clientX - hv.lx; hv.lx = e.clientX;
      const dir = Math.sign(dx);
      if (dir) {
        if (dir === hv.ldir) hv.seg += Math.abs(dx);
        else { if (hv.seg > STROKE_PX && hv.ldir) hv.flips.push(now); hv.ldir = dir; hv.seg = Math.abs(dx); }
      }
      hv.flips = hv.flips.filter(t => now - t < 1500);
      if (hv.flips.length >= 4 && now - hv.last > 2200 && this.region(e) === 'head') {
        hv.last = now; hv.flips = [];
        this.fire('pet', { region: 'head', hover: true });
      }
    }

    destroy() {
      window.removeEventListener('pointermove', this._move);
      window.removeEventListener('pointerup', this._up);
      window.removeEventListener('pointercancel', this._up);
    }
  }

  /** Optional phone-shake detection (iOS needs a permission request from a user gesture). */
  M.DeviceShake = {
    on: false, handler: null, last: 0, spikes: [],
    async enable(cb) {
      this.handler = cb;
      try {
        if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
          const res = await DeviceMotionEvent.requestPermission();
          if (res !== 'granted') return false;
        }
      } catch (e) { return false; }
      if (!this._fn) this._fn = this.onMotion.bind(this);
      window.addEventListener('devicemotion', this._fn);
      this.on = true; return true;
    },
    disable() { if (this._fn) window.removeEventListener('devicemotion', this._fn); this.on = false; },
    onMotion(e) {
      const a = e.acceleration || e.accelerationIncludingGravity;
      if (!a) return;
      const mag = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0);
      const now = performance.now();
      if (mag > (e.acceleration ? 28 : 45)) this.spikes.push(now);
      this.spikes = this.spikes.filter(t => now - t < 900);
      if (this.spikes.length >= 4 && now - this.last > 3000) { this.last = now; this.spikes = []; if (this.handler) this.handler(); }
    }
  };

  M.MomoGestures = MomoGestures;
})(window.Momentum = window.Momentum || {});
