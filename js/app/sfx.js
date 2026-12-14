/* Sound effects for everything you touch. Soft and short, like a phone's own UI sounds.
   They follow Account → Sound effects and the volume slider (all sounds go through M.Sound).
   Places that already have their own sound (points, MOMO, games) are left alone, so nothing doubles up.
   During Christmas, main buttons ring a little bell. */
(function (M) {
  'use strict';
  const play = n => M.Sound && M.Sound.play(n);
  let lastAt = 0, lastName = '';
  const once = n => { const t = performance.now(); if (n === lastName && t - lastAt < 60) return; lastAt = t; lastName = n; play(n); };
  const xmas = () => M.Season && M.Season.on();

  function onClick(e) {
    const el = e.target.closest('button, a, .chip, [role="tab"], .sheet-option, summary, label.pref');
    if (!el || el.disabled || el.closest('[data-sfx="none"], .momo-svg, .room, .scratch, #game-area')) return;
    if (el.matches('input, label.pref')) return; // switches have their own sound below
    if (el.classList.contains('tab')) return once('swish');
    if (el.matches('.task .check, [data-act="take"]')) return once('check');
    if (el.matches('[data-act="skip"], [data-act="undo"], .btn-danger, .btn-danger-ghost')) return once('soft');
    if (el.matches('.btn-primary')) return once(xmas() ? 'bell' : 'tap');
    if (el.matches('summary')) return once('soft');
    once('tap');
  }
  function onChange(e) {
    const el = e.target;
    if (el.matches('input[type="checkbox"]')) {
      if (el.id === 'p-sound') return; // its own boop
      return once(el.checked ? 'toggleOn' : 'toggleOff');
    }
    if (el.matches('select, input[type="radio"]')) once('soft');
  }

  M.Sfx = {
    init() {
      document.addEventListener('click', onClick, true);
      document.addEventListener('change', onChange, true);
      // sheets slide up and down with a sound
      const sheet = document.getElementById('sheet');
      if (sheet) new MutationObserver(() => once(sheet.hidden ? 'sheetDown' : 'sheetUp')).observe(sheet, { attributes: true, attributeFilter: ['hidden'] });
      // plain toasts get a little chime (points toasts already play a coin)
      const toasts = document.getElementById('toasts');
      if (toasts) new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains('toast') && !n.classList.contains('coin')) once('notify'); }))).observe(toasts, { childList: true });
      // scratching sounds like scratching
      let last = 0;
      document.addEventListener('pointermove', e => {
        if (!(e.buttons & 1) || !e.target.closest || !e.target.closest('.scratch canvas')) return;
        const t = performance.now(); if (t - last > 70) { last = t; play('scratch'); }
      }, { passive: true });
      // Christmas: a jingle when the gift opens, and on the first visit of the day
      document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#xmas-gift')) setTimeout(() => play('jingle'), 120); });
    }
  };
})(window.Momentum = window.Momentum || {});
