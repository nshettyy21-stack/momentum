/* Shared UI helpers: toasts, bottom sheet, coin icon, coin pill. */
(function (M) {
  'use strict';
  const COIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#F5BE2E"/><circle cx="12" cy="12" r="6.8" fill="none" stroke="#9A6A00" stroke-width="1.8"/><path d="M9.5,15 L9.5,9 L12,12 L14.5,9 L14.5,15" fill="none" stroke="#9A6A00" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>';

  let lastFocus = null;
  M.UI = {
    COIN,
    toast(text, kind) {
      const host = document.getElementById('toasts');
      const t = M.util.el('div', { class: 'toast' + (kind ? ' ' + kind : '') });
      t.textContent = text;
      host.appendChild(t);
      setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 260); }, 2600);
    },
    /** options: [{title, desc, onPick}] or custom html via body */
    sheet(title, opts) {
      const s = document.getElementById('sheet');
      lastFocus = document.activeElement;
      document.getElementById('sheet-title').textContent = title;
      const body = document.getElementById('sheet-body');
      body.innerHTML = '';
      if (opts.text) body.appendChild(M.util.el('p', { class: 'muted' }, opts.text));
      if (opts.node) body.appendChild(opts.node);
      if (opts.options) {
        const wrap = M.util.el('div', { class: 'sheet-options' });
        opts.options.forEach(o => {
          const b = M.util.el('button', { class: 'sheet-option', type: 'button' });
          b.innerHTML = `<b></b><span></span>`;
          b.querySelector('b').textContent = o.title;
          b.querySelector('span').textContent = o.desc || '';
          b.addEventListener('click', () => { M.UI.closeSheet(); o.onPick && o.onPick(); });
          wrap.appendChild(b);
        });
        body.appendChild(wrap);
      }
      s.hidden = false;
      const first = s.querySelector('button');
      if (first) first.focus();
    },
    closeSheet() {
      const s = document.getElementById('sheet');
      if (!s.hidden && M.Motion) M.Motion.ghostOut(s, [{ transform: 'none' }, { transform: 'translate3d(0, 40px, 0) scale(.98)' }], 220);
      s.hidden = true;
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
  };

  document.addEventListener('DOMContentLoaded', () => {
    const s = document.getElementById('sheet');
    s.addEventListener('click', e => { if (e.target === s) M.UI.closeSheet(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !s.hidden) M.UI.closeSheet(); });
  });
})(window.Momentum = window.Momentum || {});
