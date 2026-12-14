/* App-like motion and feel.
   - Screens slide in from the direction of the tab you tapped, and their cards rise in one after another.
   - A glass "lens" glides between tabs instead of jumping.
   - The points counter rolls up or down to the new number.
   - Pop-up sheets and toasts animate away instead of vanishing.
   - Pinch-zoom and double-tap zoom are turned off, like a native app. Account → Text size makes text
     bigger for anyone who needs it.
   The page is always updated straight away; animations only play on top, so nothing waits on them.
   All motion is skipped when the person or their device asks for reduced motion. */
(function (M) {
  'use strict';
  const ORDER = ['today', 'tasks', 'momo', 'rewards', 'account', 'plans'];
  const SPRING = 'cubic-bezier(.2, .9, .25, 1.08)';
  const EASE = 'cubic-bezier(.2, .8, .2, 1)';
  const calm = () => document.documentElement.classList.contains('reduce-motion') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const can = el => el && typeof el.animate === 'function' && !calm();

  /* ---------- screens ---------- */
  let last = null;
  function enterView(view) {
    const el = document.querySelector(`.view[data-view="${view}"]`);
    const from = last; last = view;
    if (!from || !can(el)) return;
    const dir = ORDER.indexOf(view) >= ORDER.indexOf(from) ? 1 : -1;
    el.animate([{ opacity: 0, transform: `translate3d(${dir * 28}px, 0, 0)` }, { opacity: 1, transform: 'none' }], { duration: 340, easing: EASE });
    const cards = [...el.querySelectorAll(':scope > .card, :scope > * > .card, :scope .today-grid .card, :scope .reward, :scope .plan')].filter(c => c.offsetParent !== null).slice(0, 10);
    cards.forEach((c, i) => c.animate([{ opacity: 0, transform: 'translate3d(0, 16px, 0) scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 40 + i * 35, easing: SPRING, fill: 'backwards' }));
  }

  /* ---------- tab lens ---------- */
  let lens = null;
  function placeLens(animate) {
    const tabs = document.querySelector('.tabs'); if (!tabs) return;
    if (!lens) { lens = document.createElement('span'); lens.className = 'tab-lens'; lens.setAttribute('aria-hidden', 'true'); tabs.prepend(lens); tabs.classList.add('has-lens'); }
    const on = tabs.querySelector('.tab[aria-selected="true"]');
    if (!on) { lens.style.opacity = '0'; return; }
    const t = tabs.getBoundingClientRect(), r = on.getBoundingClientRect();
    lens.style.transition = animate && !calm() ? `transform .46s ${SPRING}, width .46s ${SPRING}, opacity .2s` : 'none';
    lens.style.width = r.width + 'px'; lens.style.height = r.height + 'px';
    lens.style.transform = `translate3d(${r.left - t.left - tabs.clientLeft}px, ${r.top - t.top - tabs.clientTop}px, 0)`;
    lens.style.opacity = '1';
    if (animate && can(on)) on.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1.04)' }, { transform: 'none' }], { duration: 360, easing: EASE });
  }

  /* ---------- points counter ---------- */
  let shown = null, raf = 0;
  function countTo(el, to, fmt) {
    if (shown === null || !can(el) || Math.abs(to - shown) > 50000) { shown = to; el.textContent = fmt(to); return; }
    const from = shown, t0 = performance.now(), dur = Math.min(900, 300 + Math.abs(to - from) * 2);
    shown = to; cancelAnimationFrame(raf);
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(Math.round(from + (to - from) * e));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  /* ---------- sheets and toasts leave gently ---------- */
  function ghostOut(node, frames, ms) {
    if (!can(node)) return;
    const g = node.cloneNode(true); g.removeAttribute('id'); g.hidden = false; g.setAttribute('aria-hidden', 'true'); g.style.pointerEvents = 'none';
    g.querySelectorAll('[id]').forEach(x => x.removeAttribute('id'));
    document.body.appendChild(g);
    const sh = g.querySelector('.sheet');
    g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' });
    const a = (sh || g).animate(frames, { duration: ms, easing: EASE, fill: 'forwards' });
    a.onfinish = () => g.remove(); setTimeout(() => g.remove(), ms + 200);
  }

  /* ---------- no zooming, app-like touch ---------- */
  function noZoom() {
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
    document.addEventListener('touchmove', e => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
    let lastTap = 0;
    document.addEventListener('touchend', e => {
      const now = Date.now();
      if (now - lastTap < 320 && !e.target.closest('input, textarea, select, [contenteditable], canvas, .room, .momo-svg')) e.preventDefault();
      lastTap = now;
    }, { passive: false });
  }
  function applyTextSize() {
    const k = +((M.Store.state.settings || {}).textSize || 1);
    document.documentElement.style.setProperty('--text-scale', String(k));
    document.documentElement.classList.toggle('text-big', k > 1);
  }

  function haptic() { try { if (navigator.vibrate && !calm()) navigator.vibrate(8); } catch (e) { /* not supported */ } }

  M.Motion = {
    enterView, placeLens, countTo, ghostOut, haptic, applyTextSize,
    init() {
      noZoom(); applyTextSize();
      placeLens(false);
      window.addEventListener('resize', () => placeLens(false));
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placeLens(false));
      document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', haptic));
    }
  };
})(window.Momentum = window.Momentum || {});
